import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  NotificationType,
  OrderStatus,
  ProductStatus,
} from "@prisma/client";
import { MailService } from "../mail/mail.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type { SendFollowUpDto } from "./dto/send-follow-up.dto";

const VIEW_DEDUPE_MS = 2 * 60 * 1000;
const FOLLOW_UP_COOLDOWN_MS = 24 * 60 * 60 * 1000;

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
}
