import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService, type JwtSignOptions } from "@nestjs/jwt";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import type { CookieOptions, Response } from "express";
import type { JwtPayload } from "./interfaces/auth.interface";

export const ACCESS_COOKIE_NAME = "access_token";
export const REFRESH_COOKIE_NAME = "refresh_token";

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService
  ) {}

  hashToken(raw: string): string {
    return createHash("sha256").update(raw).digest("hex");
  }

  hashesMatch(storedHash: string, candidateHash: string): boolean {
    const a = Buffer.from(storedHash, "hex");
    const b = Buffer.from(candidateHash, "hex");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  generateOpaqueToken(): string {
    return randomBytes(48).toString("hex");
  }

  generateOtpCode(): string {
    return String(randomInt(100000, 1000000));
  }

  async signAccessToken(payload: JwtPayload): Promise<string> {
    const secret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
    const expiresIn = (this.config.get<string>("JWT_ACCESS_EXPIRES_IN") ??
      "15m") as JwtSignOptions["expiresIn"];

    return this.jwtService.signAsync(payload, { secret, expiresIn });
  }

  getRefreshExpiryDate(): Date {
    const days = Number(this.config.get<string>("JWT_REFRESH_EXPIRES_IN_DAYS") ?? 30);
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  getOtpExpiryMinutes(): number {
    return Number(this.config.get<string>("OTP_EXPIRES_IN_MINUTES") ?? 10);
  }

  getOtpExpiryDate(): Date {
    return new Date(Date.now() + this.getOtpExpiryMinutes() * 60 * 1000);
  }

  setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    const base = this.baseCookieOptions();

    res.cookie(ACCESS_COOKIE_NAME, accessToken, {
      ...base,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...base,
      maxAge:
        Number(this.config.get<string>("JWT_REFRESH_EXPIRES_IN_DAYS") ?? 30) *
        24 *
        60 *
        60 *
        1000,
    });
  }

  clearAuthCookies(res: Response): void {
    const base = this.baseCookieOptions();
    res.clearCookie(ACCESS_COOKIE_NAME, base);
    res.clearCookie(REFRESH_COOKIE_NAME, base);
  }

  private baseCookieOptions(): CookieOptions {
    const isProd = this.config.get<string>("NODE_ENV") === "production";
    return {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    };
  }
}
