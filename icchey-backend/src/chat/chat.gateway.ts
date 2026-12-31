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
import { Role } from "@prisma/client";
import type { Server, Socket } from "socket.io";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import {
  getAccessCookieName,
  LEGACY_ACCESS_COOKIE_NAME,
  type AuthScope,
} from "../auth/token.service";
import { PrismaService } from "../prisma/prisma.service";
import type { SafeChatMessage } from "./chat.service";

interface SocketUser {
  userId: string;
  role: Role;
  storeId: string | null;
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
  namespace: "/chat",
  cors: {
    origin: true,
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);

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

      let storeId: string | null = null;
      if (payload.role === Role.SELLER) {
        const store = await this.prisma.store.findUnique({
          where: { userId: payload.sub },
          select: { id: true },
        });
        storeId = store?.id ?? null;
      }

      const socketUser: SocketUser = {
        userId: payload.sub,
        role: payload.role,
        storeId,
      };
      client.data.user = socketUser;

      await client.join(`user:${payload.sub}`);
      if (storeId) {
        await client.join(`store:${storeId}`);
      }
    } catch (err) {
      this.logger.debug(
        `Rejected chat socket ${client.id}: ${(err as Error)?.message}`
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(): void {
    // Socket.IO automatically removes disconnected sockets from rooms
  }

  @SubscribeMessage("conversation:join")
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string }
  ): Promise<{ ok: boolean }> {
    const user = client.data.user as SocketUser | undefined;
    const conversationId = payload?.conversationId?.trim();
    if (!user || !conversationId) {
      return { ok: false };
    }

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true, customerId: true, storeId: true },
    });
    if (!conv) return { ok: false };

    const isOwner =
      conv.customerId === user.userId ||
      (user.storeId !== null && conv.storeId === user.storeId);

    if (!isOwner) return { ok: false };

    await client.join(`conv:${conversationId}`);
    return { ok: true };
  }

  @SubscribeMessage("conversation:leave")
  async handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string }
  ): Promise<{ ok: boolean }> {
    const conversationId = payload?.conversationId?.trim();
    if (!conversationId) return { ok: false };
    await client.leave(`conv:${conversationId}`);
    return { ok: true };
  }

  @SubscribeMessage("chat:typing")
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string; isTyping?: boolean }
  ): void {
    const user = client.data.user as SocketUser | undefined;
    const conversationId = payload?.conversationId?.trim();
    if (!user || !conversationId) return;

    // Only relay typing events if the socket has joined the verified conversation room
    if (!client.rooms.has(`conv:${conversationId}`)) return;

    client.to(`conv:${conversationId}`).emit("chat:typing", {
      conversationId,
      senderRole: user.role,
      isTyping: Boolean(payload.isTyping),
    });
  }

  emitNewMessage(params: {
    conversationId: string;
    customerId: string;
    storeId: string;
    message: SafeChatMessage;
    lastMessageText: string;
    lastMessageAt: string;
    customerUnread: number;
    sellerUnread: number;
  }): void {
    if (!this.server) return;

    this.server.to(`conv:${params.conversationId}`).emit("chat:message", {
      conversationId: params.conversationId,
      message: params.message,
    });

    this.server.to(`user:${params.customerId}`).emit("inbox:update", {
      conversationId: params.conversationId,
      lastMessageText: params.lastMessageText,
      lastMessageAt: params.lastMessageAt,
      unreadCount: params.customerUnread,
      message: params.message,
    });

    this.server.to(`store:${params.storeId}`).emit("inbox:update", {
      conversationId: params.conversationId,
      lastMessageText: params.lastMessageText,
      lastMessageAt: params.lastMessageAt,
      unreadCount: params.sellerUnread,
      message: params.message,
    });
  }

  emitReadReceipt(params: {
    conversationId: string;
    readerRole: Role;
    readAt: string;
  }): void {
    if (!this.server) return;
    this.server.to(`conv:${params.conversationId}`).emit("chat:read", params);
  }
}
