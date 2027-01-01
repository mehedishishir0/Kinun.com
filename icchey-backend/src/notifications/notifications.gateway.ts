import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import {
  getAccessCookieName,
  LEGACY_ACCESS_COOKIE_NAME,
  type AuthScope,
} from "../auth/token.service";

export interface SafeNotificationPayload {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      result[key] = rawValue;
    }
  }
  return result;
}

@WebSocketGateway({
  namespace: "/notifications",
  cors: {
    origin: true,
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server?: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const cookies = parseCookies(client.handshake.headers.cookie);
      const rawScope = String(
        client.handshake.auth?.scope ??
          client.handshake.query?.scope ??
          "customer"
      )
        .trim()
        .toLowerCase();
      const scope: AuthScope =
        rawScope === "seller" || rawScope === "admin" ? rawScope : "customer";

      const token =
        cookies[getAccessCookieName(scope)] ||
        cookies[LEGACY_ACCESS_COOKIE_NAME];

      if (!token) {
        client.disconnect(true);
        return;
      }

      const secret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
      });

      await client.join(`user:${payload.sub}`);
    } catch (err) {
      this.logger.debug(
        `Rejected notification socket ${client.id}: ${(err as Error)?.message}`
      );
      client.disconnect(true);
    }
  }

  emitToUser(userId: string, notification: SafeNotificationPayload): void {
    try {
      this.server?.to(`user:${userId}`).emit("notification:new", notification);
    } catch (err) {
      this.logger.warn(
        `Failed to emit notification to user ${userId}: ${(err as Error)?.message}`
      );
    }
  }
}
