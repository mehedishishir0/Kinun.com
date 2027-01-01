import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import {
  NotificationType,
  OtpPurpose,
  Role,
  StoreStatus,
  type User,
} from "@prisma/client";
import * as bcrypt from "bcryptjs";
import {
  normalizeEmail,
  normalizePhone,
  parseIdentifier,
} from "../common/utils/identifier.util";
import { generateUniqueStoreSlug } from "../common/utils/slug.util";
import { MailService } from "../mail/mail.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type { ChangePasswordDto } from "./dto/change-password.dto";
import type { ForgotPasswordDto } from "./dto/forgot-password.dto";
import type { LoginDto } from "./dto/login.dto";
import type { RegisterDto } from "./dto/register.dto";
import type { ResendVerificationDto } from "./dto/resend-verification.dto";
import type { ResetPasswordDto } from "./dto/reset-password.dto";
import type { VerifyEmailDto } from "./dto/verify-email.dto";
import type { VerifyOtpDto } from "./dto/verify-otp.dto";
import type {
  AuthResponse,
  RequestMeta,
  SafeUser,
} from "./interfaces/auth.interface";
import { TokenService } from "./token.service";

const BCRYPT_ROUNDS = 10;
const MAX_OTP_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    private readonly mailService: MailService,
    private readonly notifications: NotificationsService
  ) {}

  async register(dto: RegisterDto): Promise<{
    message: string;
    email: string;
    requiresVerification: true;
  }> {
    return this.registerWithRole(dto, Role.CUSTOMER);
  }

  async sellerRegister(dto: RegisterDto): Promise<{
    message: string;
    email: string;
    requiresVerification: true;
  }> {
    return this.registerWithRole(dto, Role.SELLER);
  }

  private async registerWithRole(
    dto: RegisterDto,
    role: Role
  ): Promise<{
    message: string;
    email: string;
    requiresVerification: true;
  }> {
    const email = normalizeEmail(dto.email);
    const phone = normalizePhone(dto.phone);

    if (!phone) {
      throw new BadRequestException("Please enter a valid mobile number.");
    }

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email }, { phone }],
      },
      select: { id: true, email: true, phone: true, isVerified: true },
    });

    if (existing) {
      if (existing.email === email && !existing.isVerified) {
        throw new ConflictException({
          message:
            "This email is already registered but not verified. Please verify your email with the OTP code.",
          code: "EMAIL_NOT_VERIFIED",
          email,
        });
      }
      if (existing.email === email) {
        throw new ConflictException("An account with this email already exists.");
      }
      throw new ConflictException(
        "An account with this mobile number already exists."
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const firstName = dto.firstName.trim();
    const lastName = dto.lastName.trim();

    const user = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          firstName,
          lastName,
          email,
          phone,
          passwordHash,
          role,
          isVerified: false,
        },
      });

      if (role === Role.SELLER) {
        const defaultStoreName =
          `${firstName} ${lastName}`.trim() || "My Store";
        const slug = await generateUniqueStoreSlug(tx, defaultStoreName);

        await tx.store.create({
          data: {
            userId: createdUser.id,
            name: defaultStoreName,
            slug,
            email: createdUser.email,
            phone: createdUser.phone,
            status: StoreStatus.PENDING,
          },
        });
      }

      return createdUser;
    });

    await this.createAndSendOtp(user, OtpPurpose.VERIFY_EMAIL, "verify-email");

    return {
      message:
        "Account created. Please enter the 6-digit verification code sent to your email.",
      email: user.email,
      requiresVerification: true,
    };
  }

  async verifyEmail(
    dto: VerifyEmailDto,
    meta: RequestMeta
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      throw new BadRequestException("Invalid or expired verification code.");
    }

    if (user.isVerified) {
      throw new BadRequestException("This email is already verified. Please sign in.");
    }

    const record = await this.prisma.otpCode.findFirst({
      where: {
        userId: user.id,
        purpose: OtpPurpose.VERIFY_EMAIL,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record || record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException("Invalid or expired verification code.");
    }

    const candidateHash = this.tokenService.hashToken(dto.code);
    if (!this.tokenService.hashesMatch(record.codeHash, candidateHash)) {
      await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException("Invalid or expired verification code.");
    }

    const [verifiedUser] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true },
      }),
      this.prisma.otpCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
    ]);

    if (verifiedUser.role === Role.SELLER) {
      const store = await this.prisma.store.findUnique({
        where: { userId: verifiedUser.id },
        select: { name: true },
      });
      this.mailService
        .sendSellerVerifiedPendingEmail({
          to: verifiedUser.email,
          firstName: verifiedUser.firstName,
          storeName: store?.name ?? null,
        })
        .catch(() => undefined);

      const fullName = `${verifiedUser.firstName} ${verifiedUser.lastName}`.trim();
      this.notifications.notifyAdmins({
        type: NotificationType.STORE,
        title: `New seller registered: ${store?.name || fullName}`,
        body: `Verified email: ${verifiedUser.email}`,
        href: "/sellers",
      });
    }

    return this.issueSession(verifiedUser, meta);
  }

  async resendVerification(
    dto: ResendVerificationDto
  ): Promise<{ message: string }> {
    const email = normalizeEmail(dto.email);
    const genericMessage =
      "If an unverified account exists for this email, a new verification code has been sent.";

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive || user.isVerified) {
      return { message: genericMessage };
    }

    const latest = await this.prisma.otpCode.findFirst({
      where: {
        userId: user.id,
        purpose: OtpPurpose.VERIFY_EMAIL,
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      throw new BadRequestException(
        "Please wait a moment before requesting another verification code."
      );
    }

    await this.createAndSendOtp(user, OtpPurpose.VERIFY_EMAIL, "verify-email");
    return { message: genericMessage };
  }

  async login(
    dto: LoginDto,
    meta: RequestMeta
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const user = await this.validateLoginCredentials(dto);
    return this.issueSession(user, meta);
  }

  async adminLogin(
    dto: LoginDto,
    meta: RequestMeta
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const user = await this.validateLoginCredentials(dto);

    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        "Access denied. This portal is restricted to administrators."
      );
    }

    return this.issueSession(user, meta);
  }

  async sellerLogin(
    dto: LoginDto,
    meta: RequestMeta
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const user = await this.validateLoginCredentials(dto);

    if (user.role !== Role.SELLER) {
      throw new ForbiddenException(
        "Access denied. This portal is restricted to seller accounts."
      );
    }

    return this.issueSession(user, meta);
  }

  private async validateLoginCredentials(dto: LoginDto): Promise<User> {
    const parsed = parseIdentifier(dto.identifier);
    if (!parsed) {
      throw new BadRequestException(
        "Please enter a valid email address or mobile number."
      );
    }

    const user = await this.prisma.user.findUnique({
      where:
        parsed.type === "email"
          ? { email: parsed.value }
          : { phone: parsed.value },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException("Invalid credentials.");
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000)
      );
      throw new HttpException(
        `Too many failed login attempts. Please try again in ${minutesLeft} minute${minutesLeft === 1 ? "" : "s"}.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + ACCOUNT_LOCKOUT_MS)
            : null,
        },
      });

      if (shouldLock) {
        throw new HttpException(
          "Too many failed login attempts. Your account is temporarily locked for 15 minutes.",
          HttpStatus.TOO_MANY_REQUESTS
        );
      }

      throw new UnauthorizedException("Invalid credentials.");
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil !== null) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    if (!user.isVerified) {
      throw new ForbiddenException({
        message: "Please verify your email address before signing in.",
        code: "EMAIL_NOT_VERIFIED",
        email: user.email,
      });
    }

    return user;
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: RequestMeta
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Refresh token is missing.");
    }

    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException("Invalid or expired refresh token.");
    }

    if (stored.revokedAt !== null) {
      const revokedAgoMs = Date.now() - stored.revokedAt.getTime();
      // Grace window avoids logging out all tabs during concurrent refresh requests.
      if (revokedAgoMs > 10_000) {
        await this.prisma.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      throw new UnauthorizedException("Invalid or expired refresh token.");
    }

    if (
      stored.expiresAt.getTime() <= Date.now() ||
      !stored.user.isActive ||
      !stored.user.isVerified
    ) {
      throw new UnauthorizedException("Invalid or expired refresh token.");
    }

    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count === 0) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException("Invalid or expired refresh token.");
    }

    return this.issueSession(stored.user, meta);
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;

    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException("Account not found or inactive.");
    }

    return this.toSafeUser(user);
  }

  async getAdminMe(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException("Account not found or inactive.");
    }

    if (!user.isVerified || user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        "Access denied. This portal is restricted to administrators."
      );
    }

    return this.toSafeUser(user);
  }

  async getSellerMe(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException("Account not found or inactive.");
    }

    if (!user.isVerified || user.role !== Role.SELLER) {
      throw new ForbiddenException(
        "Access denied. This portal is restricted to seller accounts."
      );
    }

    return this.toSafeUserWithStore(user);
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    meta: RequestMeta
  ): Promise<{ message: string; accessToken: string; refreshToken: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Account not found or inactive.");
    }

    const isCurrentValid = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash
    );
    if (!isCurrentValid) {
      throw new UnauthorizedException("Current password is incorrect.");
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        "New password must be different from your current password."
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    const { auth, refreshToken } = await this.issueSession(user, meta);
    return {
      message: "Password updated successfully.",
      accessToken: auth.accessToken,
      refreshToken,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const parsed = parseIdentifier(dto.identifier);
    if (!parsed) {
      throw new BadRequestException(
        "Please enter a valid email address or mobile number."
      );
    }

    const user = await this.prisma.user.findUnique({
      where:
        parsed.type === "email"
          ? { email: parsed.value }
          : { phone: parsed.value },
    });

    const genericMessage =
      "If an account exists for this email or mobile number, an OTP has been sent.";

    if (!user || !user.isActive) {
      return { message: genericMessage };
    }

    const latest = await this.prisma.otpCode.findFirst({
      where: {
        userId: user.id,
        purpose: OtpPurpose.PASSWORD_RESET,
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      return { message: genericMessage };
    }

    await this.createAndSendOtp(user, OtpPurpose.PASSWORD_RESET, "password-reset");
    return { message: genericMessage };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ resetToken: string }> {
    const parsed = parseIdentifier(dto.identifier);
    if (!parsed) {
      throw new BadRequestException(
        "Please enter a valid email address or mobile number."
      );
    }

    const user = await this.prisma.user.findUnique({
      where:
        parsed.type === "email"
          ? { email: parsed.value }
          : { phone: parsed.value },
    });

    if (!user || !user.isActive) {
      throw new BadRequestException("Invalid or expired OTP code.");
    }

    const record = await this.prisma.otpCode.findFirst({
      where: {
        userId: user.id,
        purpose: OtpPurpose.PASSWORD_RESET,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record || record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException("Invalid or expired OTP code.");
    }

    const candidateHash = this.tokenService.hashToken(dto.code);
    if (!this.tokenService.hashesMatch(record.codeHash, candidateHash)) {
      await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException("Invalid or expired OTP code.");
    }

    const resetToken = this.tokenService.generateOpaqueToken();
    const resetTokenHash = this.tokenService.hashToken(resetToken);

    await this.prisma.otpCode.update({
      where: { id: record.id },
      data: { resetTokenHash },
    });

    return { resetToken };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const resetTokenHash = this.tokenService.hashToken(dto.resetToken);
    const record = await this.prisma.otpCode.findUnique({
      where: { resetTokenHash },
    });

    if (
      !record ||
      record.purpose !== OtpPurpose.PASSWORD_RESET ||
      record.consumedAt !== null ||
      record.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException("Invalid or expired reset session.");
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.otpCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: "Password has been reset successfully." };
  }

  private async createAndSendOtp(
    user: User,
    purpose: OtpPurpose,
    mailPurpose: "verify-email" | "password-reset"
  ): Promise<void> {
    await this.prisma.otpCode.updateMany({
      where: { userId: user.id, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const code = this.tokenService.generateOtpCode();
    const codeHash = this.tokenService.hashToken(code);

    await this.prisma.otpCode.create({
      data: {
        userId: user.id,
        purpose,
        codeHash,
        expiresAt: this.tokenService.getOtpExpiryDate(),
      },
    });

    await this.mailService.sendOtpEmail({
      to: user.email,
      firstName: user.firstName,
      code,
      purpose: mailPurpose,
      expiresInMinutes: this.tokenService.getOtpExpiryMinutes(),
    });
  }

  private async issueSession(
    user: User,
    meta: RequestMeta
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const accessToken = await this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = this.tokenService.generateOpaqueToken();
    const tokenHash = this.tokenService.hashToken(refreshToken);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt: this.tokenService.getRefreshExpiryDate(),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    });

    return {
      auth: {
        user: await this.toSafeUserWithStore(user),
        accessToken,
      },
      refreshToken,
    };
  }

  private async toSafeUserWithStore(user: User): Promise<SafeUser> {
    if (user.role !== Role.SELLER) {
      return this.toSafeUser(user);
    }

    const store = await this.prisma.store.findUnique({
      where: { userId: user.id },
      select: { name: true, status: true, rejectionReason: true },
    });

    return {
      ...this.toSafeUser(user),
      storeStatus: store?.status ?? StoreStatus.PENDING,
      storeName: store?.name ?? null,
      rejectionReason: store?.rejectionReason ?? null,
    };
  }

  private toSafeUser(user: User): SafeUser {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatarUrl: user.avatarUrl,
      orderAlerts: user.orderAlerts,
      smsAlerts: user.smsAlerts,
      promoEmails: user.promoEmails,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
    };
  }
}
