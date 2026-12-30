import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { FlashDealStatus, ProductStatus, StoreStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type {
  AddCartItemDto,
  SelectAllCartDto,
  UpdateCartItemDto,
} from "./dto/cart.dto";

export interface SafeCartItem {
  id: string;
  productId: string;
  slug: string;
  title: string;
  shortTitle: string;
  image: string;
  sellerId: string;
  sellerName: string;
  sellerInitials: string;
  sellerVerified: boolean;
  variantId: string | null;
  variants: Record<string, string>;
  unitPrice: number;
  originalPrice: number;
  isFlashDeal: boolean;
  quantity: number;
  stockCount: number;
  selected: boolean;
}

export interface CartResponse {
  items: SafeCartItem[];
  totalCount: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function asStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== null && v !== undefined && String(v).trim() !== "") {
      out[k] = String(v);
    }
  }
  return out;
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(userId: string): Promise<CartResponse> {
    const now = new Date();
    const rows = await this.prisma.cartItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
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
            store: {
              select: {
                id: true,
                name: true,
                status: true,
                isPaused: true,
              },
            },
            variants: {
              select: {
                id: true,
                attrs: true,
                price: true,
                salePrice: true,
                stock: true,
              },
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
              select: { flashPrice: true, flashStock: true },
            },
          },
        },
        variant: {
          select: {
            id: true,
            attrs: true,
            price: true,
            salePrice: true,
            stock: true,
          },
        },
      },
    });

    const items: SafeCartItem[] = [];
    for (const row of rows) {
      const product = row.product;
      const activeVariant =
        row.variant ??
        product.variants.find((v) => v.stock > 0) ??
        product.variants[0] ??
        null;

      const regularPrice = activeVariant?.price ?? 0;
      const saleOrRegular =
        activeVariant?.salePrice !== null &&
        activeVariant?.salePrice !== undefined &&
        activeVariant.salePrice > 0
          ? activeVariant.salePrice
          : regularPrice;

      const activeFlash = product.flashDealItems[0] ?? null;
      const isFlashDeal = Boolean(
        activeFlash &&
          activeFlash.flashPrice > 0 &&
          activeFlash.flashPrice < saleOrRegular
      );
      const unitPrice = isFlashDeal
        ? (activeFlash?.flashPrice as number)
        : saleOrRegular;

      const rawStock = activeVariant?.stock ?? 0;
      const stockCount =
        isFlashDeal && activeFlash?.flashStock !== null
          ? Math.min(rawStock, activeFlash.flashStock)
          : rawStock;

      items.push({
        id: row.id,
        productId: product.id,
        slug: product.slug,
        title: product.title,
        shortTitle: product.title,
        image: product.images[0]?.url ?? "",
        sellerId: product.store.id,
        sellerName: product.store.name,
        sellerInitials: getInitials(product.store.name),
        sellerVerified: product.store.status === StoreStatus.APPROVED,
        variantId: activeVariant?.id ?? null,
        variants: asStringRecord(activeVariant?.attrs),
        unitPrice,
        originalPrice: regularPrice > 0 ? regularPrice : unitPrice,
        isFlashDeal,
        quantity: stockCount > 0 ? Math.min(row.quantity, stockCount) : row.quantity,
        stockCount,
        selected: row.selected,
      });
    }

    const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
    return { items, totalCount };
  }

  async addItem(userId: string, dto: AddCartItemDto): Promise<CartResponse> {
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
      include: { variants: true },
    });

    if (!product) {
      throw new NotFoundException("Product is unavailable or does not exist.");
    }

    // Resolve exact variant
    let selectedVariant = dto.variantId
      ? product.variants.find((v) => v.id === dto.variantId) ?? null
      : null;

    if (!selectedVariant && dto.variants && Object.keys(dto.variants).length > 0) {
      const requestedEntries = Object.entries(dto.variants).filter(
        ([, val]) => val !== undefined && String(val).trim() !== ""
      );
      selectedVariant =
        product.variants.find((v) => {
          const attrs = asStringRecord(v.attrs);
          return requestedEntries.every(([k, val]) => attrs[k] === val);
        }) ?? null;
    }

    if (!selectedVariant) {
      selectedVariant =
        product.variants.find((v) => v.stock > 0) ??
        product.variants[0] ??
        null;
    }

    const availableStock = selectedVariant?.stock ?? 0;
    if (availableStock <= 0) {
      throw new BadRequestException("This product is currently out of stock.");
    }

    const addQty = Math.max(1, Math.min(99, dto.quantity ?? 1));
    const resolvedVariantId = selectedVariant?.id ?? null;

    const existing = await this.prisma.cartItem.findFirst({
      where: {
        userId,
        productId: product.id,
        variantId: resolvedVariantId,
      },
    });

    if (existing) {
      const nextQty = Math.min(availableStock, existing.quantity + addQty);
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQty, selected: true },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          userId,
          productId: product.id,
          variantId: resolvedVariantId,
          quantity: Math.min(availableStock, addQty),
          selected: true,
        },
      });
    }

    return this.getCart(userId);
  }

  async updateItem(
    userId: string,
    itemId: string,
    dto: UpdateCartItemDto
  ): Promise<CartResponse> {
    const existing = await this.prisma.cartItem.findFirst({
      where: { id: itemId, userId },
      include: {
        variant: { select: { stock: true } },
        product: {
          select: {
            variants: { select: { stock: true }, take: 1 },
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException("Cart item not found.");
    }

    const data: { quantity?: number; selected?: boolean } = {};
    if (dto.selected !== undefined) {
      data.selected = dto.selected;
    }
    if (dto.quantity !== undefined) {
      const stock =
        existing.variant?.stock ?? existing.product.variants[0]?.stock ?? 1;
      if (stock <= 0) {
        throw new BadRequestException("This item is out of stock.");
      }
      data.quantity = Math.max(1, Math.min(stock, dto.quantity));
    }

    await this.prisma.cartItem.update({
      where: { id: existing.id },
      data,
    });

    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<CartResponse> {
    const existing = await this.prisma.cartItem.findFirst({
      where: { id: itemId, userId },
    });
    if (!existing) {
      throw new NotFoundException("Cart item not found.");
    }
    await this.prisma.cartItem.delete({ where: { id: existing.id } });
    return this.getCart(userId);
  }

  async removeSelected(userId: string): Promise<CartResponse> {
    await this.prisma.cartItem.deleteMany({
      where: { userId, selected: true },
    });
    return this.getCart(userId);
  }

  async selectAll(
    userId: string,
    dto: SelectAllCartDto
  ): Promise<CartResponse> {
    if (dto.storeName?.trim()) {
      await this.prisma.cartItem.updateMany({
        where: {
          userId,
          product: { store: { name: dto.storeName.trim() } },
        },
        data: { selected: dto.selected },
      });
    } else {
      await this.prisma.cartItem.updateMany({
        where: { userId },
        data: { selected: dto.selected },
      });
    }
    return this.getCart(userId);
  }

  async clearCart(userId: string): Promise<CartResponse> {
    await this.prisma.cartItem.deleteMany({ where: { userId } });
    return { items: [], totalCount: 0 };
  }
}
