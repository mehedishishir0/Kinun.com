import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Role } from "@prisma/client";
import type { Request, Response } from "express";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AuthService } from "./auth.service";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResendVerificationDto } from "./dto/resend-verification.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";
import { VerifyOtpDto } from "./dto/verify-otp.dto";
import type { JwtPayload, RequestMeta } from "./interfaces/auth.interface";
import { resolveAuthScope, TokenService } from "./token.service";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly tokenService: TokenService
  ) {}

  @Post("register")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post("seller/register")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async sellerRegister(@Body() dto: RegisterDto) {
    return this.authService.sellerRegister(dto);
  }

  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { auth, refreshToken } = await this.authService.verifyEmail(
      dto,
      this.getRequestMeta(req)
    );
    const scope = auth.user.role === Role.SELLER ? "seller" : auth.user.role === Role.ADMIN ? "admin" : "customer";
    this.tokenService.setAuthCookies(res, auth.accessToken, refreshToken, scope);
    return auth;
  }

  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { auth, refreshToken } = await this.authService.login(
      dto,
      this.getRequestMeta(req)
    );
    this.tokenService.setAuthCookies(
      res,
      auth.accessToken,
      refreshToken,
      "customer"
    );
    return auth;
  }

  @Post("admin/login")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async adminLogin(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { auth, refreshToken } = await this.authService.adminLogin(
      dto,
      this.getRequestMeta(req)
    );
    this.tokenService.setAuthCookies(
      res,
      auth.accessToken,
      refreshToken,
      "admin"
    );
    return auth;
  }

  @Post("seller/login")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async sellerLogin(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { auth, refreshToken } = await this.authService.sellerLogin(
      dto,
      this.getRequestMeta(req)
    );
    this.tokenService.setAuthCookies(
      res,
      auth.accessToken,
      refreshToken,
      "seller"
    );
    return auth;
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const scope = resolveAuthScope(req);
    const rawToken = this.tokenService.readRefreshToken(req, scope);
    const { auth, refreshToken } = await this.authService.refresh(
      rawToken,
      this.getRequestMeta(req)
    );
    this.tokenService.setAuthCookies(res, auth.accessToken, refreshToken, scope);
    return auth;
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const scope = resolveAuthScope(req);
    const rawToken = this.tokenService.readRefreshToken(req, scope);
    await this.authService.logout(rawToken);
    this.tokenService.clearAuthCookies(res, scope);
    return { message: "Signed out successfully." };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: JwtPayload) {
    return this.authService.getMe(user.sub);
  }

  @Get("admin/me")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async adminMe(@CurrentUser() user: JwtPayload) {
    return this.authService.getAdminMe(user.sub);
  }

  @Get("seller/me")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async sellerMe(@CurrentUser() user: JwtPayload) {
    return this.authService.getSellerMe(user.sub);
  }

  @Patch("change-password")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.authService.changePassword(
      user.sub,
      dto,
      this.getRequestMeta(req)
    );
    const scope = resolveAuthScope(req);
    this.tokenService.setAuthCookies(
      res,
      result.accessToken,
      result.refreshToken,
      scope
    );
    return { message: result.message };
  }

  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post("verify-otp")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  private getRequestMeta(req: Request): RequestMeta {
    return {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    };
  }
}
