import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import {
  FlashDealStatus,
  NotificationType,
  ProductStatus,
  Role,
  SupportSenderType,
  SupportSessionStatus,
  SupportSessionType,
} from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { SupportGateway } from "./support.gateway";

export interface SafePaymentReference {
  id: string;
  planName: string;
  durationDays: number;
  totalAmount: number;
  status: string;
  invoiceNumber: string;
  bkashTrxId: string | null;
  payerMsisdn: string | null;
  startAt: string | null;
  expiresAt: string | null;
}

export interface SafeSupportMessage {
  id: string;
  sessionId: string;
  senderType: SupportSenderType;
  senderName: string;
  body: string;
  paymentRef: SafePaymentReference | null;
  createdAt: string;
}

export interface SafeSupportSession {
  id: string;
  userId: string;
  type: SupportSessionType;
  status: SupportSessionStatus;
  initiatedByAdmin: boolean;
  assignedAdminName: string | null;
  lastMessageText: string | null;
  lastMessageAt: string;
  requestedAt: string | null;
  approvedAt: string | null;
  resolvedAt: string | null;
  firstReplyDeadlineAt: string | null;
  createdAt: string;
  userName: string;
  userInitials: string;
  userAvatarUrl: string | null;
  userPhone: string | null;
  storeName: string | null;
  storeLogoUrl: string | null;
}

const FIRST_REPLY_TIMEOUT_MS = 60_000;
const AUTO_GREETING_MESSAGE =
  "আমাদের সাপোর্ট টিমে স্বাগতম! অনুগ্রহ করে ১ মিনিটের মধ্যে আপনার মেসেজটি পাঠান, অন্যথায় চ্যাটটি স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যাবে।";
const AUTO_CLOSE_MESSAGE =
  "১ মিনিটের মধ্যে কোনো উত্তর না পাওয়ায় চ্যাটটি স্বয়ংক্রিয়ভাবে বন্ধ করা হয়েছে। প্রয়োজনে আবার নতুন করে সাপোর্ট রিকোয়েস্ট পাঠাতে পারবেন।";

