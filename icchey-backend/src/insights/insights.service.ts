import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  IncompleteCheckoutStatus,
  NotificationType,
  OrderStatus,
  Prisma,
  ProductStatus,
} from "@prisma/client";
import { MailService } from "../mail/mail.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  UpdateIncompleteCheckoutDto,
  UpsertIncompleteCheckoutDto,
} from "./dto/incomplete-checkout.dto";
import type { SendCartReminderDto } from "./dto/send-cart-reminder.dto";
import type { SendFollowUpDto } from "./dto/send-follow-up.dto";

const VIEW_DEDUPE_MS = 2 * 60 * 1000;
const SEARCH_DEDUPE_MS = 30 * 1000;
const FOLLOW_UP_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface AbandonedCartItemPreview {
  productId: string;
  slug: string;
  title: string;
  image: string | null;
  qty: number;
  unitPrice: number;
}

export interface AbandonedCartSummary {
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  customerInitials: string;
  itemCount: number;
  totalQuantity: number;
  cartTotal: number;
  items: AbandonedCartItemPreview[];
  oldestAt: Date;
  lastActivityAt: Date;
  lastReminderAt: Date | null;
  canRemind: boolean;
}

export interface IncompleteCheckoutRow {
  id: string;
  sessionKey: string;
  userId: string | null;
  customerName: string | null;
  phone: string | null;
  email: string | null;
  district: string | null;
  upazila: string | null;
  street: string | null;
  paymentMethod: string | null;
  promoCode: string | null;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  items: Array<{
    productId?: string;
    slug?: string;
    title: string;
    image?: string;
    qty: number;
    unitPrice: number;
  }>;
  status: IncompleteCheckoutStatus;
  adminNote: string | null;
  convertedGroupCode: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SearchLogRow {
  id: string;
  normalizedQuery: string;
  displayQuery: string;
  resultCount: number;
  searchCount: number;
  zeroResultCount: number;
  lastSearchedAt: Date;
}

export interface MostViewedProductItem {
  id: string;
  slug: string;
  title: string;
  image: string | null;
  storeName: string;
  price: number;
  stock: number;
  soldCount: number;
  viewCount: number;
  interestedCustomers: number;
}

export interface InterestedCustomerItem {
  id: string;
  userId: string;
  customerName: string;
  customerFirstName: string;
  customerEmail: string;
  customerInitials: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  productImage: string | null;
  price: number;
  viewCount: number;
  lastViewedAt: Date;
  lastFollowUpAt: Date | null;
  hasOrdered: boolean;
  canFollowUp: boolean;
}

function formatTaka(amount: number): string {
  return `৳${new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(amount)))}`;
}

@Injectable()
export class InsightsService {
  private readonly logger = new Logger(InsightsService.name);
  private readonly recentViewKeys = new Map<string, number>();
  private readonly recentSearchKeys = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService
  ) {}

  private getWebsiteBaseUrl(): string {
    const explicit = this.config.get<string>("WEBSITE_URL")?.trim();
    if (explicit) return explicit.replace(/\/$/, "");

    const corsOrigin = this.config.get<string>("CORS_ORIGIN") ?? "";
    const first = corsOrigin
      .split(",")
      .map((s) => s.trim())
      .find((s) => s.length > 0);
    return (first || "http://localhost:3000").replace(/\/$/, "");
  }

  private isDuplicateView(key: string): boolean {
    const now = Date.now();
    // Opportunistic lightweight cleanup so RAM never grows unbounded
    if (this.recentViewKeys.size > 5000) {
      for (const [k, ts] of this.recentViewKeys.entries()) {
        if (now - ts > VIEW_DEDUPE_MS) this.recentViewKeys.delete(k);
      }
    }

    const last = this.recentViewKeys.get(key);
    if (last && now - last < VIEW_DEDUPE_MS) {
      return true;
    }
    this.recentViewKeys.set(key, now);
    return false;
  }

