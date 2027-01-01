import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { NotificationType, Role, StoreStatus } from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { ChatGateway } from "./chat.gateway";
import type { OpenConversationDto, SendChatMessageDto } from "./dto/chat.dto";

export interface ChatProductRef {
  id: string;
  slug: string;
  title: string;
  image: string | null;
  price: number;
  originalPrice: number;
}

export interface SafeChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: Role;
  body: string;
  product: ChatProductRef | null;
  readAt: string | null;
  createdAt: string;
}

export interface SafeCustomerConversation {
  id: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  storeLogoUrl: string | null;
  storeInitials: string;
  storeVerified: boolean;
  lastMessageText: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

export interface SafeSellerConversation {
  id: string;
  customerId: string;
  customerName: string;
  customerInitials: string;
  customerAvatarUrl: string | null;
  lastMessageText: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "IC";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

const MESSAGE_INCLUDE = {
  product: {
    select: {
      id: true,
      slug: true,
      title: true,
      images: {
        orderBy: { sortOrder: "asc" as const },
        take: 1,
        select: { url: true },
      },
      variants: {
        select: { price: true, salePrice: true },
      },
    },
  },
};

function mapMessage(row: {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: Role;
  body: string;
  readAt: Date | null;
  createdAt: Date;
  product: {
    id: string;
    slug: string;
    title: string;
    images: { url: string }[];
    variants: { price: number; salePrice: number | null }[];
  } | null;
}): SafeChatMessage {
  let productRef: ChatProductRef | null = null;
  if (row.product) {
    const regularPrices = row.product.variants
      .map((v) => v.price)
      .filter((p) => p > 0);
    const effectivePrices = row.product.variants
      .map((v) =>
        v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
      )
      .filter((p) => p > 0);
    const originalPrice =
      regularPrices.length > 0 ? Math.min(...regularPrices) : 0;
    const price =
      effectivePrices.length > 0 ? Math.min(...effectivePrices) : originalPrice;

    productRef = {
      id: row.product.id,
      slug: row.product.slug,
      title: row.product.title,
      image: row.product.images[0]?.url ?? null,
      price,
      originalPrice: originalPrice > 0 ? originalPrice : price,
    };
  }

  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    senderRole: row.senderRole,
    body: row.body,
    product: productRef,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
    private readonly notifications: NotificationsService
  ) {}

  // ==================== CUSTOMER ====================