const ESCALATION_KEYWORDS = [
  "agent",
  "admin",
  "human",
  "real person",
  "live chat",
  "representative",
  "support team",
  "operator",
  "manush",
  "talk to someone",
  "connect me",
  "need admin",
  "admin need",
  "call me",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "US";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function wantsAgent(text: string): boolean {
  const lower = text.toLowerCase();
  return ESCALATION_KEYWORDS.some((kw) => lower.includes(kw));
}

const SUBSCRIPTION_REF_SELECT = {
  id: true,
  planName: true,
  durationDays: true,
  totalAmount: true,
  status: true,
  invoiceNumber: true,
  bkashTrxId: true,
  payerMsisdn: true,
  startAt: true,
  expiresAt: true,
} as const;

function mapPaymentRef(
  sub: {
    id: string;
    planName: string;
    durationDays: number;
    totalAmount: number;
    status: string;
    invoiceNumber: string;
    bkashTrxId: string | null;
    payerMsisdn: string | null;
    startAt: Date | null;
    expiresAt: Date | null;
  } | null | undefined
): SafePaymentReference | null {
  if (!sub) return null;
  return {
    id: sub.id,
    planName: sub.planName,
    durationDays: sub.durationDays,
    totalAmount: sub.totalAmount,
    status: sub.status,
    invoiceNumber: sub.invoiceNumber,
    bkashTrxId: sub.bkashTrxId,
    payerMsisdn: sub.payerMsisdn,
    startAt: sub.startAt ? sub.startAt.toISOString() : null,
    expiresAt: sub.expiresAt ? sub.expiresAt.toISOString() : null,
  };
}

function mapMessage(row: {
  id: string;
  sessionId: string;
  senderType: SupportSenderType;
  senderName: string;
  body: string;
  createdAt: Date;
  subscription?: {
    id: string;
    planName: string;
    durationDays: number;
    totalAmount: number;
    status: string;
    invoiceNumber: string;
    bkashTrxId: string | null;
    payerMsisdn: string | null;
    startAt: Date | null;
    expiresAt: Date | null;
  } | null;
}): SafeSupportMessage {
  return {
    id: row.id,
    sessionId: row.sessionId,
    senderType: row.senderType,
    senderName: row.senderName,
    body: row.body,
    paymentRef: mapPaymentRef(row.subscription),
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class SupportService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SupportService.name);
  private readonly firstReplyTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly supportGateway: SupportGateway,
    private readonly notifications: NotificationsService
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const liveSessions = await this.prisma.supportSession.findMany({
        where: {
          status: SupportSessionStatus.LIVE,
          initiatedByAdmin: false,
          approvedAt: { not: null },
        },
        select: { id: true, approvedAt: true },
      });

      for (const session of liveSessions) {
        if (!session.approvedAt) continue;
        const firstUserReply = await this.prisma.supportMessage.findFirst({
          where: {
            sessionId: session.id,
            senderType: SupportSenderType.USER,
            createdAt: { gte: session.approvedAt },
          },
          select: { id: true },
        });
        if (firstUserReply) continue;

        const deadlineMs =
          session.approvedAt.getTime() + FIRST_REPLY_TIMEOUT_MS;
        const remainingMs = deadlineMs - Date.now();
        if (remainingMs <= 0) {
          await this.autoCloseIfNoFirstReply(
            session.id,
            session.approvedAt.getTime()
          );
        } else {
          this.scheduleFirstReplyTimer(
            session.id,
            session.approvedAt.getTime(),
            remainingMs
          );
        }
      }
    } catch (err) {
      this.logger.warn(
        `Could not restore support first-reply timers: ${(err as Error)?.message}`
      );
    }
  }

  onModuleDestroy(): void {
    for (const timer of this.firstReplyTimers.values()) {
      clearTimeout(timer);
    }
    this.firstReplyTimers.clear();
  }

  private clearFirstReplyTimer(sessionId: string): boolean {
    const existing = this.firstReplyTimers.get(sessionId);
    if (!existing) return false;
    clearTimeout(existing);
    this.firstReplyTimers.delete(sessionId);
    return true;
  }

  private scheduleFirstReplyTimer(
    sessionId: string,
    approvedAtMs: number,
    delayMs = FIRST_REPLY_TIMEOUT_MS
  ): void {
    this.clearFirstReplyTimer(sessionId);
    const timer = setTimeout(() => {
      this.firstReplyTimers.delete(sessionId);
      void this.autoCloseIfNoFirstReply(sessionId, approvedAtMs);
    }, delayMs);
    if (typeof timer.unref === "function") {
      timer.unref();
    }
    this.firstReplyTimers.set(sessionId, timer);
  }

  private async getFirstReplyDeadlineIso(session: {
    id: string;
    status: SupportSessionStatus;
    initiatedByAdmin: boolean;
    approvedAt: Date | null;
  }): Promise<string | null> {
    if (
      session.status !== SupportSessionStatus.LIVE ||
      session.initiatedByAdmin ||
      !session.approvedAt
    ) {
      return null;
    }
    const firstUserReply = await this.prisma.supportMessage.findFirst({
      where: {
        sessionId: session.id,
        senderType: SupportSenderType.USER,
        createdAt: { gte: session.approvedAt },
      },
      select: { id: true },
    });
    if (firstUserReply) return null;
    return new Date(
      session.approvedAt.getTime() + FIRST_REPLY_TIMEOUT_MS
    ).toISOString();
  }

  private async autoCloseIfNoFirstReply(
    sessionId: string,
    approvedAtMs: number
  ): Promise<void> {
    try {
      const session = await this.prisma.supportSession.findUnique({
        where: { id: sessionId },
      });
      if (
        !session ||
        session.status !== SupportSessionStatus.LIVE ||
        session.initiatedByAdmin ||
        !session.approvedAt ||
        session.approvedAt.getTime() !== approvedAtMs
      ) {
        return;
      }

      const firstUserReply = await this.prisma.supportMessage.findFirst({
        where: {
          sessionId: session.id,
          senderType: SupportSenderType.USER,
          createdAt: { gte: session.approvedAt },
        },
        select: { id: true },
      });
      if (firstUserReply) return;

      const sysMsg = await this.prisma.supportMessage.create({
        data: {
          sessionId: session.id,
          senderType: SupportSenderType.SYSTEM,
          senderName: "System",
          body: AUTO_CLOSE_MESSAGE,
        },
      });

      await this.prisma.supportSession.update({
        where: { id: session.id },
        data: {
          status: SupportSessionStatus.RESOLVED,
          resolvedAt: new Date(),
          lastMessageText: AUTO_CLOSE_MESSAGE.slice(0, 140),
          lastMessageAt: sysMsg.createdAt,
        },
      });

      const mappedSys = mapMessage(sysMsg);
      this.supportGateway.emitMessage({
        sessionId: session.id,
        userId: session.userId,
        message: mappedSys,
      });
      this.supportGateway.emitStatusChange({
        sessionId: session.id,
        userId: session.userId,
        status: SupportSessionStatus.RESOLVED,
        assignedAdminName: null,
        firstReplyDeadlineAt: null,
      });
    } catch (err) {
      this.logger.error(
        `Failed to auto-close support session ${sessionId}: ${(err as Error)?.message}`
      );
    }
  }

  private readonly sessionInclude = {
    user: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        phone: true,
        store: {
          select: { name: true, logoUrl: true },
        },
      },
    },
    assignedAdmin: {
      select: { firstName: true, lastName: true },
    },
  };

  private mapSession(
    row: {
      id: string;
      userId: string;
      type: SupportSessionType;
      status: SupportSessionStatus;
      initiatedByAdmin: boolean;
      lastMessageText: string | null;
      lastMessageAt: Date;
      requestedAt: Date | null;
      approvedAt: Date | null;
      resolvedAt: Date | null;
      createdAt: Date;
      user: {
        id: string;
        firstName: string;
        lastName: string;
        avatarUrl: string | null;
        phone: string | null;
        store: { name: string; logoUrl: string | null } | null;
      };
      assignedAdmin: { firstName: string; lastName: string } | null;
    },
    firstReplyDeadlineAt: string | null = null
  ): SafeSupportSession {
    const userName =
      `${row.user.firstName} ${row.user.lastName}`.trim() || "User";
    const adminName = row.assignedAdmin
      ? `${row.assignedAdmin.firstName} ${row.assignedAdmin.lastName}`.trim() ||
        "Admin"
      : null;

    return {
      id: row.id,
      userId: row.userId,
      type: row.type,
      status: row.status,
      initiatedByAdmin: row.initiatedByAdmin,
      assignedAdminName: adminName,
      lastMessageText: row.lastMessageText,
      lastMessageAt: row.lastMessageAt.toISOString(),
      requestedAt: row.requestedAt ? row.requestedAt.toISOString() : null,
      approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      firstReplyDeadlineAt,
      createdAt: row.createdAt.toISOString(),
      userName,
      userInitials: getInitials(
        row.type === SupportSessionType.SELLER && row.user.store?.name
          ? row.user.store.name
          : userName
      ),
      userAvatarUrl: row.user.avatarUrl,
      userPhone: row.user.phone,
      storeName: row.user.store?.name ?? null,
      storeLogoUrl: row.user.store?.logoUrl ?? null,
    };
  }

  // ==================== SMART DATA-DRIVEN BOT ====================

  private async buildBotReply(
    userId: string,
    type: SupportSessionType,
    input: string
  ): Promise<string> {
    const lower = input.toLowerCase();

    if (type === SupportSessionType.SELLER) {
      const store = await this.prisma.store.findUnique({
        where: { userId },
        select: {
          id: true,
          name: true,
          status: true,
          isPaused: true,
          _count: {
            select: {
              products: true,
              promoCodes: true,
              flashDealItems: true,
            },
          },
        },
      });

      if (lower.includes("store status") || lower.includes("status") || lower.includes("approv") || lower.includes("pending")) {
        if (!store) return "Your store profile is not set up yet. Go to Profile to complete it.";
        const stateLabel = store.isPaused ? "PAUSED" : store.status;
        return `Your store "${store.name}" status is currently ${stateLabel}. You have ${store._count.products} product(s) listed.`;
      }
      if (lower.includes("product") || lower.includes("inventory") || lower.includes("stock")) {
        if (!store) return "You need a store profile before adding products.";
        const activeCount = await this.prisma.product.count({
          where: { storeId: store.id, status: ProductStatus.ACTIVE },
        });
        return `You currently have ${activeCount} Active product(s) out of ${store._count.products} total. Manage them anytime under Products.`;
      }
      if (lower.includes("flash") || lower.includes("deal") || lower.includes("campaign")) {
        if (!store) return "Create and get your store approved first to join Flash Deals.";
        const approvedFlash = await this.prisma.flashDealItem.count({
          where: { storeId: store.id, status: FlashDealStatus.APPROVED },
        });
        const pendingFlash = await this.prisma.flashDealItem.count({
          where: { storeId: store.id, status: FlashDealStatus.PENDING },
        });
        return `Flash Deals summary: ${approvedFlash} Approved and ${pendingFlash} Pending approval. Open Flash Deals to apply with auto discount calculation.`;
      }
      if (lower.includes("promo") || lower.includes("coupon") || lower.includes("discount")) {
        return `You have ${store?._count.promoCodes ?? 0} promo code(s) created. Create store-wide or product-specific codes under Promo Codes.`;
      }
      if (lower.includes("payout") || lower.includes("commission") || lower.includes("fee") || lower.includes("withdraw")) {
        return "Platform commission is 5%. Completed order earnings settle automatically to your seller payout balance.";
      }
      if (lower.includes("pause") || lower.includes("delete") || lower.includes("setting")) {
        return "You can pause or permanently delete your store anytime under Settings.";
      }
      if (lower.includes("hi") || lower.includes("hello") || lower.includes("hey") || lower.includes("salam")) {
        return `Hello${store ? ` ${store.name}` : ""}! Ask about store status, products, Flash Deals, promo codes, or payouts — or type "agent" to request a live admin.`;
      }
      return 'I can quickly check your Store Status, Products, Flash Deals, Promo Codes, or Payout info. Type "agent" anytime to request a live admin.';
    }

    // CUSTOMER BOT
    const [user, cartCount, wishlistCount] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { firstName: true, isVerified: true, email: true },
      }),
      this.prisma.cartItem.aggregate({
        where: { userId },
        _sum: { quantity: true },
      }),
      this.prisma.wishlistItem.count({ where: { userId } }),
    ]);

    if (lower.includes("account") || lower.includes("status") || lower.includes("verify")) {
      return `Account status: ${user?.isVerified ? "Verified ✓" : "Unverified"} (${user?.email ?? ""}). You have ${cartCount._sum.quantity ?? 0} item(s) in Cart and ${wishlistCount} item(s) saved in Wishlist.`;
    }
    if (lower.includes("cart")) {
      return `You currently have ${cartCount._sum.quantity ?? 0} item(s) in your Cart. Visit /cart to review or checkout.`;
    }
    if (lower.includes("wishlist") || lower.includes("saved")) {
      return `You have ${wishlistCount} product(s) saved in your Wishlist. Visit /wishlist anytime to move them to your Cart.`;
    }
    if (lower.includes("flash") || lower.includes("deal") || lower.includes("offer")) {
      const now = new Date();
      const liveCampaign = await this.prisma.flashCampaign.findFirst({
        where: { isActive: true, startAt: { lte: now }, endAt: { gt: now } },
        select: { title: true, endAt: true },
      });
      if (liveCampaign) {
        return `Live now: "${liveCampaign.title}"! Check the Flash Deals section on the homepage before it ends.`;
      }
      return "There is no live Flash Deals campaign right at this moment. Check back on the homepage soon!";
    }
    if (lower.includes("delivery") || lower.includes("shipping") || lower.includes("fee") || lower.includes("charge")) {
      return "Standard delivery is ৳70 inside Dhaka (1–2 days) and ৳150 outside Dhaka (3–5 days).";
    }
    if (lower.includes("return") || lower.includes("refund") || lower.includes("exchange")) {
      return "You can request a return or exchange within 14 days of delivery for unused items in original packaging.";
    }
    if (lower.includes("payment") || lower.includes("bkash") || lower.includes("nagad") || lower.includes("cod")) {
      return "We accept Visa, Mastercard, bKash, Nagad, and Cash on Delivery.";
    }
    if (lower.includes("hi") || lower.includes("hello") || lower.includes("hey") || lower.includes("salam")) {
      return `Hello ${user?.firstName ?? "there"}! Ask about your account status, cart, wishlist, delivery fees, returns, or Flash Deals — or type "agent" to request a live support agent.`;
    }
    return 'I can help with your account status, cart, wishlist, Flash Deals, delivery fees, returns, and payments. Type "agent" anytime to connect with a live admin agent.';
  }

  // ==================== USER (SELLER / CUSTOMER) ====================

  private async getUserTypeAndName(
    userId: string
  ): Promise<{ type: SupportSessionType; displayName: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        firstName: true,
        lastName: true,
        role: true,
        store: { select: { name: true } },
      },
    });
    if (!user) throw new NotFoundException("Account not found.");

    const type =
      user.role === Role.SELLER
        ? SupportSessionType.SELLER
        : SupportSessionType.CUSTOMER;
    const displayName =
      type === SupportSessionType.SELLER && user.store?.name
        ? user.store.name
        : `${user.firstName} ${user.lastName}`.trim() || "User";

    return { type, displayName };
  }

  async getOrCreateUserSession(userId: string) {
    const { type, displayName } = await this.getUserTypeAndName(userId);

    let session = await this.prisma.supportSession.findFirst({
      where: {
        userId,
        type,
        status: {
          in: [
            SupportSessionStatus.BOT,
            SupportSessionStatus.PENDING,
            SupportSessionStatus.LIVE,
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      include: this.sessionInclude,
    });

    if (!session) {
      session = await this.prisma.supportSession.create({
        data: {
          userId,
          type,
          status: SupportSessionStatus.BOT,
        },
        include: this.sessionInclude,
      });

      const welcomeText =
        type === SupportSessionType.SELLER
          ? `Hi ${displayName}! I am Icchey Seller AI Assistant. Ask about your store status, products, Flash Deals, promo codes, or type "agent" to request a live admin.`
          : `Hi ${displayName}! I am Icchey AI Assistant. Ask about your account status, cart, wishlist, delivery fees, or returns — or type "agent" anytime to connect with live support.`;

      const welcomeMsg = await this.prisma.supportMessage.create({
        data: {
          sessionId: session.id,
          senderType: SupportSenderType.BOT,
          senderName: "AI Assistant",
          body: welcomeText,
        },
      });

      await this.prisma.supportSession.update({
        where: { id: session.id },
        data: {
          lastMessageText: welcomeText.slice(0, 140),
          lastMessageAt: welcomeMsg.createdAt,
        },
      });
      session.lastMessageText = welcomeText.slice(0, 140);
      session.lastMessageAt = welcomeMsg.createdAt;
    }

    const [messages, firstReplyDeadlineAt] = await Promise.all([
      this.prisma.supportMessage.findMany({
        where: { sessionId: session.id },
        include: { subscription: { select: SUBSCRIPTION_REF_SELECT } },
        orderBy: { createdAt: "asc" },
        take: 150,
      }),
      this.getFirstReplyDeadlineIso(session),
    ]);

    return {
      session: this.mapSession(session, firstReplyDeadlineAt),
      messages: messages.map(mapMessage),
    };
  }

  async sendUserMessage(userId: string, rawBody: string) {
    const body = rawBody.trim();
    if (!body) throw new BadRequestException("Message cannot be empty.");

    const { displayName } = await this.getUserTypeAndName(userId);
    const { session } = await this.getOrCreateUserSession(userId);

    const userMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.USER,
        senderName: displayName,
        body,
      },
    });
    await this.prisma.supportSession.update({
      where: { id: session.id },
      data: {
        lastMessageText: body.slice(0, 140),
        lastMessageAt: userMsg.createdAt,
      },
    });

    const mappedUser = mapMessage(userMsg);
    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId,
      message: mappedUser,
    });

    const generated: SafeSupportMessage[] = [mappedUser];
    let nextStatus = session.status;

    if (session.status === SupportSessionStatus.LIVE) {
      const hadTimer = this.clearFirstReplyTimer(session.id);
      if (hadTimer || session.firstReplyDeadlineAt) {
        this.supportGateway.emitStatusChange({
          sessionId: session.id,
          userId,
          status: SupportSessionStatus.LIVE,
          assignedAdminName: session.assignedAdminName,
          firstReplyDeadlineAt: null,
        });
      }
    }

    if (
      session.status === SupportSessionStatus.LIVE ||
      session.status === SupportSessionStatus.PENDING
    ) {
      const adminHref =
        session.type === SupportSessionType.SELLER
          ? "/messages"
          : "/customer-chat";
      const label =
        session.type === SupportSessionType.SELLER ? "seller" : "customer";
      this.notifications.notifyAdmins({
        type: NotificationType.SYSTEM,
        title: `New support message from ${label}`,
        body: body.slice(0, 120),
        href: adminHref,
      });
    }

    if (session.status === SupportSessionStatus.BOT) {
      if (wantsAgent(body)) {
        const res = await this.escalateSessionToPending(session.id, userId, true);
        nextStatus = res.status;
        generated.push(...res.messages);
      } else {
        const replyText = await this.buildBotReply(userId, session.type, body);
        const botMsg = await this.prisma.supportMessage.create({
          data: {
            sessionId: session.id,
            senderType: SupportSenderType.BOT,
            senderName: "AI Assistant",
            body: replyText,
          },
        });
        await this.prisma.supportSession.update({
          where: { id: session.id },
          data: {
            lastMessageText: replyText.slice(0, 140),
            lastMessageAt: botMsg.createdAt,
          },
        });
        const mappedBot = mapMessage(botMsg);
        this.supportGateway.emitMessage({
          sessionId: session.id,
          userId,
          message: mappedBot,
        });
        generated.push(mappedBot);
      }
    }

    return {
      status: nextStatus,
      messages: generated,
    };
  }

  private async escalateSessionToPending(
    sessionId: string,
    userId: string,
    includeBotAck: boolean
  ): Promise<{ status: SupportSessionStatus; messages: SafeSupportMessage[] }> {
    const out: SafeSupportMessage[] = [];
    if (includeBotAck) {
      const ackText =
        "Sure! I am sending your request to a live admin agent. Please wait until an admin accepts your chat.";
      const ackMsg = await this.prisma.supportMessage.create({
        data: {
          sessionId,
          senderType: SupportSenderType.BOT,
          senderName: "AI Assistant",
          body: ackText,
        },
      });
      const mappedAck = mapMessage(ackMsg);
      this.supportGateway.emitMessage({
        sessionId,
        userId,
        message: mappedAck,
      });
      out.push(mappedAck);
    }

    const sysText = "Live admin support requested. Waiting for approval...";
    const sysMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId,
        senderType: SupportSenderType.SYSTEM,
        senderName: "System",
        body: sysText,
      },
    });

    await this.prisma.supportSession.update({
      where: { id: sessionId },
      data: {
        status: SupportSessionStatus.PENDING,
        requestedAt: new Date(),
        lastMessageText: sysText,
        lastMessageAt: sysMsg.createdAt,
      },
    });

    const mappedSys = mapMessage(sysMsg);
    this.supportGateway.emitMessage({
      sessionId,
      userId,
      message: mappedSys,
    });
    this.supportGateway.emitStatusChange({
      sessionId,
      userId,
      status: SupportSessionStatus.PENDING,
      assignedAdminName: null,
    });
    out.push(mappedSys);

    this.notifications.notifyAdmins({
      type: NotificationType.SYSTEM,
      title: "New live support request",
      body: "A user requested to chat with an admin agent.",
      href: "/customer-chat",
    });

    return { status: SupportSessionStatus.PENDING, messages: out };
  }

  async requestAgent(userId: string) {
    const { session } = await this.getOrCreateUserSession(userId);
    if (session.status !== SupportSessionStatus.BOT) {
      return { status: session.status, messages: [] as SafeSupportMessage[] };
    }
    return this.escalateSessionToPending(session.id, userId, true);
  }

  async cancelRequest(userId: string) {
    const { session } = await this.getOrCreateUserSession(userId);
    if (session.status !== SupportSessionStatus.PENDING) {
      return { status: session.status, messages: [] as SafeSupportMessage[] };
    }
    this.clearFirstReplyTimer(session.id);

    const sysText = "Request cancelled. You are back with AI Assistant.";
    const sysMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.SYSTEM,
        senderName: "System",
        body: sysText,
      },
    });
    await this.prisma.supportSession.update({
      where: { id: session.id },
      data: {
        status: SupportSessionStatus.BOT,
        requestedAt: null,
        lastMessageText: sysText,
        lastMessageAt: sysMsg.createdAt,
      },
    });

    const mapped = mapMessage(sysMsg);
    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId,
      message: mapped,
    });
    this.supportGateway.emitStatusChange({
      sessionId: session.id,
      userId,
      status: SupportSessionStatus.BOT,
      assignedAdminName: null,
    });

    return { status: SupportSessionStatus.BOT, messages: [mapped] };
  }

  async endUserLiveChat(userId: string) {
    const { session } = await this.getOrCreateUserSession(userId);
    if (session.status !== SupportSessionStatus.LIVE) {
      return { status: session.status, messages: [] as SafeSupportMessage[] };
    }
    if (session.initiatedByAdmin) {
      throw new ForbiddenException(
        "This conversation was started by Admin and can only be ended by Admin."
      );
    }
    this.clearFirstReplyTimer(session.id);

    const sysText = "Chat ended by user. You are back with AI Assistant.";
    const sysMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.SYSTEM,
        senderName: "System",
        body: sysText,
      },
    });
    await this.prisma.supportSession.update({
      where: { id: session.id },
      data: {
        status: SupportSessionStatus.BOT,
        assignedAdminId: null,
        lastMessageText: sysText,
        lastMessageAt: sysMsg.createdAt,
      },
    });

    const mapped = mapMessage(sysMsg);
    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId,
      message: mapped,
    });
    this.supportGateway.emitStatusChange({
      sessionId: session.id,
      userId,
      status: SupportSessionStatus.BOT,
      assignedAdminName: null,
    });

    return { status: SupportSessionStatus.BOT, messages: [mapped] };
  }

  // ==================== ADMIN QUEUE ====================

  async listAdminSessions(typeParam?: string): Promise<SafeSupportSession[]> {
    const where =
      typeParam === "SELLER"
        ? {
            type: SupportSessionType.SELLER,
            status: {
              in: [
                SupportSessionStatus.PENDING,
                SupportSessionStatus.LIVE,
                SupportSessionStatus.RESOLVED,
              ],
            },
          }
        : typeParam === "CUSTOMER"
          ? {
              type: SupportSessionType.CUSTOMER,
              status: {
                in: [
                  SupportSessionStatus.PENDING,
                  SupportSessionStatus.LIVE,
                  SupportSessionStatus.RESOLVED,
                ],
              },
            }
          : {
              status: {
                in: [
                  SupportSessionStatus.PENDING,
                  SupportSessionStatus.LIVE,
                  SupportSessionStatus.RESOLVED,
                ],
              },
            };

    const rows = await this.prisma.supportSession.findMany({
      where,
      include: this.sessionInclude,
      orderBy: [{ lastMessageAt: "desc" }],
      take: 100,
    });

    // Prioritize PENDING first, then LIVE, then RESOLVED
    const rank: Record<SupportSessionStatus, number> = {
      PENDING: 0,
      LIVE: 1,
      BOT: 2,
      RESOLVED: 3,
    };

    const sorted = rows.sort(
      (a, b) =>
        rank[a.status] - rank[b.status] ||
        b.lastMessageAt.getTime() - a.lastMessageAt.getTime()
    );

    return Promise.all(
      sorted.map(async (r) => {
        const deadline = await this.getFirstReplyDeadlineIso(r);
        return this.mapSession(r, deadline);
      })
    );
  }

  async getAdminSessionMessages(sessionId: string): Promise<SafeSupportMessage[]> {
    const session = await this.prisma.supportSession.findUnique({
      where: { id: sessionId },
      select: { id: true },
    });
    if (!session) throw new NotFoundException("Support session not found.");

    const rows = await this.prisma.supportMessage.findMany({
      where: { sessionId },
      include: { subscription: { select: SUBSCRIPTION_REF_SELECT } },
      orderBy: { createdAt: "asc" },
      take: 200,
    });
    return rows.map(mapMessage);
  }

  /**
   * Admin initiates (or resumes) a LIVE support chat with a seller directly
   * from Subscribers / Payment details. Never auto-closes and only Admin can end it.
   */
  async initiateAdminSellerChat(
    adminId: string,
    params: { subscriptionId?: string; storeId?: string }
  ) {
    let targetUserId: string | null = null;
    let paymentRef: SafePaymentReference | null = null;

    if (params.subscriptionId?.trim()) {
      const sub = await this.prisma.sellerSubscription.findUnique({
        where: { id: params.subscriptionId.trim() },
        include: { store: { select: { userId: true } } },
      });
      if (!sub) {
        throw new NotFoundException("Subscription record not found.");
      }
      targetUserId = sub.store.userId;
      paymentRef = mapPaymentRef(sub);
    } else if (params.storeId?.trim()) {
      const store = await this.prisma.store.findUnique({
        where: { id: params.storeId.trim() },
        select: { userId: true },
      });
      if (!store) {
        throw new NotFoundException("Seller store not found.");
      }
      targetUserId = store.userId;
    } else {
      throw new BadRequestException(
        "Provide either a subscriptionId or storeId."
      );
    }

    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { firstName: true, lastName: true },
    });
    const adminName =
      `${admin?.firstName ?? ""} ${admin?.lastName ?? ""}`.trim() || "Admin";

    let session = await this.prisma.supportSession.findFirst({
      where: {
        userId: targetUserId,
        type: SupportSessionType.SELLER,
        status: {
          in: [
            SupportSessionStatus.LIVE,
            SupportSessionStatus.PENDING,
            SupportSessionStatus.BOT,
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      include: this.sessionInclude,
    });

    if (!session) {
      const sysText = `${adminName} (Admin) started a conversation.`;
      session = await this.prisma.supportSession.create({
        data: {
          userId: targetUserId,
          type: SupportSessionType.SELLER,
          status: SupportSessionStatus.LIVE,
          initiatedByAdmin: true,
          assignedAdminId: adminId,
          approvedAt: new Date(),
          lastMessageText: sysText,
          lastMessageAt: new Date(),
          messages: {
            create: {
              senderType: SupportSenderType.SYSTEM,
              senderName: "System",
              body: sysText,
            },
          },
        },
        include: this.sessionInclude,
      });
    } else if (
      session.status !== SupportSessionStatus.LIVE ||
      !session.initiatedByAdmin ||
      session.assignedAdminId !== adminId
    ) {
      this.clearFirstReplyTimer(session.id);
      session = await this.prisma.supportSession.update({
        where: { id: session.id },
        data: {
          status: SupportSessionStatus.LIVE,
          initiatedByAdmin: true,
          assignedAdminId: adminId,
          approvedAt: session.approvedAt ?? new Date(),
        },
        include: this.sessionInclude,
      });
    } else {
      this.clearFirstReplyTimer(session.id);
    }

    const messages = await this.prisma.supportMessage.findMany({
      where: { sessionId: session.id },
      include: { subscription: { select: SUBSCRIPTION_REF_SELECT } },
      orderBy: { createdAt: "asc" },
      take: 200,
    });

    this.supportGateway.emitStatusChange({
      sessionId: session.id,
      userId: session.userId,
      status: SupportSessionStatus.LIVE,
      assignedAdminName: adminName,
      initiatedByAdmin: true,
      firstReplyDeadlineAt: null,
    });

    this.notifications.notifyUser({
      userId: session.userId,
      type: NotificationType.SYSTEM,
      title: `${adminName} (Admin) started a chat with you`,
      body: "Open Help & Support to view the conversation.",
      href: "/help",
    });

    return {
      session: this.mapSession(session, null),
      messages: messages.map(mapMessage),
      paymentRef,
    };
  }

  async approveSession(adminId: string, sessionId: string) {
    const [admin, session] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: adminId },
        select: { firstName: true, lastName: true },
      }),
      this.prisma.supportSession.findUnique({
        where: { id: sessionId },
      }),
    ]);
    if (!session) throw new NotFoundException("Support session not found.");
    if (session.status === SupportSessionStatus.RESOLVED) {
      throw new BadRequestException("This session is already resolved.");
    }

    const adminName =
      `${admin?.firstName ?? ""} ${admin?.lastName ?? ""}`.trim() || "Admin";
    const approvedAt = new Date();
    const firstReplyDeadlineAt = new Date(
      approvedAt.getTime() + FIRST_REPLY_TIMEOUT_MS
    ).toISOString();
    const sysText = `${adminName} (Admin) joined the live chat.`;

    const sysMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.SYSTEM,
        senderName: "System",
        body: sysText,
      },
    });

    const autoMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.ADMIN,
        senderName: `${adminName} (Admin)`,
        body: AUTO_GREETING_MESSAGE,
      },
    });

    const updated = await this.prisma.supportSession.update({
      where: { id: session.id },
      data: {
        status: SupportSessionStatus.LIVE,
        assignedAdminId: adminId,
        approvedAt,
        lastMessageText: AUTO_GREETING_MESSAGE.slice(0, 140),
        lastMessageAt: autoMsg.createdAt,
      },
      include: this.sessionInclude,
    });

    const mappedSys = mapMessage(sysMsg);
    const mappedAuto = mapMessage(autoMsg);

    this.scheduleFirstReplyTimer(session.id, approvedAt.getTime());

    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId: session.userId,
      message: mappedSys,
    });
    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId: session.userId,
      message: mappedAuto,
    });
    this.supportGateway.emitStatusChange({
      sessionId: session.id,
      userId: session.userId,
      status: SupportSessionStatus.LIVE,
      assignedAdminName: adminName,
      firstReplyDeadlineAt,
    });

    return {
      session: this.mapSession(updated, firstReplyDeadlineAt),
      message: mappedAuto,
      messages: [mappedSys, mappedAuto],
    };
  }

  async resolveSession(adminId: string, sessionId: string, rejected = false) {
    const session = await this.prisma.supportSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException("Support session not found.");
    this.clearFirstReplyTimer(session.id);

    const sysText = rejected
      ? "Support request was declined by admin."
      : "Chat marked as resolved by admin.";
    const sysMsg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.SYSTEM,
        senderName: "System",
        body: sysText,
      },
    });

    const updated = await this.prisma.supportSession.update({
      where: { id: session.id },
      data: {
        status: SupportSessionStatus.RESOLVED,
        assignedAdminId: session.assignedAdminId ?? adminId,
        resolvedAt: new Date(),
        lastMessageText: sysText,
        lastMessageAt: sysMsg.createdAt,
      },
      include: this.sessionInclude,
    });

    const mappedSys = mapMessage(sysMsg);
    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId: session.userId,
      message: mappedSys,
    });
    this.supportGateway.emitStatusChange({
      sessionId: session.id,
      userId: session.userId,
      status: SupportSessionStatus.RESOLVED,
      assignedAdminName: null,
    });

    return {
      session: this.mapSession(updated),
      message: mappedSys,
    };
  }

  async sendAdminMessage(
    adminId: string,
    sessionId: string,
    rawBody: string,
    subscriptionId?: string
  ) {
    const body = rawBody.trim();
    if (!body) throw new BadRequestException("Message cannot be empty.");

    const [admin, session] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: adminId },
        select: { firstName: true, lastName: true },
      }),
      this.prisma.supportSession.findUnique({
        where: { id: sessionId },
      }),
    ]);

    if (!session) throw new NotFoundException("Support session not found.");
    if (session.status !== SupportSessionStatus.LIVE) {
      throw new BadRequestException(
        session.status === SupportSessionStatus.RESOLVED
          ? "This chat session has been ended. No further messages can be sent."
          : "Approve this request first before sending live messages."
      );
    }

    let validSubId: string | null = null;
    if (subscriptionId?.trim()) {
      const sub = await this.prisma.sellerSubscription.findUnique({
        where: { id: subscriptionId.trim() },
        include: { store: { select: { userId: true } } },
      });
      if (sub && sub.store.userId === session.userId) {
        validSubId = sub.id;
      }
    }

    const adminName =
      `${admin?.firstName ?? ""} ${admin?.lastName ?? ""}`.trim() || "Admin";
    const msg = await this.prisma.supportMessage.create({
      data: {
        sessionId: session.id,
        senderType: SupportSenderType.ADMIN,
        senderName: `${adminName} (Admin)`,
        body,
        subscriptionId: validSubId,
      },
      include: {
        subscription: { select: SUBSCRIPTION_REF_SELECT },
      },
    });

    await this.prisma.supportSession.update({
      where: { id: session.id },
      data: {
        lastMessageText: body.slice(0, 140),
        lastMessageAt: msg.createdAt,
      },
    });

    const mapped = mapMessage(msg);
    this.supportGateway.emitMessage({
      sessionId: session.id,
      userId: session.userId,
      message: mapped,
    });

    this.notifications.notifyUser({
      userId: session.userId,
      type: NotificationType.SYSTEM,
      title: `New message from ${adminName} (Support)`,
      body: body.slice(0, 120),
      href: session.type === SupportSessionType.SELLER ? "/help" : "/account/help",
    });

    return { message: mapped };
  }
}
