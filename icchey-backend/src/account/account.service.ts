import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { User } from "@prisma/client";
import { normalizePhone } from "../common/utils/identifier.util";
import { PrismaService } from "../prisma/prisma.service";
import {
  type UploadedImageFile,
  UploadService,
} from "../upload/upload.service";
import type { UpdatePreferencesDto } from "./dto/update-preferences.dto";
import type { UpdateProfileDto } from "./dto/update-profile.dto";

export interface SafeAccountProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: User["role"];
  avatarUrl: string | null;
  orderAlerts: boolean;
  smsAlerts: boolean;
  promoEmails: boolean;
  isVerified: boolean;
  createdAt: Date;
}

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService
  ) {}

  async getProfile(userId: string): Promise<SafeAccountProfile> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new NotFoundException("Account not found.");
    }
    return this.toSafeProfile(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto
  ): Promise<SafeAccountProfile> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundException("Account not found.");
    }

    const data: {
      firstName?: string;
      lastName?: string;
      phone?: string | null;
    } = {};

    if (dto.firstName !== undefined) {
      const clean = dto.firstName.trim();
      if (!clean) {
        throw new BadRequestException("First name is required.");
      }
      data.firstName = clean;
    }

    if (dto.lastName !== undefined) {
      const clean = dto.lastName.trim();
      if (!clean) {
        throw new BadRequestException("Last name is required.");
      }
      data.lastName = clean;
    }

    if (dto.phone !== undefined) {
      const rawPhone = dto.phone.trim();
      if (!rawPhone) {
        data.phone = null;
      } else {
        const normalized = normalizePhone(rawPhone);
        if (!normalized) {
          throw new BadRequestException("Please enter a valid mobile number.");
        }
        const conflict = await this.prisma.user.findFirst({
          where: { phone: normalized, id: { not: userId } },
          select: { id: true },
        });
        if (conflict) {
          throw new ConflictException(
            "An account with this mobile number already exists."
          );
        }
        data.phone = normalized;
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
    });

    return this.toSafeProfile(updated);
  }

  async updatePreferences(
    userId: string,
    dto: UpdatePreferencesDto
  ): Promise<SafeAccountProfile> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundException("Account not found.");
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.orderAlerts !== undefined
          ? { orderAlerts: dto.orderAlerts }
          : {}),
        ...(dto.smsAlerts !== undefined ? { smsAlerts: dto.smsAlerts } : {}),
        ...(dto.promoEmails !== undefined
          ? { promoEmails: dto.promoEmails }
          : {}),
      },
    });

    return this.toSafeProfile(updated);
  }

  async uploadAvatar(
    userId: string,
    file: UploadedImageFile | undefined
  ): Promise<SafeAccountProfile> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundException("Account not found.");
    }

    const uploaded = await this.uploadService.uploadImage(file, "avatars");

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        avatarUrl: uploaded.url,
        avatarPublicId: uploaded.publicId,
      },
    });

    if (
      existing.avatarPublicId &&
      existing.avatarPublicId !== uploaded.publicId
    ) {
      await this.uploadService.deleteImage(existing.avatarPublicId);
    }

    return this.toSafeProfile(updated);
  }

  async removeAvatar(userId: string): Promise<SafeAccountProfile> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundException("Account not found.");
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        avatarUrl: null,
        avatarPublicId: null,
      },
    });

    await this.uploadService.deleteImage(existing.avatarPublicId);
    return this.toSafeProfile(updated);
  }

  private toSafeProfile(user: User): SafeAccountProfile {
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
