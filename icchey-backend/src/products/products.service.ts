import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import {
  FlashDealStatus,
  OrderStatus,
  Prisma,
  ProductStatus,
  Role,
  StoreStatus,
  type Product,
  type ProductImage,
  type ProductVariant,
  type Store,
} from "@prisma/client";
import type { Request } from "express";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import {
  getAccessCookieName,
  LEGACY_ACCESS_COOKIE_NAME,
} from "../auth/token.service";
import { sanitizeRichHtml } from "../common/utils/sanitize-html.util";
import {
  generateUniqueStoreSlug,
  slugifyStoreName,
} from "../common/utils/slug.util";
import { PrismaService } from "../prisma/prisma.service";
import { UploadService } from "../upload/upload.service";
import { WishlistService } from "../wishlist/wishlist.service";
import type { CreateProductDto } from "./dto/create-product.dto";
import type { UpdateProductDto } from "./dto/update-product.dto";

type ProductWithRelations = Product & {
  category: { id: string; name: string; slug: string };
  store: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    address: string | null;
    city: string | null;
    phone: string | null;
    email: string | null;
    businessHours: string | null;
    rating: number;
    reviewCount: number;
    status: StoreStatus;
    isPaused: boolean;
    isOfficial: boolean;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      phone: string | null;
      isVerified: boolean;
    };
  };
  images: ProductImage[];
  variants: ProductVariant[];
};

const PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  store: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      address: true,
      city: true,
      phone: true,
      email: true,
      businessHours: true,
      rating: true,
      reviewCount: true,
      status: true,
      isPaused: true,
      isOfficial: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          isVerified: true,
        },
      },
    },
  },
  images: { orderBy: { sortOrder: "asc" as const } },
  variants: true,
};

export interface AdminProductSellerInfo {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  businessHours: string | null;
  rating: number;
  reviewCount: number;
  status: StoreStatus;
  isPaused: boolean;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerVerified: boolean;
}

export interface SafeAdminProduct extends SafeProduct {
  seller: AdminProductSellerInfo;
}

export interface SafePublicProduct extends SafeProduct {
  storeLogoUrl: string | null;
  storeRating: number;
  storeReviewCount: number;
  storeProductCount: number;
  storeVerified: boolean;
  storeIsOfficial: boolean;
  activeFlashPrice: number | null;
}

export interface SafeProduct {
  id: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  title: string;
  slug: string;
  brand: string;
  description: string;
  images: { id: string; url: string; publicId: string | null; sortOrder: number }[];
  specs: Record<string, string>;
  hasVariants: boolean;
  variantOptions: Record<string, string[]>;
  variants: {
    id: string;
    attrs: Record<string, string>;
    price: number;
    salePrice: number | null;
    stock: number;
    sku: string;
  }[];
  status: ProductStatus;
  rating: number;
  reviewCount: number;
  soldCount: number;
  createdAt: Date;
  updatedAt: Date;
}

interface CachedCatalogItem {
  id: string;
  slug: string;
  title: string;
  titleLower: string;
  brandLower: string;
  storeId: string;
  seller: string;
  isOfficial: boolean;
  categoryId: string;
  categoryParentId: string | null;
  categoryName: string;
  categorySlug: string;
  images: string[];
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  soldCount: number;
  totalStock: number;
  createdAtMs: number;
  trendScore: number;
}

const CATALOG_CACHE_TTL_MS = 60_000;
const FOR_YOU_CACHE_TTL_MS = 120_000;
const FOR_YOU_CACHE_MAX_KEYS = 2_000;

function computeTimeDecay(date: Date, nowMs: number): number {
  const ageDays = (nowMs - date.getTime()) / (24 * 60 * 60 * 1000);
  if (ageDays <= 1) return 1;
  if (ageDays <= 7) return 0.65;
  if (ageDays <= 30) return 0.35;
  return 0.15;
}