  async trackProductView(
    slugOrId: string,
    customerId: string | null,
    clientKey: string
  ): Promise<{ tracked: boolean }> {
    const product = await this.prisma.product.findFirst({
      where: {
        status: ProductStatus.ACTIVE,
        OR: [{ slug: slugOrId }, { id: slugOrId }],
      },
      select: { id: true },
    });
    if (!product) {
      return { tracked: false };
    }

    const dedupeKey = `${customerId ?? clientKey}:${product.id}`;
    if (this.isDuplicateView(dedupeKey)) {
      return { tracked: false };
    }

    if (customerId) {
      await this.prisma.$transaction([
        this.prisma.product.update({
          where: { id: product.id },
          data: { viewCount: { increment: 1 } },
        }),
        this.prisma.productView.upsert({
          where: {
            userId_productId: {
              userId: customerId,
              productId: product.id,
            },
          },
          create: {
            userId: customerId,
            productId: product.id,
            viewCount: 1,
            lastViewedAt: new Date(),
          },
          update: {
            viewCount: { increment: 1 },
            lastViewedAt: new Date(),
          },
        }),
      ]);
    } else {
      await this.prisma.product.update({
        where: { id: product.id },
        data: { viewCount: { increment: 1 } },
      });
    }

    return { tracked: true };
  }

