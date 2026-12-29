import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import type { JwtPayload } from "../../auth/interfaces/auth.interface";
import {
  getAccessCookieName,
  hasExplicitAuthScope,
  LEGACY_ACCESS_COOKIE_NAME,
  resolveAuthScope,
} from "../../auth/token.service";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: JwtPayload }>();

    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException("Authentication token is missing.");
    }

    try {
      const secret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
      });
      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException("Invalid or expired authentication token.");
    }
  }

  private extractToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      return authHeader.slice(7).trim();
    }

    const scope = resolveAuthScope(request);
    const scopedToken = request.cookies?.[getAccessCookieName(scope)] as
      | string
      | undefined;
    if (scopedToken) return scopedToken;

    if (!hasExplicitAuthScope(request)) {
      const legacyToken = request.cookies?.[LEGACY_ACCESS_COOKIE_NAME] as
        | string
        | undefined;
      return legacyToken || null;
    }

    return null;
  }
}