  async listCustomerConversations(
    userId: string
  ): Promise<SafeCustomerConversation[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { customerId: userId },
      orderBy: { lastMessageAt: "desc" },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            status: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      storeId: row.store.id,
      storeName: row.store.name,
      storeSlug: row.store.slug,
      storeLogoUrl: row.store.logoUrl,
      storeInitials: getInitials(row.store.name),
      storeVerified: row.store.status === StoreStatus.APPROVED,
      lastMessageText: row.lastMessageText,
      lastMessageAt: row.lastMessageAt.toISOString(),
      unreadCount: row.customerUnread,
    }));
  }

  async openCustomerConversation(userId: string, dto: OpenConversationDto) {
    if (!dto.storeId && !dto.storeSlug) {
      throw new BadRequestException("Store ID or slug is required.");
    }

    const store = await this.prisma.store.findFirst({
      where: {
        ...(dto.storeId ? { id: dto.storeId } : { slug: dto.storeSlug }),
        status: StoreStatus.APPROVED,
      },
      select: {
        id: true,
        userId: true,
        name: true,
        slug: true,
        logoUrl: true,
        status: true,
      },
    });

    if (!store) {
      throw new NotFoundException("Store not found or unavailable.");
    }

    const conversation = await this.prisma.conversation.upsert({
      where: {
        customerId_storeId: {
          customerId: userId,
          storeId: store.id,
        },
      },
      update: {},
      create: {
        customerId: userId,
        storeId: store.id,
      },
    });

    const messages = await this.getCustomerMessages(userId, conversation.id);

    return {
      conversation: {
        id: conversation.id,
        storeId: store.id,
        storeName: store.name,
        storeSlug: store.slug,
        storeLogoUrl: store.logoUrl,
        storeInitials: getInitials(store.name),
        storeVerified: store.status === StoreStatus.APPROVED,
        lastMessageText: conversation.lastMessageText,
        lastMessageAt: conversation.lastMessageAt.toISOString(),
        unreadCount: 0,
      } satisfies SafeCustomerConversation,
      messages,
    };
  }

  async getCustomerMessages(
    userId: string,
    conversationId: string,
    afterIso?: string
  ): Promise<SafeChatMessage[]> {
    const conv = await this.prisma.conversation.findFirst({
      where: { id: conversationId, customerId: userId },
      select: { id: true, customerUnread: true },
    });
    if (!conv) {
      throw new NotFoundException("Conversation not found.");
    }

    const afterDate = afterIso ? new Date(afterIso) : null;
    const hasValidAfter = afterDate && !Number.isNaN(afterDate.getTime());

    const rows = await this.prisma.chatMessage.findMany({
      where: {
        conversationId,
        ...(hasValidAfter ? { createdAt: { gt: afterDate } } : {}),
      },
      orderBy: { createdAt: "asc" },
      take: hasValidAfter ? 100 : 120,
      include: MESSAGE_INCLUDE,
    });

    if (conv.customerUnread > 0 || rows.some((r) => r.senderRole === Role.SELLER && !r.readAt)) {
      const readAt = new Date();
      await this.prisma.$transaction([
        this.prisma.chatMessage.updateMany({
          where: {
            conversationId,
            senderRole: Role.SELLER,
            readAt: null,
          },
          data: { readAt },
        }),
        this.prisma.conversation.update({
          where: { id: conversationId },
          data: { customerUnread: 0 },
        }),
      ]);
      this.chatGateway.emitReadReceipt({
        conversationId,
        readerRole: Role.CUSTOMER,
        readAt: readAt.toISOString(),
      });
    }

    return rows.map(mapMessage);
  }

  async sendCustomerMessage(
    userId: string,
    conversationId: string,
    dto: SendChatMessageDto
  ): Promise<SafeChatMessage> {
    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException("Message cannot be empty.");
    }

    const conv = await this.prisma.conversation.findFirst({
      where: { id: conversationId, customerId: userId },
      select: {
        id: true,
        storeId: true,
        store: { select: { userId: true } },
        customer: { select: { firstName: true, lastName: true } },
      },
    });
    if (!conv) {
      throw new NotFoundException("Conversation not found.");
    }

    let resolvedProductId: string | null = null;
    if (dto.productId || dto.productSlug) {
      const prod = await this.prisma.product.findFirst({
        where: {
          storeId: conv.storeId,
          ...(dto.productId ? { id: dto.productId } : { slug: dto.productSlug }),
        },
        select: { id: true },
      });
      resolvedProductId = prod?.id ?? null;
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const msg = await tx.chatMessage.create({
        data: {
          conversationId: conv.id,
          senderId: userId,
          senderRole: Role.CUSTOMER,
          body,
          productId: resolvedProductId,
        },
        include: MESSAGE_INCLUDE,
      });

      const updatedConv = await tx.conversation.update({
        where: { id: conv.id },
        data: {
          lastMessageText: body.slice(0, 140),
          lastMessageAt: msg.createdAt,
          sellerUnread: { increment: 1 },
        },
      });

      return { msg, updatedConv };
    });

    const mapped = mapMessage(result.msg);
    this.chatGateway.emitNewMessage({
      conversationId: conv.id,
      customerId: userId,
      storeId: conv.storeId,
      message: mapped,
      lastMessageText: result.updatedConv.lastMessageText ?? body.slice(0, 140),
      lastMessageAt: result.updatedConv.lastMessageAt.toISOString(),
      customerUnread: result.updatedConv.customerUnread,
      sellerUnread: result.updatedConv.sellerUnread,
    });

    const customerName =
      `${conv.customer.firstName} ${conv.customer.lastName}`.trim() || "Customer";
    this.notifications.notifyUser({
      userId: conv.store.userId,
      type: NotificationType.SYSTEM,
      title: `New message from ${customerName}`,
      body: body.slice(0, 120),
      href: "/messages",
    });

    return mapped;
  }

  // ==================== SELLER ====================

  private async getSellerStoreId(userId: string): Promise<string> {
    const store = await this.prisma.store.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!store) {
      throw new NotFoundException("Seller store not found.");
    }
    return store.id;
  }

  async listSellerConversations(
    userId: string
  ): Promise<SafeSellerConversation[]> {
    const storeId = await this.getSellerStoreId(userId);
    const rows = await this.prisma.conversation.findMany({
      where: { storeId },
      orderBy: { lastMessageAt: "desc" },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
      },
    });

    return rows.map((row) => {
      const name =
        `${row.customer.firstName} ${row.customer.lastName}`.trim() ||
        "Customer";
      return {
        id: row.id,
        customerId: row.customer.id,
        customerName: name,
        customerInitials: getInitials(name),
        customerAvatarUrl: row.customer.avatarUrl,
        lastMessageText: row.lastMessageText,
        lastMessageAt: row.lastMessageAt.toISOString(),
        unreadCount: row.sellerUnread,
      };
    });
  }

  async getSellerMessages(
    userId: string,
    conversationId: string,
    afterIso?: string
  ): Promise<SafeChatMessage[]> {
    const storeId = await this.getSellerStoreId(userId);
    const conv = await this.prisma.conversation.findFirst({
      where: { id: conversationId, storeId },
      select: { id: true, sellerUnread: true },
    });
    if (!conv) {
      throw new NotFoundException("Conversation not found.");
    }

    const afterDate = afterIso ? new Date(afterIso) : null;
    const hasValidAfter = afterDate && !Number.isNaN(afterDate.getTime());

    const rows = await this.prisma.chatMessage.findMany({
      where: {
        conversationId,
        ...(hasValidAfter ? { createdAt: { gt: afterDate } } : {}),
      },
      orderBy: { createdAt: "asc" },
      take: hasValidAfter ? 100 : 120,
      include: MESSAGE_INCLUDE,
    });

    if (conv.sellerUnread > 0 || rows.some((r) => r.senderRole === Role.CUSTOMER && !r.readAt)) {
      const readAt = new Date();
      await this.prisma.$transaction([
        this.prisma.chatMessage.updateMany({
          where: {
            conversationId,
            senderRole: Role.CUSTOMER,
            readAt: null,
          },
          data: { readAt },
        }),
        this.prisma.conversation.update({
          where: { id: conversationId },
          data: { sellerUnread: 0 },
        }),
      ]);
      this.chatGateway.emitReadReceipt({
        conversationId,
        readerRole: Role.SELLER,
        readAt: readAt.toISOString(),
      });
    }

    return rows.map(mapMessage);
  }

  async sendSellerMessage(
    userId: string,
    conversationId: string,
    dto: SendChatMessageDto
  ): Promise<SafeChatMessage> {
    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException("Message cannot be empty.");
    }

    const storeId = await this.getSellerStoreId(userId);
    const conv = await this.prisma.conversation.findFirst({
      where: { id: conversationId, storeId },
      select: {
        id: true,
        storeId: true,
        customerId: true,
        store: { select: { name: true } },
      },
    });
    if (!conv) {
      throw new NotFoundException("Conversation not found.");
    }

    let resolvedProductId: string | null = null;
    if (dto.productId || dto.productSlug) {
      const prod = await this.prisma.product.findFirst({
        where: {
          storeId: conv.storeId,
          ...(dto.productId ? { id: dto.productId } : { slug: dto.productSlug }),
        },
        select: { id: true },
      });
      resolvedProductId = prod?.id ?? null;
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const msg = await tx.chatMessage.create({
        data: {
          conversationId: conv.id,
          senderId: userId,
          senderRole: Role.SELLER,
          body,
          productId: resolvedProductId,
        },
        include: MESSAGE_INCLUDE,
      });

      const updatedConv = await tx.conversation.update({
        where: { id: conv.id },
        data: {
          lastMessageText: body.slice(0, 140),
          lastMessageAt: msg.createdAt,
          customerUnread: { increment: 1 },
        },
      });

      return { msg, updatedConv };
    });

    const mapped = mapMessage(result.msg);
    this.chatGateway.emitNewMessage({
      conversationId: conv.id,
      customerId: conv.customerId,
      storeId: conv.storeId,
      message: mapped,
      lastMessageText: result.updatedConv.lastMessageText ?? body.slice(0, 140),
      lastMessageAt: result.updatedConv.lastMessageAt.toISOString(),
      customerUnread: result.updatedConv.customerUnread,
      sellerUnread: result.updatedConv.sellerUnread,
    });

    this.notifications.notifyUser({
      userId: conv.customerId,
      type: NotificationType.SYSTEM,
      title: `New message from ${conv.store.name}`,
      body: body.slice(0, 120),
      href: "/account/messages",
    });

    return mapped;
  }
}