  async getMostViewedProducts(limit = 30): Promise<MostViewedProductItem[]> {
    const take = Math.min(Math.max(1, Math.floor(limit) || 30), 100);
    const products = await this.prisma.product.findMany({
      where: { status: ProductStatus.ACTIVE },
      orderBy: [{ viewCount: "desc" }, { soldCount: "desc" }],
      take,
      select: {
        id: true,
        slug: true,
        title: true,
        viewCount: true,
        soldCount: true,
        store: { select: { name: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          select: { price: true, salePrice: true, stock: true },
        },
        _count: { select: { productViews: true } },
      },
    });

    return products.map((p) => {
      const prices = p.variants
        .map((v) =>
          v.salePrice && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((n) => n > 0);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const totalStock = p.variants.reduce((sum, v) => sum + v.stock, 0);

      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        image: p.images[0]?.url ?? null,
        storeName: p.store.name,
        price: minPrice,
        stock: totalStock,
        soldCount: p.soldCount,
        viewCount: p.viewCount,
        interestedCustomers: p._count.productViews,
      };
    });
  }

  async getInterestedCustomers(params: {
    minViews?: number;
    hideOrdered?: boolean;
    limit?: number;
  }): Promise<InterestedCustomerItem[]> {
    const minViews = Math.max(1, Math.floor(params.minViews ?? 1) || 1);
    const take = Math.min(Math.max(1, Math.floor(params.limit ?? 50) || 50), 100);

    const rows = await this.prisma.productView.findMany({
      where: {
        viewCount: { gte: minViews },
        product: { status: ProductStatus.ACTIVE },
      },
      orderBy: [{ viewCount: "desc" }, { lastViewedAt: "desc" }],
      take,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        product: {
          select: {
            id: true,
            slug: true,
            title: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
            variants: {
              select: { price: true, salePrice: true },
            },
          },
        },
      },
    });

    if (rows.length === 0) return [];

    // Check which (userId, productId) pairs already have a non-cancelled order
    const userIds = Array.from(new Set(rows.map((r) => r.userId)));
    const productIds = Array.from(new Set(rows.map((r) => r.productId)));

    const orderItems = await this.prisma.orderItem.findMany({
      where: {
        productId: { in: productIds },
        order: {
          userId: { in: userIds },
          status: { not: OrderStatus.CANCELLED },
        },
      },
      select: {
        productId: true,
        order: { select: { userId: true } },
      },
    });

    const orderedSet = new Set(
      orderItems.map((item) => `${item.order.userId}:${item.productId}`)
    );

    const now = Date.now();
    const mapped: InterestedCustomerItem[] = rows.map((row) => {
      const prices = row.product.variants
        .map((v) =>
          v.salePrice && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((n) => n > 0);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const fullName =
        `${row.user.firstName} ${row.user.lastName}`.trim() || "Customer";
      const initials =
        `${row.user.firstName[0] ?? ""}${row.user.lastName[0] ?? ""}`.toUpperCase() ||
        "CU";
      const hasOrdered = orderedSet.has(`${row.userId}:${row.productId}`);
      const canFollowUp =
        !row.lastFollowUpAt ||
        now - row.lastFollowUpAt.getTime() >= FOLLOW_UP_COOLDOWN_MS;

      return {
        id: row.id,
        userId: row.userId,
        customerName: fullName,
        customerFirstName: row.user.firstName || "there",
        customerEmail: row.user.email,
        customerInitials: initials,
        productId: row.productId,
        productSlug: row.product.slug,
        productTitle: row.product.title,
        productImage: row.product.images[0]?.url ?? null,
        price: minPrice,
        viewCount: row.viewCount,
        lastViewedAt: row.lastViewedAt,
        lastFollowUpAt: row.lastFollowUpAt,
        hasOrdered,
        canFollowUp,
      };
    });

    return params.hideOrdered ? mapped.filter((item) => !item.hasOrdered) : mapped;
  }

  async sendFollowUp(dto: SendFollowUpDto): Promise<{
    sentEmail: boolean;
    sentInApp: boolean;
    lastFollowUpAt: Date;
  }> {
    const channel = dto.channel ?? "BOTH";
    const sendEmail = channel === "BOTH" || channel === "EMAIL";
    const sendInApp = channel === "BOTH" || channel === "IN_APP";

    const view = await this.prisma.productView.findUnique({
      where: {
        userId_productId: {
          userId: dto.userId,
          productId: dto.productId,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isActive: true,
          },
        },
        product: {
          select: {
            id: true,
            slug: true,
            title: true,
            status: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
            variants: {
              select: { price: true, salePrice: true },
            },
          },
        },
      },
    });

    if (!view) {
      throw new NotFoundException("Customer product view record not found.");
    }
    if (!view.user.isActive) {
      throw new BadRequestException("Cannot send follow-up to a blocked customer.");
    }
    if (view.product.status !== ProductStatus.ACTIVE) {
      throw new BadRequestException("This product is no longer active.");
    }

    if (
      view.lastFollowUpAt &&
      Date.now() - view.lastFollowUpAt.getTime() < FOLLOW_UP_COOLDOWN_MS
    ) {
      throw new BadRequestException(
        "A follow-up was already sent to this customer for this product in the last 24 hours."
      );
    }

    const promoCode = dto.promoCode?.trim().toUpperCase() || null;
    const message = dto.message.trim();
    const prices = view.product.variants
      .map((v) =>
        v.salePrice && v.salePrice > 0 ? v.salePrice : v.price
      )
      .filter((n) => n > 0);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const priceText = minPrice > 0 ? formatTaka(minPrice) : null;
    const productHref = `/products/${view.product.slug}`;
    const productUrl = `${this.getWebsiteBaseUrl()}${productHref}`;

    let sentInApp = false;
    let sentEmail = false;

    if (sendInApp) {
      this.notifications.notifyUser({
        userId: view.user.id,
        type: NotificationType.SYSTEM,
        title: promoCode
          ? `Special offer on ${view.product.title} (${promoCode})`
          : `Still thinking about ${view.product.title}?`,
        body: promoCode ? `${message} Use code: ${promoCode}` : message,
        href: productHref,
      });
      sentInApp = true;
    }

    if (sendEmail) {
      try {
        await this.mailService.sendProductFollowUpEmail({
          to: view.user.email,
          firstName: view.user.firstName,
          productTitle: view.product.title,
          productImage: view.product.images[0]?.url ?? null,
          priceText,
          productUrl,
          message,
          promoCode,
        });
        sentEmail = true;
      } catch (err) {
        this.logger.warn(
          `Failed to send follow-up email to ${view.user.email}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        if (!sendInApp) {
          throw new BadRequestException(
            "Unable to deliver follow-up email right now. Please check SMTP settings."
          );
        }
      }
    }

    const now = new Date();
    await this.prisma.productView.update({
      where: { id: view.id },
      data: { lastFollowUpAt: now },
    });

    return { sentEmail, sentInApp, lastFollowUpAt: now };
  }

  // ==================== ABANDONED CART RECOVERY ====================

  async getAbandonedCarts(params: {
    minHours?: number;
    limit?: number;
  }): Promise<AbandonedCartSummary[]> {
    const minHours = Math.max(0, Number(params.minHours ?? 1) || 0);
    const take = Math.min(Math.max(1, Math.floor(params.limit ?? 50) || 50), 100);
    const cutoff = new Date(Date.now() - minHours * 60 * 60 * 1000);

    const rows = await this.prisma.cartItem.findMany({
      where: {
        user: { isActive: true },
        product: { status: ProductStatus.ACTIVE },
      },
      orderBy: { updatedAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        product: {
          select: {
            id: true,
            slug: true,
            title: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
            variants: {
              select: { id: true, price: true, salePrice: true },
            },
          },
        },
        variant: {
          select: { id: true, price: true, salePrice: true },
        },
      },
      take: 600,
    });

    const grouped = new Map<
      string,
      {
        user: (typeof rows)[number]["user"];
        items: AbandonedCartItemPreview[];
        totalQuantity: number;
        cartTotal: number;
        oldestAt: Date;
        lastActivityAt: Date;
        lastReminderAt: Date | null;
      }
    >();

    for (const row of rows) {
      const unitSource = row.variant ?? row.product.variants[0] ?? null;
      const unitPrice = unitSource
        ? unitSource.salePrice && unitSource.salePrice > 0
          ? unitSource.salePrice
          : unitSource.price
        : 0;

      const preview: AbandonedCartItemPreview = {
        productId: row.product.id,
        slug: row.product.slug,
        title: row.product.title,
        image: row.product.images[0]?.url ?? null,
        qty: row.quantity,
        unitPrice,
      };

      const existing = grouped.get(row.userId);
      if (existing) {
        existing.items.push(preview);
        existing.totalQuantity += row.quantity;
        existing.cartTotal += unitPrice * row.quantity;
        if (row.createdAt < existing.oldestAt) existing.oldestAt = row.createdAt;
        if (row.updatedAt > existing.lastActivityAt) {
          existing.lastActivityAt = row.updatedAt;
        }
        if (
          row.lastReminderAt &&
          (!existing.lastReminderAt ||
            row.lastReminderAt > existing.lastReminderAt)
        ) {
          existing.lastReminderAt = row.lastReminderAt;
        }
      } else {
        grouped.set(row.userId, {
          user: row.user,
          items: [preview],
          totalQuantity: row.quantity,
          cartTotal: unitPrice * row.quantity,
          oldestAt: row.createdAt,
          lastActivityAt: row.updatedAt,
          lastReminderAt: row.lastReminderAt,
        });
      }
    }

    const now = Date.now();
    const list: AbandonedCartSummary[] = [];

    for (const [userId, g] of grouped.entries()) {
      if (minHours > 0 && g.lastActivityAt > cutoff) continue;
      const fullName =
        `${g.user.firstName} ${g.user.lastName}`.trim() || "Customer";
      const initials =
        `${g.user.firstName[0] ?? ""}${g.user.lastName[0] ?? ""}`.toUpperCase() ||
        "CU";
      const canRemind =
        !g.lastReminderAt ||
        now - g.lastReminderAt.getTime() >= FOLLOW_UP_COOLDOWN_MS;

      list.push({
        userId,
        customerName: fullName,
        customerEmail: g.user.email,
        customerPhone: g.user.phone,
        customerInitials: initials,
        itemCount: g.items.length,
        totalQuantity: g.totalQuantity,
        cartTotal: g.cartTotal,
        items: g.items.slice(0, 4),
        oldestAt: g.oldestAt,
        lastActivityAt: g.lastActivityAt,
        lastReminderAt: g.lastReminderAt,
        canRemind,
      });
    }

    return list
      .sort(
        (a, b) =>
          b.cartTotal - a.cartTotal ||
          b.lastActivityAt.getTime() - a.lastActivityAt.getTime()
      )
      .slice(0, take);
  }

  async sendCartReminder(dto: SendCartReminderDto): Promise<{
    sentEmail: boolean;
    sentInApp: boolean;
    lastReminderAt: Date;
  }> {
    const channel = dto.channel ?? "BOTH";
    const sendEmail = channel === "BOTH" || channel === "EMAIL";
    const sendInApp = channel === "BOTH" || channel === "IN_APP";

    const cartRows = await this.prisma.cartItem.findMany({
      where: {
        userId: dto.userId,
        product: { status: ProductStatus.ACTIVE },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isActive: true,
          },
        },
        product: {
          select: {
            title: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
            variants: { select: { price: true, salePrice: true } },
          },
        },
        variant: { select: { price: true, salePrice: true } },
      },
    });

    if (cartRows.length === 0) {
      throw new NotFoundException("This customer no longer has active items in cart.");
    }

    const user = cartRows[0].user;
    if (!user.isActive) {
      throw new BadRequestException("Cannot send reminder to a blocked customer.");
    }

    const lastReminder = cartRows.reduce<Date | null>((latest, r) => {
      if (!r.lastReminderAt) return latest;
      return !latest || r.lastReminderAt > latest ? r.lastReminderAt : latest;
    }, null);

    if (
      lastReminder &&
      Date.now() - lastReminder.getTime() < FOLLOW_UP_COOLDOWN_MS
    ) {
      throw new BadRequestException(
        "A cart reminder was already sent to this customer in the last 24 hours."
      );
    }

    const promoCode = dto.promoCode?.trim().toUpperCase() || null;
    const message = dto.message.trim();
    const mappedItems = cartRows.map((row) => {
      const unitSource = row.variant ?? row.product.variants[0] ?? null;
      const unitPrice = unitSource
        ? unitSource.salePrice && unitSource.salePrice > 0
          ? unitSource.salePrice
          : unitSource.price
        : 0;
      return {
        title: row.product.title,
        image: row.product.images[0]?.url ?? null,
        qty: row.quantity,
        unitPrice,
        priceText: formatTaka(unitPrice * row.quantity),
      };
    });
    const cartTotal = mappedItems.reduce(
      (sum, i) => sum + i.unitPrice * i.qty,
      0
    );
    const cartUrl = `${this.getWebsiteBaseUrl()}/cart`;

    let sentInApp = false;
    let sentEmail = false;

    if (sendInApp) {
      this.notifications.notifyUser({
        userId: user.id,
        type: NotificationType.SYSTEM,
        title: promoCode
          ? `Complete your cart & save (${promoCode})`
          : `You left ${mappedItems.length} item${mappedItems.length > 1 ? "s" : ""} in your cart`,
        body: promoCode ? `${message} Use code: ${promoCode}` : message,
        href: "/cart",
      });
      sentInApp = true;
    }

    if (sendEmail) {
      try {
        await this.mailService.sendCartRecoveryEmail({
          to: user.email,
          firstName: user.firstName,
          items: mappedItems,
          totalText: formatTaka(cartTotal),
          cartUrl,
          message,
          promoCode,
        });
        sentEmail = true;
      } catch (err) {
        this.logger.warn(
          `Failed to send cart recovery email to ${user.email}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        if (!sendInApp) {
          throw new BadRequestException(
            "Unable to deliver cart reminder email right now. Please check SMTP settings."
          );
        }
      }
    }

    const now = new Date();
    await this.prisma.cartItem.updateMany({
      where: { userId: dto.userId },
      data: { lastReminderAt: now },
    });

    return { sentEmail, sentInApp, lastReminderAt: now };
  }

  // ==================== INCOMPLETE CHECKOUT CAPTURE ====================

  async upsertIncompleteCheckout(
    dto: UpsertIncompleteCheckoutDto,
    userId: string | null
  ): Promise<{ saved: boolean }> {
    const cleanPhone = dto.phone?.trim() || null;
    const cleanSession = dto.sessionKey.trim();
    if (!cleanSession) return { saved: false };

    const items = Array.isArray(dto.items)
      ? dto.items
          .filter((i) => i && typeof i.title === "string" && i.title.trim())
          .slice(0, 20)
          .map((i) => ({
            productId: i.productId ? String(i.productId) : undefined,
            slug: i.slug ? String(i.slug) : undefined,
            title: String(i.title).trim().slice(0, 140),
            image: i.image ? String(i.image).slice(0, 500) : undefined,
            qty: Math.max(1, Math.min(99, Math.floor(Number(i.qty) || 1))),
            unitPrice: Math.max(0, Number(i.unitPrice) || 0),
          }))
      : [];

    if (!cleanPhone && items.length === 0) {
      return { saved: false };
    }

    const existing = await this.prisma.incompleteCheckout.findUnique({
      where: { sessionKey: cleanSession },
      select: { id: true, status: true },
    });

    // Do not reopen a checkout that already converted into a real order
    if (existing?.status === IncompleteCheckoutStatus.RECOVERED) {
      return { saved: false };
    }

    const payload = {
      userId: userId ?? undefined,
      customerName: dto.customerName?.trim().slice(0, 120) || null,
      phone: cleanPhone ? cleanPhone.slice(0, 30) : null,
      email: dto.email?.trim().slice(0, 160) || null,
      district: dto.district?.trim().slice(0, 80) || null,
      upazila: dto.upazila?.trim().slice(0, 80) || null,
      street: dto.street?.trim().slice(0, 260) || null,
      paymentMethod: dto.paymentMethod?.trim().slice(0, 20) || null,
      promoCode: dto.promoCode?.trim().toUpperCase().slice(0, 50) || null,
      subtotal: Math.max(0, Number(dto.subtotal) || 0),
      deliveryFee: Math.max(0, Number(dto.deliveryFee) || 0),
      totalAmount: Math.max(0, Number(dto.totalAmount) || 0),
      items: items as Prisma.InputJsonValue,
    };

    if (existing) {
      await this.prisma.incompleteCheckout.update({
        where: { id: existing.id },
        data: payload,
      });
    } else {
      await this.prisma.incompleteCheckout.create({
        data: {
          sessionKey: cleanSession,
          ...payload,
          status: IncompleteCheckoutStatus.OPEN,
        },
      });
    }

    return { saved: true };
  }

  async listIncompleteCheckouts(params: {
    status?: string;
    limit?: number;
  }): Promise<{
    checkouts: IncompleteCheckoutRow[];
    counts: {
      ALL: number;
      OPEN: number;
      CONTACTED: number;
      RECOVERED: number;
      DISMISSED: number;
    };
  }> {
    const take = Math.min(Math.max(1, Math.floor(params.limit ?? 60) || 60), 120);
    const validStatuses = new Set<string>(Object.values(IncompleteCheckoutStatus));
    const filterStatus =
      params.status && validStatuses.has(params.status)
        ? (params.status as IncompleteCheckoutStatus)
        : undefined;

    const [rows, groupedCounts] = await Promise.all([
      this.prisma.incompleteCheckout.findMany({
        where: filterStatus ? { status: filterStatus } : undefined,
        orderBy: { updatedAt: "desc" },
        take,
      }),
      this.prisma.incompleteCheckout.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const counts = {
      ALL: 0,
      OPEN: 0,
      CONTACTED: 0,
      RECOVERED: 0,
      DISMISSED: 0,
    };
    for (const g of groupedCounts) {
      const c = g._count._all;
      counts[g.status] = c;
      counts.ALL += c;
    }

    const checkouts: IncompleteCheckoutRow[] = rows.map((row) => ({
      id: row.id,
      sessionKey: row.sessionKey,
      userId: row.userId,
      customerName: row.customerName,
      phone: row.phone,
      email: row.email,
      district: row.district,
      upazila: row.upazila,
      street: row.street,
      paymentMethod: row.paymentMethod,
      promoCode: row.promoCode,
      subtotal: row.subtotal,
      deliveryFee: row.deliveryFee,
      totalAmount: row.totalAmount,
      items: Array.isArray(row.items)
        ? (row.items as IncompleteCheckoutRow["items"])
        : [],
      status: row.status,
      adminNote: row.adminNote,
      convertedGroupCode: row.convertedGroupCode,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));

    return { checkouts, counts };
  }

  async updateIncompleteCheckout(
    id: string,
    dto: UpdateIncompleteCheckoutDto
  ): Promise<IncompleteCheckoutRow> {
    const existing = await this.prisma.incompleteCheckout.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Incomplete checkout record not found.");
    }

    const updated = await this.prisma.incompleteCheckout.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.adminNote !== undefined
          ? { adminNote: dto.adminNote.trim().slice(0, 500) || null }
          : {}),
      },
    });

