import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  FlashDealStatus,
  NotificationType,
  ProductStatus,
  StoreStatus,
} from "@prisma/client";
import { MailService } from "../mail/mail.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type { WishlistTargetDto } from "./dto/wishlist.dto";

const STOCK_ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function formatTaka(amount: number): string {
  return `৳${new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(amount)))}`;
}

export interface SafeWishlistItem {
  id: string;
  productId: string;
  slug: string;
  title: string;
  image: string;
  sellerName: string;
  sellerVerified: boolean;
  price: number;
  originalPrice: number;
  isFlashDeal: boolean;
  totalStock: number;
  createdAt: Date;
}

export interface WishlistResponse {
  items: SafeWishlistItem[];
  slugs: string[];
  count: number;
}

@Injectable()
export class WishlistService {
  private readonly logger = new Logger(WishlistService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mailService: MailService,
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

  /**
   * Non-blocking alert fan-out for users who saved a product in their wishlist.
   * Triggers on meaningful price drop (including flash deal approval) or stock
   * returning from 0 to >0. Built-in per-user dedupe prevents duplicate spam.
   */
  notifyWishlistAlertsForProduct(input: {
    productId: string;
    slug: string;
    title: string;
    image: string | null;
    prevMinPrice: number;
    newMinPrice: number;
    prevStock: number;
    newStock: number;
    source: "PRODUCT_UPDATE" | "FLASH_DEAL";
  }): void {
    const isPriceDrop =
      input.prevMinPrice > 0 &&
      input.newMinPrice > 0 &&
      input.newMinPrice < input.prevMinPrice;
    const isBackInStock = input.prevStock <= 0 && input.newStock > 0;

    if (!isPriceDrop && !isBackInStock) return;

    void this.dispatchWishlistAlerts(input, isPriceDrop, isBackInStock).catch(
      (err) => {
        this.logger.warn(
          `Wishlist alert dispatch failed for ${input.productId}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    );
  }

  private async dispatchWishlistAlerts(
    input: {
      productId: string;
      slug: string;
      title: string;
      image: string | null;
      prevMinPrice: number;
      newMinPrice: number;
      prevStock: number;
      newStock: number;
      source: "PRODUCT_UPDATE" | "FLASH_DEAL";
    },
    isPriceDrop: boolean,
    isBackInStock: boolean
  ): Promise<void> {
    const rows = await this.prisma.wishlistItem.findMany({
      where: {
        productId: input.productId,
        user: { isActive: true },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
          },
        },
      },
    });

    if (rows.length === 0) return;

    const now = new Date();
    const productHref = `/products/${input.slug}`;
    const productUrl = `${this.getWebsiteBaseUrl()}${productHref}`;
    const priceText = formatTaka(input.newMinPrice);
    const oldPriceText =
      input.prevMinPrice > input.newMinPrice
        ? formatTaka(input.prevMinPrice)
        : null;

    for (const row of rows) {
      const shouldSendPriceDrop =
        isPriceDrop &&
        (row.lastAlertPrice === null || input.newMinPrice < row.lastAlertPrice);
      const shouldSendBackInStock =
        isBackInStock &&
        (!row.lastStockAlertAt ||
          now.getTime() - row.lastStockAlertAt.getTime() >=
            STOCK_ALERT_COOLDOWN_MS);

      if (!shouldSendPriceDrop && !shouldSendBackInStock) continue;

      const kind: "PRICE_DROP" | "BACK_IN_STOCK" = shouldSendPriceDrop
        ? "PRICE_DROP"
        : "BACK_IN_STOCK";

      this.notifications.notifyUser({
        userId: row.user.id,
        type: NotificationType.SYSTEM,
        title:
          kind === "PRICE_DROP"
            ? input.source === "FLASH_DEAL"
              ? `Flash Deal: ${input.title}`
              : `Price dropped: ${input.title}`
            : `Back in stock: ${input.title}`,
        body:
          kind === "PRICE_DROP" && oldPriceText
            ? `Now ${priceText} (was ${oldPriceText}). Grab it before it sells out!`
            : `Good news! ${input.title} is available again at ${priceText}.`,
        href: productHref,
      });

      this.mailService
        .sendWishlistAlertEmail({
          to: row.user.email,
          firstName: row.user.firstName,
          kind,
          productTitle: input.title,
          productImage: input.image,
          productUrl,
          priceText,
          oldPriceText,
        })
        .catch(() => undefined);

      await this.prisma.wishlistItem.update({
        where: { id: row.id },
        data: {
          ...(shouldSendPriceDrop ? { lastAlertPrice: input.newMinPrice } : {}),
          ...(shouldSendBackInStock ? { lastStockAlertAt: now } : {}),
        },
      });
    }
  }

  async getWishlist(userId: string): Promise<WishlistResponse> {
    const now = new Date();
    const rows = await this.prisma.wishlistItem.findMany({
      where: {
        userId,
        product: {
          status: ProductStatus.ACTIVE,
          category: { isActive: true },
          store: {
            status: StoreStatus.APPROVED,
            isPaused: false,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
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
            store: {
              select: {
                name: true,
                status: true,
              },
            },
            variants: {
              select: { price: true, salePrice: true, stock: true },
            },
            flashDealItems: {
              where: {
                status: FlashDealStatus.APPROVED,
                campaign: {
                  isActive: true,
                  startAt: { lte: now },
                  endAt: { gt: now },
                },
              },
              orderBy: { flashPrice: "asc" },
              take: 1,
              select: { flashPrice: true },
            },
          },
        },
      },
    });

    const items: SafeWishlistItem[] = rows.map((row) => {
      const p = row.product;
      const regularPrices = p.variants.map((v) => v.price).filter((n) => n > 0);
      const effectivePrices = p.variants
        .map((v) =>
          v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((n) => n > 0);

      const originalPrice =
        regularPrices.length > 0 ? Math.min(...regularPrices) : 0;
      const basePrice =
        effectivePrices.length > 0 ? Math.min(...effectivePrices) : originalPrice;

      const flashPrice = p.flashDealItems[0]?.flashPrice ?? null;
      const isFlashDeal = Boolean(
        flashPrice !== null && flashPrice > 0 && flashPrice < basePrice
      );
      const price = isFlashDeal ? (flashPrice as number) : basePrice;
      const totalStock = p.variants.reduce((sum, v) => sum + v.stock, 0);

      return {
        id: row.id,
        productId: p.id,
        slug: p.slug,
        title: p.title,
        image: p.images[0]?.url ?? "",
        sellerName: p.store.name,
        sellerVerified: p.store.status === StoreStatus.APPROVED,
        price,
        originalPrice: originalPrice > 0 ? originalPrice : price,
        isFlashDeal,
        totalStock,
        createdAt: row.createdAt,
      };
    });

    return {
      items,
      slugs: items.map((i) => i.slug),
      count: items.length,
    };
  }

  private async resolveProductId(dto: WishlistTargetDto): Promise<string> {
    if (!dto.productId && !dto.slug) {
      throw new BadRequestException("Product ID or slug is required.");
    }
    const product = await this.prisma.product.findFirst({
      where: {
        ...(dto.productId ? { id: dto.productId } : { slug: dto.slug }),
        status: ProductStatus.ACTIVE,
        category: { isActive: true },
        store: {
          status: StoreStatus.APPROVED,
          isPaused: false,
        },
      },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException("Product not found or unavailable.");
    }
    return product.id;
  }

  async addItem(
    userId: string,
    dto: WishlistTargetDto
  ): Promise<WishlistResponse> {
    const productId = await this.resolveProductId(dto);
    await this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      update: {},
      create: { userId, productId },
    });
    return this.getWishlist(userId);
  }

  async toggleItem(
    userId: string,
    dto: WishlistTargetDto
  ): Promise<WishlistResponse & { saved: boolean }> {
    const productId = await this.resolveProductId(dto);
    const existing = await this.prisma.wishlistItem.findUnique({
      where: { userId_productId: { userId, productId } },
    });

    let saved = false;
    if (existing) {
      await this.prisma.wishlistItem.delete({ where: { id: existing.id } });
      saved = false;
    } else {
      await this.prisma.wishlistItem.create({
        data: { userId, productId },
      });
      saved = true;
    }

    const list = await this.getWishlist(userId);
    return { ...list, saved };
  }

  async removeItem(
    userId: string,
    idOrSlug: string
  ): Promise<WishlistResponse> {
    const existing = await this.prisma.wishlistItem.findFirst({
      where: {
        userId,
        OR: [
          { id: idOrSlug },
          { productId: idOrSlug },
          { product: { slug: idOrSlug } },
        ],
      },
    });
    if (existing) {
      await this.prisma.wishlistItem.delete({ where: { id: existing.id } });
    }
    return this.getWishlist(userId);
  }

  async clearWishlist(userId: string): Promise<WishlistResponse> {
    await this.prisma.wishlistItem.deleteMany({ where: { userId } });
    return { items: [], slugs: [], count: 0 };
  }
}
