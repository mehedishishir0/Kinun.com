import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { FlashDealStatus, ProductStatus, StoreStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { WishlistTargetDto } from "./dto/wishlist.dto";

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
  constructor(private readonly prisma: PrismaService) {}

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