    return {
      id: updated.id,
      sessionKey: updated.sessionKey,
      userId: updated.userId,
      customerName: updated.customerName,
      phone: updated.phone,
      email: updated.email,
      district: updated.district,
      upazila: updated.upazila,
      street: updated.street,
      paymentMethod: updated.paymentMethod,
      promoCode: updated.promoCode,
      subtotal: updated.subtotal,
      deliveryFee: updated.deliveryFee,
      totalAmount: updated.totalAmount,
      items: Array.isArray(updated.items)
        ? (updated.items as IncompleteCheckoutRow["items"])
        : [],
      status: updated.status,
      adminNote: updated.adminNote,
      convertedGroupCode: updated.convertedGroupCode,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  // ==================== SEARCH ANALYTICS ====================

  trackSearchQuery(
    rawQuery: string,
    resultCount: number,
    clientKey: string
  ): void {
    const normalized = rawQuery
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .slice(0, 100);
    if (normalized.length < 2) return;

    const now = Date.now();
    if (this.recentSearchKeys.size > 5000) {
      for (const [k, ts] of this.recentSearchKeys.entries()) {
        if (now - ts > SEARCH_DEDUPE_MS) this.recentSearchKeys.delete(k);
      }
    }

    const dedupeKey = `${clientKey}:${normalized}`;
    const last = this.recentSearchKeys.get(dedupeKey);
    if (last && now - last < SEARCH_DEDUPE_MS) return;
    this.recentSearchKeys.set(dedupeKey, now);

    const safeCount = Math.max(0, Math.floor(Number(resultCount) || 0));
    const display = rawQuery.trim().replace(/\s+/g, " ").slice(0, 100);

    void this.prisma.searchLog
      .upsert({
        where: { normalizedQuery: normalized },
        create: {
          normalizedQuery: normalized,
          displayQuery: display,
          resultCount: safeCount,
          searchCount: 1,
          zeroResultCount: safeCount === 0 ? 1 : 0,
          lastSearchedAt: new Date(),
        },
        update: {
          displayQuery: display,
          resultCount: safeCount,
          searchCount: { increment: 1 },
          ...(safeCount === 0 ? { zeroResultCount: { increment: 1 } } : {}),
          lastSearchedAt: new Date(),
        },
      })
      .catch((err) => {
        this.logger.warn(
          `SearchLog upsert failed for "${normalized}": ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      });
  }

  async getSearchAnalytics(params: {
    mode?: string;
    limit?: number;
  }): Promise<{
    summary: {
      totalSearches: number;
      zeroResultSearches: number;
      uniqueTerms: number;
      zeroResultTerms: number;
    };
    searches: SearchLogRow[];
  }> {
    const take = Math.min(Math.max(1, Math.floor(params.limit ?? 60) || 60), 150);
    const zeroOnly = params.mode === "zero";

    const [searches, agg, uniqueTerms, zeroResultTerms] = await Promise.all([
      this.prisma.searchLog.findMany({
        where: zeroOnly ? { zeroResultCount: { gt: 0 } } : undefined,
        orderBy: zeroOnly
          ? [{ zeroResultCount: "desc" }, { lastSearchedAt: "desc" }]
          : [{ searchCount: "desc" }, { lastSearchedAt: "desc" }],
        take,
        select: {
          id: true,
          normalizedQuery: true,
          displayQuery: true,
          resultCount: true,
          searchCount: true,
          zeroResultCount: true,
          lastSearchedAt: true,
        },
      }),
      this.prisma.searchLog.aggregate({
        _sum: { searchCount: true, zeroResultCount: true },
      }),
      this.prisma.searchLog.count(),
      this.prisma.searchLog.count({ where: { zeroResultCount: { gt: 0 } } }),
    ]);

    return {
      summary: {
        totalSearches: agg._sum.searchCount ?? 0,
        zeroResultSearches: agg._sum.zeroResultCount ?? 0,
        uniqueTerms,
        zeroResultTerms,
      },
      searches,
    };
  }

  async deleteSearchLog(id: string): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.searchLog.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Search log entry not found.");
    }
    await this.prisma.searchLog.delete({ where: { id } });
    return { deleted: true };
  }
}
