import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Role, type SupportSessionStatus } from "@prisma/client";
import type { Server, Socket } from "socket.io";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import {
  getAccessCookieName,
  LEGACY_ACCESS_COOKIE_NAME,
  type AuthScope,
} from "../auth/token.service";
import { PrismaService } from "../prisma/prisma.service";
import type { SafeSupportMessage } from "./support.service";

interface SupportSocketUser {
  userId: string;
  role: Role;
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
  namespace: "/support",
  cors: {
    origin: true,
    credentials: true,
  },
})
export class SupportGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(SupportGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService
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

      const user: SupportSocketUser = {
        userId: payload.sub,
        role: payload.role,
      };
      client.data.user = user;

      await client.join(`support:user:${payload.sub}`);
      if (payload.role === Role.ADMIN || payload.role === Role.SUPPORT) {
        await client.join("support:admins");
      }
    } catch (err) {
      this.logger.debug(
        `Rejected support socket ${client.id}: ${(err as Error)?.message}`
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(): void {
    // Handled automatically by Socket.IO
  }

  @SubscribeMessage("support:join")
  async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId?: string }
  ): Promise<{ ok: boolean }> {
    const user = client.data.user as SupportSocketUser | undefined;
    const sessionId = payload?.sessionId?.trim();
    if (!user || !sessionId) return { ok: false };

    const session = await this.prisma.supportSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true },
    });
    if (!session) return { ok: false };

    const allowed =
      session.userId === user.userId ||
      user.role === Role.ADMIN ||
      user.role === Role.SUPPORT;

    if (!allowed) return { ok: false };

    await client.join(`support:session:${sessionId}`);
    return { ok: true };
  }

  @SubscribeMessage("support:leave")
  async handleLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId?: string }
  ): Promise<{ ok: boolean }> {
    const sessionId = payload?.sessionId?.trim();
    if (!sessionId) return { ok: false };
    await client.leave(`support:session:${sessionId}`);
    return { ok: true };
  }

  @SubscribeMessage("support:typing")
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId?: string; isTyping?: boolean }
  ): void {
    const user = client.data.user as SupportSocketUser | undefined;
    const sessionId = payload?.sessionId?.trim();
    if (!user || !sessionId) return;
    if (!client.rooms.has(`support:session:${sessionId}`)) return;

    const senderType =
      user.role === Role.ADMIN || user.role === Role.SUPPORT ? "ADMIN" : "USER";

    client.to(`support:session:${sessionId}`).emit("support:typing", {
      sessionId,
      senderType,
      isTyping: Boolean(payload.isTyping),
    });
  }

  emitMessage(params: {
    sessionId: string;
    userId: string;
    message: SafeSupportMessage;
  }): void {
    if (!this.server) return;
    this.server
      .to(`support:session:${params.sessionId}`)
      .emit("support:message", {
        sessionId: params.sessionId,
        message: params.message,
      });
    this.server.to("support:admins").emit("support:queue_update", {
      sessionId: params.sessionId,
    });
  }

  emitStatusChange(params: {
    sessionId: string;
    userId: string;
    status: SupportSessionStatus;
    assignedAdminName: string | null;
    initiatedByAdmin?: boolean;
    firstReplyDeadlineAt?: string | null;
  }): void {
    if (!this.server) return;
    this.server
      .to(`support:session:${params.sessionId}`)
      .to(`support:user:${params.userId}`)
      .emit("support:status", {
        sessionId: params.sessionId,
        userId: params.userId,
        status: params.status,
        assignedAdminName: params.assignedAdminName,
        ...(typeof params.initiatedByAdmin === "boolean"
          ? { initiatedByAdmin: params.initiatedByAdmin }
          : {}),
        firstReplyDeadlineAt: params.firstReplyDeadlineAt ?? null,
      });
    this.server.to("support:admins").emit("support:queue_update", {
      sessionId: params.sessionId,
    });
  }
}
