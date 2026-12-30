import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  FlashDealStatus,
  Prisma,
  ProductStatus,
  StoreStatus,
  type Product,
  type ProductImage,
  type ProductVariant,
  type Store,
} from "@prisma/client";
import { sanitizeRichHtml } from "../common/utils/sanitize-html.util";
import {
  generateUniqueStoreSlug,
  slugifyStoreName,
} from "../common/utils/slug.util";
import { PrismaService } from "../prisma/prisma.service";
import { UploadService } from "../upload/upload.service";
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

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService
  ) {}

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
    });
    if (!existing) {
      throw new NotFoundException("Product not found.");
    }

    const data: Prisma.ProductUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.brand !== undefined) data.brand = dto.brand.trim() || null;
    if (dto.description !== undefined) {
      data.description = sanitizeRichHtml(dto.description);
    }
    if (dto.status !== undefined) {
      data.status =
        dto.status === "ACTIVE" ? ProductStatus.ACTIVE : ProductStatus.DRAFT;
    }
    if (dto.specs !== undefined && typeof dto.specs === "object") {
      const cleanSpecs: Record<string, string> = {};
      for (const [k, v] of Object.entries(dto.specs)) {
        if (typeof v === "string" && v.trim()) {
          cleanSpecs[k.trim()] = v.trim();
        }
      }
      data.specs = cleanSpecs as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.product.update({
      where: { id: existing.id },
      data,
      include: PRODUCT_INCLUDE,
    });

    return this.toSafeProduct(updated);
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

    if (params.q?.trim()) {
      const needle = params.q.trim();
      where.OR = [
        { title: { contains: needle, mode: "insensitive" } },
        { brand: { contains: needle, mode: "insensitive" } },
        { store: { name: { contains: needle, mode: "insensitive" } } },
      ];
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
      rating: true,
      reviewCount: true,
      soldCount: true,
      store: { select: { name: true } },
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
      store: { name: string };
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

    // Only run COUNT(*) on first page; subsequent infinite-scroll pages use take: limit + 1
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