@Injectable()
export class ProductsService {
  private catalogCache: {
    expiresAt: number;
    items: CachedCatalogItem[];
  } | null = null;
  private readonly forYouCache = new Map<
    string,
    { expiresAt: number; items: CachedCatalogItem[]; personalized: boolean }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
    private readonly wishlistService: WishlistService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService
  ) {}

  async resolveOptionalCustomerId(request: Request): Promise<string | null> {
    const authHeader = request.headers.authorization;
    const token =
      (authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null) ||
      (request.cookies?.[getAccessCookieName("customer")] as string | undefined) ||
      (request.cookies?.[LEGACY_ACCESS_COOKIE_NAME] as string | undefined) ||
      null;

    if (!token) return null;
    try {
      const secret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
      });
      return payload.role === Role.CUSTOMER ? payload.sub : null;
    } catch {
      return null;
    }
  }

  private async getCachedCatalogPool(): Promise<CachedCatalogItem[]> {
    const nowMs = Date.now();
    if (this.catalogCache && this.catalogCache.expiresAt > nowMs) {
      return this.catalogCache.items;
    }

    const rows = await this.prisma.product.findMany({
      where: {
        status: ProductStatus.ACTIVE,
        category: { isActive: true },
        store: {
          status: StoreStatus.APPROVED,
          isPaused: false,
        },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        brand: true,
        storeId: true,
        categoryId: true,
        rating: true,
        reviewCount: true,
        soldCount: true,
        createdAt: true,
        category: { select: { name: true, slug: true, parentId: true } },
        store: { select: { name: true, isOfficial: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          take: 2,
          select: { url: true },
        },
        variants: { select: { price: true, salePrice: true, stock: true } },
      },
      orderBy: [{ soldCount: "desc" }, { rating: "desc" }, { createdAt: "desc" }],
      take: 180,
    });

    const items: CachedCatalogItem[] = rows.map((row) => {
      const regularPrices = row.variants.map((v) => v.price).filter((n) => n > 0);
      const effectivePrices = row.variants
        .map((v) =>
          v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((n) => n > 0);
      const originalPrice =
        regularPrices.length > 0 ? Math.min(...regularPrices) : 0;
      const price =
        effectivePrices.length > 0
          ? Math.min(...effectivePrices)
          : originalPrice;
      const totalStock = row.variants.reduce((sum, v) => sum + v.stock, 0);
      const ageDays = Math.max(
        0,
        (nowMs - row.createdAt.getTime()) / (24 * 60 * 60 * 1000)
      );
      const recencyBonus = Math.max(0, 12 - ageDays * 0.4);
      const trendScore =
        Math.min(40, row.soldCount * 1.6) +
        row.rating * 3 +
        Math.min(10, row.reviewCount * 0.8) +
        recencyBonus +
        (row.store.isOfficial ? 4 : 0);

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        titleLower: row.title.toLowerCase(),
        brandLower: row.brand?.trim().toLowerCase() || "",
        storeId: row.storeId,
        seller: row.store.name,
        isOfficial: row.store.isOfficial,
        categoryId: row.categoryId,
        categoryParentId: row.category.parentId,
        categoryName: row.category.name,
        categorySlug: row.category.slug,
        images: row.images.map((i) => i.url),
        price,
        originalPrice: originalPrice > 0 ? originalPrice : price,
        rating: row.rating,
        reviewCount: row.reviewCount,
        soldCount: row.soldCount,
        totalStock,
        createdAtMs: row.createdAt.getTime(),
        trendScore,
      };
    });

    this.catalogCache = {
      expiresAt: nowMs + CATALOG_CACHE_TTL_MS,
      items,
    };
    return items;
  }

  /**
   * Blazing-fast Facebook/Daraz style personalized feed ("For You").
   * Uses a 60s cached catalog pool + 120s per-user ranked cache so infinite
   * scroll pages respond in <2ms without hammering PostgreSQL.
   * Blends 70% personalized + 20% trending discovery + 10% new arrivals.
   */
  async getForYouFeed(params: {
    userId: string | null;
    guestCategories: string[];
    guestKeywords: string[];
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Math.floor(Number(params.page) || 1));
    const limit = Math.min(24, Math.max(1, Math.floor(Number(params.limit) || 8)));
    const skip = (page - 1) * limit;

    const cacheKey = params.userId
      ? `u:${params.userId}`
      : `g:${params.guestCategories.slice().sort().join(",")}|${params.guestKeywords.slice().sort().join(",")}`;
    const nowMs = Date.now();

    let rankedEntry = this.forYouCache.get(cacheKey);
    if (!rankedEntry || rankedEntry.expiresAt <= nowMs) {
      if (this.forYouCache.size >= FOR_YOU_CACHE_MAX_KEYS) {
        for (const [k, v] of this.forYouCache.entries()) {
          if (v.expiresAt <= nowMs) this.forYouCache.delete(k);
        }
        if (this.forYouCache.size >= FOR_YOU_CACHE_MAX_KEYS) {
          this.forYouCache.clear();
        }
      }

      const pool = await this.getCachedCatalogPool();
      const catScores = new Map<string, number>();
      const parentCatScores = new Map<string, number>();
      const brandScores = new Map<string, number>();
      const storeScores = new Map<string, number>();
      const keywordScores = new Map<string, number>();
      const recentlyBoughtIds = new Set<string>();
      const priceSamples: number[] = [];

      const addScore = (map: Map<string, number>, key: string, weight: number) => {
        if (!key || weight <= 0) return;
        map.set(key, (map.get(key) ?? 0) + weight);
      };

      const addKeywords = (text: string, weight: number) => {
        const toks = this.tokenizeSearchQuery(text.toLowerCase());
        for (const t of toks) {
          if (t.length >= 3) addScore(keywordScores, t, weight);
        }
      };

      if (params.userId) {
        const [views, wishlist, cart, orderItems] = await Promise.all([
          this.prisma.productView.findMany({
            where: { userId: params.userId },
            orderBy: { lastViewedAt: "desc" },
            take: 30,
            select: {
              viewCount: true,
              lastViewedAt: true,
              product: {
                select: {
                  title: true,
                  brand: true,
                  storeId: true,
                  categoryId: true,
                  category: { select: { slug: true, parentId: true } },
                  variants: { select: { price: true, salePrice: true }, take: 1 },
                },
              },
            },
          }),
          this.prisma.wishlistItem.findMany({
            where: { userId: params.userId },
            orderBy: { createdAt: "desc" },
            take: 30,
            select: {
              createdAt: true,
              product: {
                select: {
                  title: true,
                  brand: true,
                  storeId: true,
                  categoryId: true,
                  category: { select: { slug: true, parentId: true } },
                  variants: { select: { price: true, salePrice: true }, take: 1 },
                },
              },
            },
          }),
          this.prisma.cartItem.findMany({
            where: { userId: params.userId },
            select: {
              product: {
                select: {
                  title: true,
                  brand: true,
                  storeId: true,
                  categoryId: true,
                  category: { select: { slug: true, parentId: true } },
                  variants: { select: { price: true, salePrice: true }, take: 1 },
                },
              },
            },
          }),
          this.prisma.orderItem.findMany({
            where: {
              order: {
                userId: params.userId,
                status: { not: OrderStatus.CANCELLED },
              },
            },
            orderBy: { order: { createdAt: "desc" } },
            take: 20,
            select: {
              productId: true,
              title: true,
              unitPrice: true,
              order: { select: { createdAt: true } },
            },
          }),
        ]);

        const applyProductSignal = (
          p: {
            title: string;
            brand: string | null;
            storeId: string;
            categoryId: string;
            category: { slug: string; parentId: string | null };
            variants: Array<{ price: number; salePrice: number | null }>;
          },
          baseWeight: number
        ) => {
          addScore(catScores, p.category.slug, baseWeight);
          if (p.category.parentId) {
            addScore(parentCatScores, p.category.parentId, baseWeight * 0.45);
          }
          if (p.brand) addScore(brandScores, p.brand.trim().toLowerCase(), baseWeight * 0.8);
          addScore(storeScores, p.storeId, baseWeight * 0.35);
          addKeywords(p.title, baseWeight * 0.35);
          const v = p.variants[0];
          if (v) {
            const pr = v.salePrice && v.salePrice > 0 ? v.salePrice : v.price;
            if (pr > 0) priceSamples.push(pr);
          }
        };

        for (const v of views) {
          const decay = computeTimeDecay(v.lastViewedAt, nowMs);
          applyProductSignal(v.product, Math.min(6, 2 * Math.max(1, v.viewCount)) * decay);
        }
        for (const w of wishlist) {
          const decay = computeTimeDecay(w.createdAt, nowMs);
          applyProductSignal(w.product, 6 * decay);
        }
        for (const c of cart) {
          applyProductSignal(c.product, 8);
        }
        for (const oi of orderItems) {
          const decay = computeTimeDecay(oi.order.createdAt, nowMs);
          recentlyBoughtIds.add(oi.productId);
          addKeywords(oi.title, 4 * decay);
          if (oi.unitPrice > 0) priceSamples.push(oi.unitPrice);
        }
      }

      // Guest localStorage signals (also helpful as extra boost for newly logged-in users)
      params.guestCategories.forEach((slug, idx) => {
        const recency = Math.max(0.4, 1 - idx * 0.1);
        addScore(catScores, slug, 5 * recency);
      });
      params.guestKeywords.forEach((kw, idx) => {
        const recency = Math.max(0.4, 1 - idx * 0.12);
        addKeywords(kw, 4 * recency);
      });

      const hasSignals =
        catScores.size > 0 ||
        brandScores.size > 0 ||
        keywordScores.size > 0;

      const avgPrice =
        priceSamples.length > 0
          ? priceSamples.reduce((a, b) => a + b, 0) / priceSamples.length
          : 0;

      let finalItems: CachedCatalogItem[];
      if (!hasSignals) {
        // Cold start: fast blend of trending + new arrivals
        finalItems = [...pool].sort((a, b) => b.trendScore - a.trendScore);
      } else {
        const affinityScored = pool
          .map((item) => {
            let affinity = 0;
            affinity += catScores.get(item.categorySlug) ?? 0;
            if (item.categoryParentId) {
              affinity += parentCatScores.get(item.categoryParentId) ?? 0;
            }
            if (item.brandLower) {
              affinity += brandScores.get(item.brandLower) ?? 0;
            }
            affinity += storeScores.get(item.storeId) ?? 0;

            for (const [kw, kwScore] of keywordScores.entries()) {
              if (item.titleLower.includes(kw)) {
                affinity += kwScore;
              }
            }

            if (affinity > 0 && avgPrice > 0 && item.price > 0) {
              const diffRatio = Math.abs(item.price - avgPrice) / avgPrice;
              if (diffRatio <= 0.45) affinity += 6;
            }

            // Gently push exact already-purchased items down so user discovers similar products
            const boughtPenalty = recentlyBoughtIds.has(item.id) ? 18 : 0;
            const total = affinity * 2.5 + item.trendScore * 0.35 - boughtPenalty;

            return { item, affinity, total };
          })
          .sort((a, b) => b.total - a.total);

        const personalizedPool = affinityScored
          .filter((entry) => entry.affinity > 0)
          .map((entry) => entry.item);
        const trendingPool = [...pool].sort((a, b) => b.trendScore - a.trendScore);
        const freshPool = [...pool].sort((a, b) => b.createdAtMs - a.createdAtMs);

        // 70 / 20 / 10 interleaving (per 10 items: 7 personalized, 2 trending, 1 new)
        const pattern: Array<"p" | "t" | "n"> = [
          "p",
          "p",
          "p",
          "t",
          "p",
          "p",
          "n",
          "p",
          "t",
          "p",
        ];
        const usedIds = new Set<string>();
        finalItems = [];
        let pIdx = 0;
        let tIdx = 0;
        let nIdx = 0;

        const pickNext = (arr: CachedCatalogItem[], startRef: "p" | "t" | "n") => {
          let i = startRef === "p" ? pIdx : startRef === "t" ? tIdx : nIdx;
          while (i < arr.length && usedIds.has(arr[i].id)) i += 1;
          const chosen = i < arr.length ? arr[i] : null;
          i += 1;
          if (startRef === "p") pIdx = i;
          else if (startRef === "t") tIdx = i;
          else nIdx = i;
          return chosen;
        };

        for (let slot = 0; slot < pool.length; slot += 1) {
          const kind = pattern[slot % pattern.length];
          let picked =
            kind === "p"
              ? pickNext(personalizedPool, "p")
              : kind === "t"
                ? pickNext(trendingPool, "t")
                : pickNext(freshPool, "n");
          if (!picked) {
            picked =
              pickNext(trendingPool, "t") || pickNext(freshPool, "n");
          }
          if (!picked) break;
          usedIds.add(picked.id);
          finalItems.push(picked);
        }
      }

      rankedEntry = {
        expiresAt: nowMs + FOR_YOU_CACHE_TTL_MS,
        items: finalItems,
        personalized: hasSignals,
      };
      this.forYouCache.set(cacheKey, rankedEntry);
    }

    const sliced = rankedEntry.items.slice(skip, skip + limit).map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      seller: item.seller,
      isOfficial: item.isOfficial,
      categoryName: item.categoryName,
      categorySlug: item.categorySlug,
      images: item.images,
      price: item.price,
      originalPrice: item.originalPrice,
      rating: item.rating,
      reviewCount: item.reviewCount,
      soldCount: item.soldCount,
      totalStock: item.totalStock,
    }));

    const hasMore = skip + limit < rankedEntry.items.length;
    return {
      items: sliced,
      page,
      limit,
      nextPage: hasMore ? page + 1 : null,
      hasMore,
      total: rankedEntry.items.length,
      personalized: rankedEntry.personalized,
    };
  }

  async listSellerProducts(userId: string): Promise<SafeProduct[]> {
    const store = await this.ensureSellerStore(userId);
    const rows = await this.prisma.product.findMany({
      where: { storeId: store.id },
      include: PRODUCT_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.toSafeProduct(row));
  }

  async getSellerProduct(userId: string, productId: string): Promise<SafeProduct> {
    const store = await this.ensureSellerStore(userId);
    const row = await this.prisma.product.findFirst({
      where: { id: productId, storeId: store.id },
      include: PRODUCT_INCLUDE,
    });
    if (!row) {
      throw new NotFoundException("Product not found.");
    }
    return this.toSafeProduct(row);
  }

  async createProduct(
    userId: string,
    dto: CreateProductDto
  ): Promise<SafeProduct> {
    const store = await this.ensureSellerStore(userId);
    this.assertSellerApproved(store);
    const targetStatus =
      dto.status === "ACTIVE" ? ProductStatus.ACTIVE : ProductStatus.DRAFT;

    const category = await this.prisma.category.findFirst({
      where: { id: dto.categoryId, isActive: true },
    });
    if (!category) {
      throw new BadRequestException("Selected category does not exist or is inactive.");
    }

    const title = dto.title.trim();
    if (!title) {
      throw new BadRequestException("Product title is required.");
    }

    const sanitizedVariants = dto.variants.map((variant, idx) => {
      const price = Number(variant.price);
      if (!Number.isFinite(price) || price <= 0) {
        throw new BadRequestException(
          `Variant #${idx + 1} must have a valid price greater than 0.`
        );
      }

      const salePrice =
        variant.salePrice !== undefined &&
        variant.salePrice !== null &&
        Number(variant.salePrice) > 0
          ? Number(variant.salePrice)
          : null;

      if (salePrice !== null && salePrice >= price) {
        throw new BadRequestException(
          `Variant #${idx + 1} sale price must be lower than regular price.`
        );
      }

      const stock = Number.isInteger(variant.stock) && variant.stock >= 0
        ? variant.stock
        : 0;

      const cleanAttrs: Record<string, string> = {};
      if (variant.attrs && typeof variant.attrs === "object") {
        for (const [k, v] of Object.entries(variant.attrs)) {
          if (typeof v === "string" && v.trim()) {
            cleanAttrs[k.trim()] = v.trim();
          }
        }
      }

      return {
        attrs: cleanAttrs as Prisma.InputJsonValue,
        price,
        salePrice,
        stock,
        sku: variant.sku.trim().slice(0, 80) || `SKU-${Date.now()}-${idx}`,
      };
    });

    const cleanSpecs: Record<string, string> = {};
    if (dto.specs && typeof dto.specs === "object") {
      for (const [k, v] of Object.entries(dto.specs)) {
        if (typeof v === "string" && v.trim()) {
          cleanSpecs[k.trim()] = v.trim();
        } else if (typeof v === "number" && Number.isFinite(v)) {
          cleanSpecs[k.trim()] = String(v);
        }
      }
    }

    const cleanVariantOptions: Record<string, string[]> = {};
    if (dto.hasVariants && dto.variantOptions && typeof dto.variantOptions === "object") {
      for (const [k, vals] of Object.entries(dto.variantOptions)) {
        if (Array.isArray(vals)) {
          const cleaned = Array.from(
            new Set(vals.map((v) => String(v).trim()).filter(Boolean))
          );
          if (cleaned.length > 0) {
            cleanVariantOptions[k.trim()] = cleaned;
          }
        }
      }
    }

    const cleanImages = (dto.images ?? [])
      .map((img, idx) => ({
        url: img.url.trim(),
        publicId: img.publicId?.trim() || null,
        sortOrder: idx,
      }))
      .filter((img) => img.url.length > 0)
      .slice(0, 6);

    const slug = await this.generateUniqueProductSlug(title);

    const created = await this.prisma.product.create({
      data: {
        storeId: store.id,
        categoryId: category.id,
        title,
        slug,
        brand: dto.brand?.trim() || null,
        description: sanitizeRichHtml(dto.description),
        specs: cleanSpecs as Prisma.InputJsonValue,
        hasVariants: Boolean(dto.hasVariants),
        variantOptions: cleanVariantOptions as Prisma.InputJsonValue,
        status: targetStatus,
        images: {
          create: cleanImages,
        },
        variants: {
          create: sanitizedVariants,
        },
      },
      include: PRODUCT_INCLUDE,
    });

    return this.toSafeProduct(created);
  }

  async updateSellerProduct(
    userId: string,
    productId: string,
    dto: UpdateProductDto
  ): Promise<SafeProduct> {
    const store = await this.ensureSellerStore(userId);
    this.assertSellerApproved(store);
    const existing = await this.prisma.product.findFirst({
      where: { id: productId, storeId: store.id },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: true,
      },
    });
    if (!existing) {
      throw new NotFoundException("Product not found.");
    }

    const updated = await this.applyProductUpdate(existing, dto);
    return this.toSafeProduct(updated);
  }

  async updateAdminProduct(
    productId: string,
    dto: UpdateProductDto
  ): Promise<SafeAdminProduct> {
    const existing = await this.prisma.product.findUnique({
      where: { id: productId },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: true,
      },
    });
    if (!existing) {
      throw new NotFoundException("Product not found.");
    }

    const updated = await this.applyProductUpdate(existing, dto);
    return this.toSafeAdminProduct(updated);
  }

  private async applyProductUpdate(
    existing: {
      id: string;
      hasVariants: boolean;
      images: { id: string; url: string; publicId: string | null }[];
      variants: { id: string; price: number; salePrice: number | null; stock: number }[];
    },
    dto: UpdateProductDto
  ) {
    const data: Prisma.ProductUpdateInput = {};

    if (dto.title !== undefined) {
      const trimmed = dto.title.trim();
      if (trimmed.length < 2) {
        throw new BadRequestException(
          "Product title must be at least 2 characters."
        );
      }
      data.title = trimmed;
    }

    if (dto.brand !== undefined) {
      data.brand = dto.brand.trim() || null;
    }

    if (dto.description !== undefined) {
      data.description = sanitizeRichHtml(dto.description);
    }

    if (dto.status !== undefined) {
      data.status =
        dto.status === "ACTIVE" ? ProductStatus.ACTIVE : ProductStatus.DRAFT;
    }

    if (dto.categoryId !== undefined) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, isActive: true },
        select: { id: true },
      });
      if (!category) {
        throw new BadRequestException("Selected category does not exist.");
      }
      data.category = { connect: { id: category.id } };
    }

    if (dto.specs !== undefined && typeof dto.specs === "object") {
      const cleanSpecs: Record<string, string> = {};
      for (const [k, v] of Object.entries(dto.specs)) {
        if (typeof v === "string" && v.trim()) {
          cleanSpecs[k.trim()] = v.trim();
        } else if (typeof v === "number" && Number.isFinite(v)) {
          cleanSpecs[k.trim()] = String(v);
        }
      }
      data.specs = cleanSpecs as Prisma.InputJsonValue;
    }

    const nextHasVariants =
      dto.hasVariants !== undefined ? Boolean(dto.hasVariants) : existing.hasVariants;
    if (dto.hasVariants !== undefined) {
      data.hasVariants = nextHasVariants;
    }

    if (dto.variantOptions !== undefined && typeof dto.variantOptions === "object") {
      const cleanVariantOptions: Record<string, string[]> = {};
      if (nextHasVariants) {
        for (const [k, vals] of Object.entries(dto.variantOptions)) {
          if (Array.isArray(vals)) {
            const cleaned = Array.from(
              new Set(vals.map((v) => String(v).trim()).filter(Boolean))
            );
            if (cleaned.length > 0) {
              cleanVariantOptions[k.trim()] = cleaned;
            }
          }
        }
      }
      data.variantOptions = cleanVariantOptions as Prisma.InputJsonValue;
    } else if (dto.hasVariants === false) {
      data.variantOptions = {} as Prisma.InputJsonValue;
    }

    const cleanImages =
      dto.images !== undefined
        ? dto.images
            .map((img, idx) => ({
              url: img.url.trim(),
              publicId: img.publicId?.trim() || null,
              sortOrder: idx,
            }))
            .filter((img) => img.url.length > 0)
            .slice(0, 6)
        : undefined;

    const existingVariantIds = new Set(existing.variants.map((v) => v.id));
    const sanitizedVariants =
      dto.variants !== undefined
        ? dto.variants.map((variant, idx) => {
            const price = Number(variant.price);
            if (!Number.isFinite(price) || price <= 0) {
              throw new BadRequestException(
                `Variant #${idx + 1} must have a valid price greater than 0.`
              );
            }

            const rawSale = variant.salePrice;
            const salePrice =
              rawSale !== undefined && rawSale !== null && Number(rawSale) > 0
                ? Number(rawSale)
                : null;
            if (salePrice !== null && salePrice >= price) {
              throw new BadRequestException(
                `Variant #${idx + 1} sale price must be lower than regular price.`
              );
            }

            const stock =
              Number.isInteger(variant.stock) && variant.stock >= 0
                ? variant.stock
                : 0;

            const cleanAttrs: Record<string, string> = {};
            if (variant.attrs && typeof variant.attrs === "object") {
              for (const [k, v] of Object.entries(variant.attrs)) {
                if (typeof v === "string" && v.trim()) {
                  cleanAttrs[k.trim()] = v.trim();
                }
              }
            }

            const incomingId =
              typeof variant.id === "string" && existingVariantIds.has(variant.id)
                ? variant.id
                : undefined;

            return {
              id: incomingId,
              attrs: cleanAttrs as Prisma.InputJsonValue,
              price,
              salePrice,
              stock,
              sku: variant.sku.trim().slice(0, 80) || `SKU-${Date.now()}-${idx}`,
            };
          })
        : undefined;

    const removedPublicIds: string[] = [];
    if (cleanImages !== undefined) {
      const keptPublicIds = new Set(
        cleanImages.map((img) => img.publicId).filter((id): id is string => Boolean(id))
      );
      for (const oldImg of existing.images) {
        if (oldImg.publicId && !keptPublicIds.has(oldImg.publicId)) {
          removedPublicIds.push(oldImg.publicId);
        }
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: existing.id },
        data,
      });

      if (cleanImages !== undefined) {
        await tx.productImage.deleteMany({ where: { productId: existing.id } });
        if (cleanImages.length > 0) {
          await tx.productImage.createMany({
            data: cleanImages.map((img) => ({
              productId: existing.id,
              url: img.url,
              publicId: img.publicId,
              sortOrder: img.sortOrder,
            })),
          });
        }
      }

      if (sanitizedVariants !== undefined) {
        const keptIds = sanitizedVariants
          .map((v) => v.id)
          .filter((id): id is string => Boolean(id));

        await tx.productVariant.deleteMany({
          where: {
            productId: existing.id,
            ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
          },
        });

        for (const variant of sanitizedVariants) {
          if (variant.id) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: {
                attrs: variant.attrs,
                price: variant.price,
                salePrice: variant.salePrice,
                stock: variant.stock,
                sku: variant.sku,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: existing.id,
                attrs: variant.attrs,
                price: variant.price,
                salePrice: variant.salePrice,
                stock: variant.stock,
                sku: variant.sku,
              },
            });
          }
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id: existing.id },
        include: PRODUCT_INCLUDE,
      });
    });

    if (removedPublicIds.length > 0) {
      await Promise.all(
        removedPublicIds.map((publicId) =>
          this.uploadService.deleteImage(publicId)
        )
      );
    }

    if (updated.status === ProductStatus.ACTIVE) {
      const computeStats = (
        vars: Array<{ price: number; salePrice: number | null; stock: number }>
      ) => {
        const prices = vars
          .map((v) =>
            v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
          )
          .filter((n) => n > 0);
        const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
        const totalStock = vars.reduce((sum, v) => sum + v.stock, 0);
        return { minPrice, totalStock };
      };
      const prev = computeStats(existing.variants);
      const next = computeStats(updated.variants);
      this.wishlistService.notifyWishlistAlertsForProduct({
        productId: updated.id,
        slug: updated.slug,
        title: updated.title,
        image: updated.images[0]?.url ?? null,
        prevMinPrice: prev.minPrice,
        newMinPrice: next.minPrice,
        prevStock: prev.totalStock,
        newStock: next.totalStock,
        source: "PRODUCT_UPDATE",
      });
    }

    return updated;
  }

  async duplicateSellerProduct(
    userId: string,
    productId: string
  ): Promise<SafeProduct> {
    const store = await this.ensureSellerStore(userId);
    this.assertSellerApproved(store);
    const source = await this.prisma.product.findFirst({
      where: { id: productId, storeId: store.id },
      include: { images: { orderBy: { sortOrder: "asc" } }, variants: true },
    });
    if (!source) {
      throw new NotFoundException("Product not found.");
    }

    const copyTitle = `${source.title} (Copy)`.slice(0, 160);
    const slug = await this.generateUniqueProductSlug(copyTitle);

    const created = await this.prisma.product.create({
      data: {
        storeId: store.id,
        categoryId: source.categoryId,
        title: copyTitle,
        slug,
        brand: source.brand,
        description: source.description,
        specs: (source.specs ?? {}) as Prisma.InputJsonValue,
        hasVariants: source.hasVariants,
        variantOptions: (source.variantOptions ?? {}) as Prisma.InputJsonValue,
        status: ProductStatus.DRAFT,
        images: {
          create: source.images.map((img, idx) => ({
            url: img.url,
            publicId: null, // Do not share publicId so deleting the copy keeps original image
            sortOrder: idx,
          })),
        },
        variants: {
          create: source.variants.map((v) => ({
            attrs: (v.attrs ?? {}) as Prisma.InputJsonValue,
            price: v.price,
            salePrice: v.salePrice,
            stock: v.stock,
            sku: `${v.sku}-COPY`.slice(0, 80),
          })),
        },
      },
      include: PRODUCT_INCLUDE,
    });

    return this.toSafeProduct(created);
  }

  async deleteSellerProduct(
    userId: string,
    productId: string
  ): Promise<{ message: string }> {
    const store = await this.ensureSellerStore(userId);
    this.assertSellerApproved(store);
    const existing = await this.prisma.product.findFirst({
      where: { id: productId, storeId: store.id },
      include: { images: { select: { publicId: true } } },
    });
    if (!existing) {
      throw new NotFoundException("Product not found.");
    }

    const publicIds = existing.images
      .map((img) => img.publicId)
      .filter((id): id is string => Boolean(id));

    await this.prisma.product.delete({ where: { id: existing.id } });

    await Promise.all(
      publicIds.map((publicId) => this.uploadService.deleteImage(publicId))
    );

    return { message: "Product deleted successfully." };
  }

  async listAdminProducts(params: {
    q?: string;
    category?: string;
    status?: string;
  }): Promise<SafeAdminProduct[]> {
    const where: Prisma.ProductWhereInput = {};

    if (params.status === "ACTIVE") {
      where.status = ProductStatus.ACTIVE;
    } else if (params.status === "DRAFT") {
      where.status = ProductStatus.DRAFT;
    }

    if (params.category?.trim()) {
      const catKey = params.category.trim();
      const cat = await this.prisma.category.findFirst({
        where: { OR: [{ id: catKey }, { slug: catKey }] },
        include: { children: { select: { id: true } } },
      });
      if (cat) {
        where.categoryId = {
          in: [cat.id, ...cat.children.map((c) => c.id)],
        };
      } else {
        return [];
      }
    }

    if (params.q?.trim()) {
      const needle = params.q.trim();
      where.OR = [
        { title: { contains: needle, mode: "insensitive" } },
        { brand: { contains: needle, mode: "insensitive" } },
        { store: { name: { contains: needle, mode: "insensitive" } } },
        { variants: { some: { sku: { contains: needle, mode: "insensitive" } } } },
      ];
    }

    const rows = await this.prisma.product.findMany({
      where,
      include: PRODUCT_INCLUDE,
      orderBy: { createdAt: "desc" },
    });

    return rows.map((row) => this.toSafeAdminProduct(row));
  }

  async getAdminProduct(productId: string): Promise<SafeAdminProduct> {
    const row = await this.prisma.product.findUnique({
      where: { id: productId },
      include: PRODUCT_INCLUDE,
    });
    if (!row) {
      throw new NotFoundException("Product not found.");
    }
    return this.toSafeAdminProduct(row);
  }

  async listPublicProducts(params: {
    q?: string;
    category?: string;
    page?: number;
    limit?: number;
    sort?: string;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(params.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      store: {
        status: StoreStatus.APPROVED,
        isPaused: false,
      },
      category: { isActive: true },
    };

    if (params.q?.trim()) {
      const needle = params.q.trim();
      where.OR = [
        { title: { contains: needle, mode: "insensitive" } },
        { brand: { contains: needle, mode: "insensitive" } },
        { description: { contains: needle, mode: "insensitive" } },
      ];
    }

    if (params.category?.trim()) {
      const catKey = params.category.trim();
      const cat = await this.prisma.category.findFirst({
        where: { OR: [{ slug: catKey }, { id: catKey }] },
        include: { children: { select: { id: true } } },
      });
      if (cat) {
        where.categoryId = {
          in: [cat.id, ...cat.children.map((c) => c.id)],
        };
      } else {
        return { products: [], total: 0, page, limit };
      }
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      products: rows.map((r) => this.toSafeProduct(r)),
      total,
      page,
      limit,
    };
  }

  async getSearchSuggestions(rawQuery: string, limitInput = 6) {
    const q = rawQuery.trim();
    const limit = Math.min(12, Math.max(1, Math.floor(Number(limitInput) || 6)));

    if (!q) {
      const topCategories = await this.prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: 6,
        select: { id: true, name: true, slug: true, imageUrl: true },
      });
      return {
        query: "",
        categories: topCategories,
        suggestions: topCategories.map((c) => c.name),
        products: [],
      };
    }

    const qLower = q.toLowerCase();
    const tokens = this.tokenizeSearchQuery(qLower);

    const categoryOr: Prisma.CategoryWhereInput[] = [
      { name: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      ...tokens.flatMap((token) => [
        { name: { contains: token, mode: "insensitive" as const } },
        { slug: { contains: token, mode: "insensitive" as const } },
      ]),
    ];

    const productOr: Prisma.ProductWhereInput[] = this.buildSmartSearchOr(
      q,
      tokens
    );

    const [categories, candidateProducts] = await Promise.all([
      this.prisma.category.findMany({
        where: {
          isActive: true,
          OR: categoryOr,
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: 5,
        select: { id: true, name: true, slug: true, imageUrl: true },
      }),
      this.prisma.product.findMany({
        where: {
          status: ProductStatus.ACTIVE,
          store: { status: StoreStatus.APPROVED, isPaused: false },
          category: { isActive: true },
          OR: productOr,
        },
        take: 40,
        select: {
          id: true,
          slug: true,
          title: true,
          brand: true,
          description: true,
          soldCount: true,
          rating: true,
          createdAt: true,
          store: { select: { name: true, isOfficial: true } },
          category: { select: { name: true, slug: true } },
          images: {
            orderBy: { sortOrder: "asc" },
            take: 1,
            select: { url: true },
          },
          variants: {
            select: { price: true, salePrice: true, stock: true },
          },
        },
      }),
    ]);

    const ranked = candidateProducts
      .map((row) => ({
        row,
        score: this.computeSearchScore(
          {
            title: row.title,
            brand: row.brand,
            description: row.description,
            categoryName: row.category.name,
            categorySlug: row.category.slug,
            storeName: row.store.name,
          },
          qLower,
          tokens
        ),
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.row.soldCount - a.row.soldCount ||
          b.row.rating - a.row.rating ||
          b.row.createdAt.getTime() - a.row.createdAt.getTime()
      )
      .slice(0, limit);

    const suggestionSet = new Set<string>();
    for (const cat of categories) {
      suggestionSet.add(cat.name);
    }
    for (const { row } of ranked) {
      if (row.brand?.trim() && row.brand.toLowerCase().includes(qLower)) {
        suggestionSet.add(row.brand.trim());
      }
      suggestionSet.add(row.title);
      if (suggestionSet.size >= 6) break;
    }

    const products = ranked.map(({ row }) => {
      const regularPrices = row.variants
        .map((v) => v.price)
        .filter((p) => p > 0);
      const effectivePrices = row.variants
        .map((v) =>
          v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((p) => p > 0);
      const price =
        effectivePrices.length > 0 ? Math.min(...effectivePrices) : 0;
      const originalPrice =
        regularPrices.length > 0 ? Math.min(...regularPrices) : price;
      const discountPercent =
        originalPrice > price && price > 0
          ? Math.round(((originalPrice - price) / originalPrice) * 100)
          : 0;

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        seller: row.store.name,
        isOfficial: row.store.isOfficial,
        categoryName: row.category.name,
        categorySlug: row.category.slug,
        image: row.images[0]?.url ?? null,
        price,
        originalPrice,
        discountPercent,
      };
    });

    return {
      query: q,
      categories,
      suggestions: Array.from(suggestionSet).slice(0, 6),
      products,
    };
  }

  private tokenizeSearchQuery(qLower: string): string[] {
    const raw = qLower
      .split(/[\s,\-_/]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    return Array.from(new Set(raw)).slice(0, 6);
  }

  private buildSmartSearchOr(
    phrase: string,
    tokens: string[]
  ): Prisma.ProductWhereInput[] {
    const clauses: Prisma.ProductWhereInput[] = [
      { title: { contains: phrase, mode: "insensitive" } },
      { brand: { contains: phrase, mode: "insensitive" } },
      { description: { contains: phrase, mode: "insensitive" } },
      { store: { name: { contains: phrase, mode: "insensitive" } } },
      { category: { name: { contains: phrase, mode: "insensitive" } } },
      { category: { slug: { contains: phrase, mode: "insensitive" } } },
    ];

    for (const token of tokens) {
      clauses.push(
        { title: { contains: token, mode: "insensitive" } },
        { brand: { contains: token, mode: "insensitive" } },
        { category: { name: { contains: token, mode: "insensitive" } } },
        { category: { slug: { contains: token, mode: "insensitive" } } },
        { store: { name: { contains: token, mode: "insensitive" } } },
        { description: { contains: token, mode: "insensitive" } }
      );
    }

    return clauses;
  }

  private computeSearchScore(
    doc: {
      title: string;
      brand: string | null;
      description: string | null;
      categoryName: string;
      categorySlug: string;
      storeName: string;
    },
    qLower: string,
    tokens: string[]
  ): number {
    let score = 0;
    const title = doc.title.toLowerCase();
    const brand = (doc.brand ?? "").toLowerCase();
    const catName = doc.categoryName.toLowerCase();
    const catSlug = doc.categorySlug.toLowerCase();
    const store = doc.storeName.toLowerCase();
    const desc = (doc.description ?? "").toLowerCase();

    // Exact & phrase priority first (Daraz style)
    if (title === qLower) score += 120;
    else if (title.startsWith(qLower)) score += 80;
    else if (title.includes(qLower)) score += 50;

    if (catName === qLower || catSlug === qLower) score += 60;
    else if (catName.includes(qLower) || catSlug.includes(qLower)) score += 35;

    if (brand === qLower) score += 40;
    else if (brand.includes(qLower)) score += 25;

    if (store.includes(qLower)) score += 20;
    if (desc.includes(qLower)) score += 8;

    // Related keyword token scoring
    for (const token of tokens) {
      if (title.includes(token)) score += 14;
      if (catName.includes(token) || catSlug.includes(token)) score += 10;
      if (brand.includes(token)) score += 8;
      if (store.includes(token)) score += 6;
      if (desc.includes(token)) score += 3;
    }

    return score;
  }

  async getPublicProductFeed(params: {
    tab?: string;
    category?: string;
    store?: string;
    q?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Math.floor(Number(params.page) || 1));
    const limit = Math.min(24, Math.max(1, Math.floor(Number(params.limit) || 8)));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      store: {
        status: StoreStatus.APPROVED,
        isPaused: false,
      },
      category: { isActive: true },
    };

    if (params.store?.trim()) {
      const storeKey = params.store.trim();
      where.store = {
        status: StoreStatus.APPROVED,
        isPaused: false,
        OR: [{ slug: storeKey }, { id: storeKey }],
      };
    }

    const rawQ = params.q?.trim() ?? "";
    const qLower = rawQ.toLowerCase();
    const tokens = rawQ ? this.tokenizeSearchQuery(qLower) : [];

    if (rawQ) {
      where.OR = this.buildSmartSearchOr(rawQ, tokens);
    }

    if (params.category?.trim()) {
      const catKeys = params.category
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);

      if (catKeys.length > 0) {
        const cats = await this.prisma.category.findMany({
          where: {
            OR: [{ slug: { in: catKeys } }, { id: { in: catKeys } }],
          },
          select: { id: true, children: { select: { id: true } } },
        });
        const categoryIds = Array.from(
          new Set(
            cats.flatMap((c) => [c.id, ...c.children.map((child) => child.id)])
          )
        );
        if (categoryIds.length === 0) {
          return {
            items: [],
            page,
            limit,
            nextPage: null,
            hasMore: false,
            total: 0,
          };
        }
        where.categoryId = { in: categoryIds };
      }
    }

    const minPrice =
      params.minPrice !== undefined && Number.isFinite(params.minPrice) && params.minPrice >= 0
        ? params.minPrice
        : undefined;
    const maxPrice =
      params.maxPrice !== undefined && Number.isFinite(params.maxPrice) && params.maxPrice >= 0
        ? params.maxPrice
        : undefined;

    if (minPrice !== undefined || maxPrice !== undefined) {
      const range: Prisma.FloatFilter = {};
      if (minPrice !== undefined) range.gte = minPrice;
      if (maxPrice !== undefined) range.lte = maxPrice;

      where.variants = {
        some: {
          OR: [
            { salePrice: { not: null, gt: 0, ...range } },
            {
              AND: [
                { OR: [{ salePrice: null }, { salePrice: { lte: 0 } }] },
                { price: range },
              ],
            },
          ],
        },
      };
    }

    if (
      params.minRating !== undefined &&
      Number.isFinite(params.minRating) &&
      params.minRating > 0
    ) {
      where.rating = { gte: params.minRating };
    }

    const sortKey = params.sort || params.tab || "trending";
    const isPriceSort = sortKey === "price-asc" || sortKey === "price-desc";
    const isRelevanceSort =
      Boolean(rawQ) && (!params.sort || params.sort === "featured");

    let orderBy: Prisma.ProductOrderByWithRelationInput[];
    if (sortKey === "best-sellers" || sortKey === "sold-desc") {
      orderBy = [
        { soldCount: "desc" },
        { reviewCount: "desc" },
        { createdAt: "desc" },
        { id: "asc" },
      ];
    } else if (sortKey === "rating-desc") {
      orderBy = [
        { rating: "desc" },
        { reviewCount: "desc" },
        { createdAt: "desc" },
        { id: "asc" },
      ];
    } else if (sortKey === "new-arrivals") {
      orderBy = [{ createdAt: "desc" }, { id: "asc" }];
    } else {
      orderBy = [
        { soldCount: "desc" },
        { rating: "desc" },
        { createdAt: "desc" },
        { id: "asc" },
      ];
    }

    const selectCard = {
      id: true,
      slug: true,
      title: true,
      brand: true,
      description: true,
      rating: true,
      reviewCount: true,
      soldCount: true,
      createdAt: true,
      store: { select: { name: true, isOfficial: true } },
      category: { select: { name: true, slug: true } },
      images: {
        orderBy: { sortOrder: "asc" as const },
        take: 2,
        select: { url: true },
      },
      variants: {
        select: { price: true, salePrice: true, stock: true },
      },
    };

    const mapRow = (row: {
      id: string;
      slug: string;
      title: string;
      rating: number;
      reviewCount: number;
      soldCount: number;
      store: { name: string; isOfficial: boolean };
      category: { name: string; slug: string };
      images: { url: string }[];
      variants: { price: number; salePrice: number | null; stock: number }[];
    }) => {
      const effectivePrices = row.variants
        .map((v) =>
          v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((p) => p > 0);
      const regularPrices = row.variants
        .map((v) => v.price)
        .filter((p) => p > 0);
      const price =
        effectivePrices.length > 0 ? Math.min(...effectivePrices) : 0;
      const originalPrice =
        regularPrices.length > 0 ? Math.min(...regularPrices) : price;
      const totalStock = row.variants.reduce((sum, v) => sum + v.stock, 0);

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        seller: row.store.name,
        isOfficial: row.store.isOfficial,
        categoryName: row.category.name,
        categorySlug: row.category.slug,
        images: row.images.map((i) => i.url),
        price,
        originalPrice,
        rating: row.rating,
        reviewCount: row.reviewCount,
        soldCount: row.soldCount,
        totalStock,
      };
    };

    if (isRelevanceSort) {
      const allRows = await this.prisma.product.findMany({
        where,
        select: selectCard,
        take: 200,
      });
      const ranked = allRows
        .map((row) => ({
          row,
          score: this.computeSearchScore(
            {
              title: row.title,
              brand: row.brand,
              description: row.description,
              categoryName: row.category.name,
              categorySlug: row.category.slug,
              storeName: row.store.name,
            },
            qLower,
            tokens
          ),
        }))
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.row.soldCount - a.row.soldCount ||
            b.row.rating - a.row.rating ||
            b.row.createdAt.getTime() - a.row.createdAt.getTime()
        );
      const items = ranked.slice(skip, skip + limit).map(({ row }) => mapRow(row));
      const hasMore = skip + limit < ranked.length;
      return {
        items,
        page,
        limit,
        nextPage: hasMore ? page + 1 : null,
        hasMore,
        ...(page === 1 ? { total: ranked.length } : {}),
      };
    }

    if (isPriceSort) {
      const allRows = await this.prisma.product.findMany({
        where,
        select: selectCard,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      const mappedAll = allRows.map(mapRow);
      mappedAll.sort((a, b) =>
        sortKey === "price-asc" ? a.price - b.price : b.price - a.price
      );
      const items = mappedAll.slice(skip, skip + limit);
      const hasMore = skip + limit < mappedAll.length;
      return {
        items,
        page,
        limit,
        nextPage: hasMore ? page + 1 : null,
        hasMore,
        ...(page === 1 ? { total: mappedAll.length } : {}),
      };
    }

    const rowsPromise = this.prisma.product.findMany({
      where,
      select: selectCard,
      orderBy,
      skip,
      take: limit + 1,
    });

    const [rows, total] =
      page === 1
        ? await Promise.all([rowsPromise, this.prisma.product.count({ where })])
        : [await rowsPromise, undefined];

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const items = sliced.map(mapRow);

    return {
      items,
      page,
      limit,
      nextPage: hasMore ? page + 1 : null,
      hasMore,
      ...(total !== undefined ? { total } : {}),
    };
  }

  async getRelatedProducts(slug: string, limitInput = 8) {
    const limit = Math.min(16, Math.max(1, Math.floor(Number(limitInput) || 8)));
    const now = new Date();

    const current = await this.prisma.product.findFirst({
      where: {
        slug,
        status: ProductStatus.ACTIVE,
      },
      select: {
        id: true,
        title: true,
        brand: true,
        storeId: true,
        categoryId: true,
        category: { select: { id: true, parentId: true } },
        variants: { select: { price: true, salePrice: true } },
      },
    });
    if (!current) {
      return [];
    }

    const currentPrices = current.variants
      .map((v) =>
        v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
      )
      .filter((n) => n > 0);
    const currentMinPrice =
      currentPrices.length > 0 ? Math.min(...currentPrices) : 0;

    // Gather same-family category IDs (parent, children, siblings)
    const familyCategoryIds = new Set<string>([current.categoryId]);
    if (current.category.parentId) {
      familyCategoryIds.add(current.category.parentId);
    }
    const familyCats = await this.prisma.category.findMany({
      where: {
        isActive: true,
        OR: [
          { parentId: current.categoryId },
          ...(current.category.parentId
            ? [{ parentId: current.category.parentId }]
            : []),
        ],
      },
      select: { id: true },
    });
    for (const c of familyCats) familyCategoryIds.add(c.id);
    const familyList = Array.from(familyCategoryIds);

    // Meaningful keywords from title (exclude generic filler words)
    const stopWords = new Set([
      "the",
      "and",
      "for",
      "with",
      "from",
      "new",
      "best",
      "top",
      "original",
      "premium",
      "quality",
      "men",
      "mens",
      "women",
      "womens",
      "boys",
      "girls",
      "kids",
      "pack",
      "set",
      "pcs",
      "size",
      "color",
      "all",
    ]);
    const keywords = Array.from(
      new Set(
        this.tokenizeSearchQuery(current.title.toLowerCase()).filter(
          (t) => t.length >= 3 && !stopWords.has(t)
        )
      )
    ).slice(0, 5);

    const brandClean = current.brand?.trim() || "";
    const orFilters: Prisma.ProductWhereInput[] = [
      { categoryId: { in: familyList } },
    ];
    if (brandClean.length >= 2) {
      orFilters.push({ brand: { equals: brandClean, mode: "insensitive" } });
    }
    for (const kw of keywords) {
      orFilters.push({ title: { contains: kw, mode: "insensitive" } });
    }

    const candidates = await this.prisma.product.findMany({
      where: {
        id: { not: current.id },
        status: ProductStatus.ACTIVE,
        category: { isActive: true },
        store: {
          status: StoreStatus.APPROVED,
          isPaused: false,
        },
        OR: orFilters,
      },
      select: {
        id: true,
        slug: true,
        title: true,
        brand: true,
        storeId: true,
        categoryId: true,
        rating: true,
        reviewCount: true,
        soldCount: true,
        createdAt: true,
        category: { select: { name: true, slug: true } },
        store: { select: { name: true, isOfficial: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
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
      take: 60,
      orderBy: [{ soldCount: "desc" }, { rating: "desc" }, { createdAt: "desc" }],
    });

    const scored = candidates
      .map((row) => {
        const titleLower = row.title.toLowerCase();
        const sameCategory = row.categoryId === current.categoryId;
        const sameFamily = familyCategoryIds.has(row.categoryId);
        const sameBrand =
          Boolean(brandClean) &&
          row.brand?.trim().toLowerCase() === brandClean.toLowerCase();

        let keywordHits = 0;
        for (const kw of keywords) {
          if (titleLower.includes(kw)) keywordHits += 1;
        }

        const regularPrices = row.variants.map((v) => v.price).filter((n) => n > 0);
        const effectivePrices = row.variants
          .map((v) =>
            v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
          )
          .filter((n) => n > 0);
        const originalPrice =
          regularPrices.length > 0 ? Math.min(...regularPrices) : 0;
        const basePrice =
          effectivePrices.length > 0
            ? Math.min(...effectivePrices)
            : originalPrice;
        const flashPrice = row.flashDealItems[0]?.flashPrice ?? null;
        const isFlashDeal = Boolean(
          flashPrice !== null && flashPrice > 0 && flashPrice < basePrice
        );
        const price = isFlashDeal ? (flashPrice as number) : basePrice;
        const totalStock = row.variants.reduce((sum, v) => sum + v.stock, 0);

        let score = 0;
        if (sameCategory) score += 50;
        else if (sameFamily) score += 22;

        if (sameBrand) score += 25;
        if (keywordHits > 0) score += Math.min(36, keywordHits * 12);

        const hasRealRelation =
          sameCategory || sameFamily || sameBrand || keywordHits >= 1;
        if (hasRealRelation && currentMinPrice > 0 && price > 0) {
          const diffRatio = Math.abs(price - currentMinPrice) / currentMinPrice;
          if (diffRatio <= 0.4) score += 8;
        }
        if (hasRealRelation && row.storeId === current.storeId) {
          score += 5;
        }

        return {
          score,
          row,
          item: {
            id: row.id,
            slug: row.slug,
            title: row.title,
            seller: row.store.name,
            isOfficial: row.store.isOfficial,
            categoryName: row.category.name,
            categorySlug: row.category.slug,
            image: row.images[0]?.url ?? "",
            price,
            originalPrice: originalPrice > 0 ? originalPrice : price,
            isFlashDeal,
            rating: row.rating,
            reviewCount: row.reviewCount,
            soldCount: row.soldCount,
            totalStock,
          },
        };
      })
      .filter((entry) => entry.score >= 20)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.row.soldCount - a.row.soldCount ||
          b.row.rating - a.row.rating ||
          b.row.createdAt.getTime() - a.row.createdAt.getTime()
      )
      .slice(0, limit);

    return scored.map((entry) => entry.item);
  }

  async getPublicProductBySlug(slug: string): Promise<SafePublicProduct> {
    const now = new Date();
    const row = await this.prisma.product.findFirst({
      where: {
        slug,
        status: ProductStatus.ACTIVE,
        store: {
          status: StoreStatus.APPROVED,
          isPaused: false,
        },
        category: { isActive: true },
      },
      include: {
        ...PRODUCT_INCLUDE,
        store: {
          select: {
            ...PRODUCT_INCLUDE.store.select,
            _count: {
              select: {
                products: { where: { status: ProductStatus.ACTIVE } },
              },
            },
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
          select: { flashPrice: true },
        },
      },
    });
    if (!row) {
      throw new NotFoundException("Product not found.");
    }

    const base = this.toSafeProduct(row);
    return {
      ...base,
      storeLogoUrl: row.store.logoUrl ?? null,
      storeRating: row.store.rating ?? 0,
      storeReviewCount: row.store.reviewCount ?? 0,
      storeProductCount: row.store._count?.products ?? 1,
      storeVerified: row.store.status === StoreStatus.APPROVED,
      storeIsOfficial: row.store.isOfficial,
      activeFlashPrice: row.flashDealItems[0]?.flashPrice ?? null,
    };
  }

  private assertSellerApproved(store: Store): void {
    if (store.status === StoreStatus.PENDING) {
      throw new ForbiddenException(
        "Your store is pending admin approval. You can manage products once approved."
      );
    }
    if (store.status === StoreStatus.SUSPENDED) {
      throw new ForbiddenException(
        "Your store is suspended by admin and cannot manage products."
      );
    }
    if (store.status === StoreStatus.REJECTED) {
      throw new ForbiddenException(
        "Your seller application was rejected. Please contact support."
      );
    }
  }

  private async ensureSellerStore(userId: string): Promise<Store> {
    const existing = await this.prisma.store.findUnique({ where: { userId } });
    if (existing) return existing;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true, phone: true },
    });
    if (!user) {
      throw new NotFoundException("Seller account not found.");
    }

    const fallbackName = `${user.firstName} ${user.lastName}`.trim() || "My Store";
    const slug = await generateUniqueStoreSlug(this.prisma, fallbackName);

    return this.prisma.store.create({
      data: {
        userId,
        name: fallbackName,
        slug,
        email: user.email,
        phone: user.phone,
        status: StoreStatus.PENDING,
      },
    });
  }

  private async generateUniqueProductSlug(title: string): Promise<string> {
    const base = slugifyStoreName(title).slice(0, 80) || "product";
    let candidate = base;
    let suffix = 2;
    while (await this.prisma.product.findUnique({ where: { slug: candidate } })) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  private toSafeAdminProduct(row: ProductWithRelations): SafeAdminProduct {
    const base = this.toSafeProduct(row);
    const ownerName =
      `${row.store.user.firstName} ${row.store.user.lastName}`.trim() ||
      "Seller";

    return {
      ...base,
      seller: {
        id: row.store.id,
        name: row.store.name,
        slug: row.store.slug,
        logoUrl: row.store.logoUrl,
        address: row.store.address,
        city: row.store.city,
        phone: row.store.phone,
        email: row.store.email,
        businessHours: row.store.businessHours,
        rating: row.store.rating,
        reviewCount: row.store.reviewCount,
        status: row.store.status,
        isPaused: row.store.isPaused,
        ownerName,
        ownerEmail: row.store.user.email,
        ownerPhone: row.store.user.phone,
        ownerVerified: row.store.user.isVerified,
      },
    };
  }

  private toSafeProduct(row: ProductWithRelations): SafeProduct {
    return {
      id: row.id,
      storeId: row.storeId,
      storeName: row.store.name,
      storeSlug: row.store.slug,
      categoryId: row.categoryId,
      categoryName: row.category.name,
      categorySlug: row.category.slug,
      title: row.title,
      slug: row.slug,
      brand: row.brand ?? "",
      description: row.description ?? "",
      images: row.images.map((img) => ({
        id: img.id,
        url: img.url,
        publicId: img.publicId,
        sortOrder: img.sortOrder,
      })),
      specs:
        row.specs && typeof row.specs === "object" && !Array.isArray(row.specs)
          ? (row.specs as Record<string, string>)
          : {},
      hasVariants: row.hasVariants,
      variantOptions:
        row.variantOptions &&
        typeof row.variantOptions === "object" &&
        !Array.isArray(row.variantOptions)
          ? (row.variantOptions as Record<string, string[]>)
          : {},
      variants: row.variants.map((v) => ({
        id: v.id,
        attrs:
          v.attrs && typeof v.attrs === "object" && !Array.isArray(v.attrs)
            ? (v.attrs as Record<string, string>)
            : {},
        price: v.price,
        salePrice: v.salePrice,
        stock: v.stock,
        sku: v.sku,
      })),
      status: row.status,
      rating: row.rating,
      reviewCount: row.reviewCount,
      soldCount: row.soldCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
