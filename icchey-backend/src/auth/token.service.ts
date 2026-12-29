import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService, type JwtSignOptions } from "@nestjs/jwt";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import type { CookieOptions, Request, Response } from "express";
import type { JwtPayload } from "./interfaces/auth.interface";

export type AuthScope = "customer" | "seller" | "admin";

export const AUTH_SCOPE_HEADER = "x-auth-scope";

const SCOPE_COOKIES: Record<AuthScope, { access: string; refresh: string }> = {
  customer: {
    access: "icchey_customer_access",
    refresh: "icchey_customer_refresh",
  },
  seller: {
    access: "icchey_seller_access",
    refresh: "icchey_seller_refresh",
  },
  admin: {
    access: "icchey_admin_access",
    refresh: "icchey_admin_refresh",
  },
};

// Legacy cookie names kept for graceful backward compatibility
export const LEGACY_ACCESS_COOKIE_NAME = "access_token";
export const LEGACY_REFRESH_COOKIE_NAME = "refresh_token";

export function resolveAuthScope(req: Request): AuthScope {
  const raw = req.headers[AUTH_SCOPE_HEADER];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "admin" || value === "seller" || value === "customer") {
    return value;
  }
  return "customer";
}

export function hasExplicitAuthScope(req: Request): boolean {
  const raw = req.headers[AUTH_SCOPE_HEADER];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return value === "admin" || value === "seller" || value === "customer";
}

export function getAccessCookieName(scope: AuthScope): string {
  return SCOPE_COOKIES[scope].access;
}

export function getRefreshCookieName(scope: AuthScope): string {
  return SCOPE_COOKIES[scope].refresh;
}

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
    const days = Number(
      this.config.get<string>("JWT_REFRESH_EXPIRES_IN_DAYS") ?? 30
    );
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  getOtpExpiryMinutes(): number {
    return Number(this.config.get<string>("OTP_EXPIRES_IN_MINUTES") ?? 10);
  }

  getOtpExpiryDate(): Date {
    return new Date(Date.now() + this.getOtpExpiryMinutes() * 60 * 1000);
  }

  readRefreshToken(req: Request, scope: AuthScope): string | undefined {
    const scoped = req.cookies?.[getRefreshCookieName(scope)] as
      | string
      | undefined;
    if (scoped) return scoped;

    if (!hasExplicitAuthScope(req)) {
      return req.cookies?.[LEGACY_REFRESH_COOKIE_NAME] as string | undefined;
    }

    return undefined;
  }

  setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
    scope: AuthScope = "customer"
  ): void {
    const base = this.baseCookieOptions();
    const names = SCOPE_COOKIES[scope];

    res.cookie(names.access, accessToken, {
      ...base,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie(names.refresh, refreshToken, {
      ...base,
      maxAge:
        Number(this.config.get<string>("JWT_REFRESH_EXPIRES_IN_DAYS") ?? 30) *
        24 *
        60 *
        60 *
        1000,
    });
  }

  clearAuthCookies(res: Response, scope: AuthScope = "customer"): void {
    const base = this.baseCookieOptions();
    const names = SCOPE_COOKIES[scope];
    res.clearCookie(names.access, base);
    res.clearCookie(names.refresh, base);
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
