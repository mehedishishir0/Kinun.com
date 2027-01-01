import { Injectable, Logger } from "@nestjs/common";
import { NotificationType, Role, StoreStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import {
  NotificationsGateway,
  type SafeNotificationPayload,
} from "./notifications.gateway";

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  href?: string | null;
}

export interface NotifyBroadcastInput {
  type: NotificationType;
  title: string;
  body?: string | null;
  href?: string | null;
}

const ADMIN_CACHE_TTL_MS = 60_000;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private cachedAdminIds: string[] = [];
  private adminCacheExpiresAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway
  ) {}

  async listForUser(
    userId: string,
    opts?: { unreadOnly?: boolean; limit?: number }
  ): Promise<{ notifications: SafeNotificationPayload[]; unreadCount: number }> {
    const limit = Math.min(100, Math.max(1, Number(opts?.limit) || 30));
    const where = {
      userId,
      ...(opts?.unreadOnly ? { isRead: false } : {}),
    };

    const [rows, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          href: true,
          isRead: true,
          readAt: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return {
      notifications: rows.map((row) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        body: row.body,
        href: row.href,
        isRead: row.isRead,
        readAt: row.readAt ? row.readAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      })),
      unreadCount,
    };
  }

  async getUnreadCount(userId: string): Promise<{ unreadCount: number }> {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unreadCount };
  }

  async markRead(
    userId: string,
    notificationId: string
  ): Promise<{ unreadCount: number }> {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return this.getUnreadCount(userId);
  }

  async markAllRead(userId: string): Promise<{ unreadCount: number }> {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { unreadCount: 0 };
  }

  /**
   * Non-blocking single-user notification. Never throws so business actions
   * (orders, reviews, approvals) stay fast and resilient.
   */
  notifyUser(input: NotifyInput): void {
    void this.createAndEmitSingle(input);
  }

  /**
   * Non-blocking notification fan-out to all active ADMIN users.
   * Admin IDs are cached for 60s to keep database overhead minimal.
   */
  notifyAdmins(input: NotifyBroadcastInput): void {
    void this.createAndEmitAdmins(input);
  }

  /**
   * Non-blocking notification fan-out to all approved, active sellers.
   */
  notifyApprovedSellers(input: NotifyBroadcastInput): void {
    void this.createAndEmitApprovedSellers(input);
  }

  private async createAndEmitSingle(input: NotifyInput): Promise<void> {
    if (!input.userId) return;
    try {
      const created = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          type: input.type,
          title: input.title.slice(0, 180),
          body: input.body ? input.body.slice(0, 400) : null,
          href: input.href ?? null,
        },
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          href: true,
          isRead: true,
          readAt: true,
          createdAt: true,
        },
      });

      this.gateway.emitToUser(input.userId, {
        id: created.id,
        type: created.type,
        title: created.title,
        body: created.body,
        href: created.href,
        isRead: created.isRead,
        readAt: null,
        createdAt: created.createdAt.toISOString(),
      });
    } catch (err) {
      this.logger.warn(
        `notifyUser failed for ${input.userId}: ${(err as Error)?.message}`
      );
    }
  }

  private async createAndEmitAdmins(input: NotifyBroadcastInput): Promise<void> {
    try {
      const adminIds = await this.getActiveAdminIds();
      if (adminIds.length === 0) return;
      await Promise.all(
        adminIds.map((userId) =>
          this.createAndEmitSingle({ ...input, userId })
        )
      );
    } catch (err) {
      this.logger.warn(
        `notifyAdmins failed: ${(err as Error)?.message}`
      );
    }
  }

  private async createAndEmitApprovedSellers(
    input: NotifyBroadcastInput
  ): Promise<void> {
    try {
      const stores = await this.prisma.store.findMany({
        where: {
          status: StoreStatus.APPROVED,
          user: { isActive: true },
        },
        select: { userId: true },
      });
      if (stores.length === 0) return;
      await Promise.all(
        stores.map((store) =>
          this.createAndEmitSingle({ ...input, userId: store.userId })
        )
      );
    } catch (err) {
      this.logger.warn(
        `notifyApprovedSellers failed: ${(err as Error)?.message}`
      );
    }
  }

  private async getActiveAdminIds(): Promise<string[]> {
    if (Date.now() < this.adminCacheExpiresAt && this.cachedAdminIds.length > 0) {
      return this.cachedAdminIds;
    }

    const admins = await this.prisma.user.findMany({
      where: { role: Role.ADMIN, isActive: true },
      select: { id: true },
    });
    this.cachedAdminIds = admins.map((a) => a.id);
    this.adminCacheExpiresAt = Date.now() + ADMIN_CACHE_TTL_MS;
    return this.cachedAdminIds;
  }
}
