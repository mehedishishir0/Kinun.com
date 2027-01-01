import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  FlashDealStatus,
  NotificationType,
  ProductStatus,
  StoreStatus,
  type FlashCampaign,
  type Store,
} from "@prisma/client";
import { MailService } from "../mail/mail.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { WishlistService } from "../wishlist/wishlist.service";
import type { CreateFlashCampaignDto } from "./dto/create-flash-campaign.dto";
import type {
  SubmitFlashDealItemDto,
  UpdateFlashDealItemDto,
} from "./dto/flash-deal-item.dto";
import type { UpdateFlashCampaignDto } from "./dto/update-flash-campaign.dto";

const PUBLIC_CACHE_TTL_MS = 15_000;

export interface PublicFlashDealProduct {
  id: string;
  productId: string;
  slug: string;
  title: string;
  storeName: string;
  images: string[];
  flashPrice: number;
  originalPrice: number;
  discountPercent: number;
  discountLabel: string;
  rating: number;
  reviewCount: number;
  totalStock: number;
}

export interface ActiveFlashDealsResponse {
  campaign: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    remainingSeconds: number;
  } | null;
  products: PublicFlashDealProduct[];
}

function getBaseOriginalPrice(
  variants: { price: number; salePrice?: number | null }[]
): number {
  const prices = variants.map((v) => v.price).filter((p) => p > 0);
  if (prices.length === 0) return 0;
  return Math.min(...prices);
}

function getTotalStock(variants: { stock: number }[]): number {
  return variants.reduce((sum, v) => sum + v.stock, 0);
}

function computeDiscountPercent(
  originalPrice: number,
  flashPrice: number
): number {
  if (originalPrice <= 0 || flashPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - flashPrice) / originalPrice) * 100);
}

@Injectable()
export class FlashDealsService {
  private activeCache: {
    expiresAt: number;
    data: ActiveFlashDealsResponse;
  } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly notifications: NotificationsService,
    private readonly wishlistService: WishlistService
  ) {}

  private notifySellersOfCampaign(campaign: FlashCampaign): void {
    const endLabel = campaign.endAt.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    this.notifications.notifyApprovedSellers({
      type: NotificationType.AD,
      title: `New Flash Deal event: ${campaign.title}`,
      body: `Submit your products now! Min ${campaign.minDiscountPercent}% discount · Ends ${endLabel}.`,
      href: "/flash-deals",
    });
  }

  private invalidateCache(): void {
    this.activeCache = null;
  }

  // ==================== PUBLIC (ULTRA-LEAN & CACHED) ====================

  async getActiveFlashDeals(): Promise<ActiveFlashDealsResponse> {
    const nowMs = Date.now();
    if (this.activeCache && this.activeCache.expiresAt > nowMs) {
      // Keep remainingSeconds accurate down to the second on cache hit
      const cached = this.activeCache.data;
      if (!cached.campaign) return cached;
      const remainingSeconds = Math.max(
        0,
        Math.floor((new Date(cached.campaign.endAt).getTime() - nowMs) / 1000)
      );
      if (remainingSeconds <= 0) {
        this.invalidateCache();
      } else {
        return {
          campaign: { ...cached.campaign, remainingSeconds },
          products: cached.products,
        };
      }
    }

    const now = new Date(nowMs);
    const campaign = await this.prisma.flashCampaign.findFirst({
      where: {
        isActive: true,
        startAt: { lte: now },
        endAt: { gt: now },
      },
      orderBy: { endAt: "asc" },
      select: {
        id: true,
        title: true,
        startAt: true,
        endAt: true,
        maxSlots: true,
        items: {
          where: {
            status: FlashDealStatus.APPROVED,
            product: {
              status: ProductStatus.ACTIVE,
              category: { isActive: true },
            },
            store: {
              status: StoreStatus.APPROVED,
              isPaused: false,
            },
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            flashPrice: true,
            flashStock: true,
            product: {
              select: {
                id: true,
                slug: true,
                title: true,
                rating: true,
                reviewCount: true,
                images: {
                  orderBy: { sortOrder: "asc" },
                  take: 2,
                  select: { url: true },
                },
                variants: {
                  select: { price: true, salePrice: true, stock: true },
                },
              },
            },
            store: { select: { name: true } },
          },
        },
      },
    });

    if (!campaign) {
      const empty: ActiveFlashDealsResponse = { campaign: null, products: [] };
      this.activeCache = { expiresAt: nowMs + PUBLIC_CACHE_TTL_MS, data: empty };
      return empty;
    }

    const products: PublicFlashDealProduct[] = [];
    for (const item of campaign.items) {
      const totalStock =
        item.flashStock !== null
          ? Math.min(item.flashStock, getTotalStock(item.product.variants))
          : getTotalStock(item.product.variants);
      if (totalStock <= 0) continue;

      const originalPrice = getBaseOriginalPrice(item.product.variants);
      const discountPercent = computeDiscountPercent(
        originalPrice,
        item.flashPrice
      );

      products.push({
        id: item.id,
        productId: item.product.id,
        slug: item.product.slug,
        title: item.product.title,
        storeName: item.store.name,
        images: item.product.images.map((i) => i.url),
        flashPrice: item.flashPrice,
        originalPrice: originalPrice > 0 ? originalPrice : item.flashPrice,
        discountPercent,
        discountLabel: discountPercent > 0 ? `-${discountPercent}%` : "DEAL",
        rating: item.product.rating,
        reviewCount: item.product.reviewCount,
        totalStock,
      });

      if (products.length >= campaign.maxSlots) break;
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((campaign.endAt.getTime() - nowMs) / 1000)
    );

    const response: ActiveFlashDealsResponse = {
      campaign: {
        id: campaign.id,
        title: campaign.title,
        startAt: campaign.startAt.toISOString(),
        endAt: campaign.endAt.toISOString(),
        remainingSeconds,
      },
      products,
    };

    this.activeCache = {
      expiresAt: nowMs + PUBLIC_CACHE_TTL_MS,
      data: response,
    };
    return response;
  }

  // ==================== ADMIN ====================

  async listAdminCampaigns() {
    const campaigns = await this.prisma.flashCampaign.findMany({
      include: {
        items: {
          select: { status: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const now = Date.now();
    return campaigns.map((c) => {
      const pendingCount = c.items.filter(
        (i) => i.status === FlashDealStatus.PENDING
      ).length;
      const approvedCount = c.items.filter(
        (i) => i.status === FlashDealStatus.APPROVED
      ).length;
      const rejectedCount = c.items.filter(
        (i) => i.status === FlashDealStatus.REJECTED
      ).length;

      let state: "LIVE" | "UPCOMING" | "ENDED" | "DISABLED" = "UPCOMING";
      if (!c.isActive) state = "DISABLED";
      else if (c.endAt.getTime() <= now) state = "ENDED";
      else if (c.startAt.getTime() <= now) state = "LIVE";

      return {
        id: c.id,
        title: c.title,
        startAt: c.startAt,
        endAt: c.endAt,
        minDiscountPercent: c.minDiscountPercent,
        minStock: c.minStock,
        maxSlots: c.maxSlots,
        isActive: c.isActive,
        state,
        pendingCount,
        approvedCount,
        rejectedCount,
        totalItems: c.items.length,
        createdAt: c.createdAt,
      };
    });
  }

  async createCampaign(dto: CreateFlashCampaignDto) {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException("Invalid campaign start or end time.");
    }
    if (endAt <= startAt) {
      throw new BadRequestException("End time must be after start time.");
    }

    const created = await this.prisma.flashCampaign.create({
      data: {
        title: dto.title.trim(),
        startAt,
        endAt,
        minDiscountPercent: dto.minDiscountPercent ?? 10,
        minStock: dto.minStock ?? 1,
        maxSlots: dto.maxSlots ?? 12,
        isActive: dto.isActive ?? true,
      },
    });

    this.invalidateCache();
    if (created.isActive) {
      this.notifySellersOfCampaign(created);
    }
    return created;
  }

  async updateCampaign(id: string, dto: UpdateFlashCampaignDto) {
    const existing = await this.prisma.flashCampaign.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Flash campaign not found.");
    }

    const startAt = dto.startAt ? new Date(dto.startAt) : existing.startAt;
    const endAt = dto.endAt ? new Date(dto.endAt) : existing.endAt;
    if (endAt <= startAt) {
      throw new BadRequestException("End time must be after start time.");
    }

    const updated = await this.prisma.flashCampaign.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        startAt,
        endAt,
        minDiscountPercent: dto.minDiscountPercent,
        minStock: dto.minStock,
        maxSlots: dto.maxSlots,
        isActive: dto.isActive,
      },
    });

    this.invalidateCache();
    if (!existing.isActive && updated.isActive) {
      this.notifySellersOfCampaign(updated);
    }
    return updated;
  }

  async deleteCampaign(id: string) {
    const existing = await this.prisma.flashCampaign.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Flash campaign not found.");
    }

    await this.prisma.flashCampaign.delete({ where: { id } });
    this.invalidateCache();
    return { message: "Flash campaign deleted successfully." };
  }

  async listCampaignItems(campaignId: string) {
    const campaign = await this.prisma.flashCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true },
    });
    if (!campaign) {
      throw new NotFoundException("Flash campaign not found.");
    }

    const items = await this.prisma.flashDealItem.findMany({
      where: { campaignId },
      orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        product: {
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            rating: true,
            reviewCount: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
            variants: { select: { price: true, salePrice: true, stock: true } },
          },
        },
        store: {
          select: {
            id: true,
            name: true,
            status: true,
            isPaused: true,
          },
        },
      },
    });

    return items.map((item) => {
      const originalPrice = getBaseOriginalPrice(item.product.variants);
      const totalStock = getTotalStock(item.product.variants);
      return {
        id: item.id,
        campaignId: item.campaignId,
        productId: item.product.id,
        productTitle: item.product.title,
        productSlug: item.product.slug,
        productStatus: item.product.status,
        imageUrl: item.product.images[0]?.url ?? null,
        storeId: item.store.id,
        storeName: item.store.name,
        storeStatus: item.store.status,
        originalPrice,
        flashPrice: item.flashPrice,
        flashStock: item.flashStock,
        totalStock,
        discountPercent: computeDiscountPercent(originalPrice, item.flashPrice),
        sortOrder: item.sortOrder,
        status: item.status,
        rejectionReason: item.rejectionReason,
        submittedByAdmin: item.submittedByAdmin,
        createdAt: item.createdAt,
      };
    });
  }

  async addAdminCampaignItem(campaignId: string, dto: SubmitFlashDealItemDto) {
    const campaign = await this.prisma.flashCampaign.findUnique({
      where: { id: campaignId },
    });
    if (!campaign) {
      throw new NotFoundException("Flash campaign not found.");
    }

    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      include: {
        variants: { select: { price: true, salePrice: true, stock: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    });
    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    const existing = await this.prisma.flashDealItem.findUnique({
      where: {
        campaignId_productId: { campaignId, productId: product.id },
      },
    });
    if (existing) {
      throw new ConflictException(
        "This product is already added to this campaign."
      );
    }

    const originalPrice = getBaseOriginalPrice(product.variants);
    if (originalPrice > 0 && dto.flashPrice >= originalPrice) {
      throw new BadRequestException(
        "Flash price must be lower than the regular price."
      );
    }

    const created = await this.prisma.flashDealItem.create({
      data: {
        campaignId,
        productId: product.id,
        storeId: product.storeId,
        flashPrice: dto.flashPrice,
        flashStock: dto.flashStock ?? null,
        sortOrder: dto.sortOrder ?? 0,
        status: FlashDealStatus.APPROVED,
        submittedByAdmin: true,
      },
    });

    this.invalidateCache();
    if (campaign.endAt > new Date()) {
      const effectivePrices = product.variants
        .map((v) =>
          v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((p) => p > 0);
      const prevMin =
        effectivePrices.length > 0 ? Math.min(...effectivePrices) : originalPrice;
      const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
      this.wishlistService.notifyWishlistAlertsForProduct({
        productId: product.id,
        slug: product.slug,
        title: product.title,
        image: product.images[0]?.url ?? null,
        prevMinPrice: prevMin,
        newMinPrice: dto.flashPrice,
        prevStock: totalStock,
        newStock: totalStock,
        source: "FLASH_DEAL",
      });
    }
    return created;
  }

  async updateAdminCampaignItem(itemId: string, dto: UpdateFlashDealItemDto) {
    const existing = await this.prisma.flashDealItem.findUnique({
      where: { id: itemId },
      include: {
        campaign: { select: { id: true, title: true, maxSlots: true, endAt: true } },
        product: {
          select: {
            id: true,
            slug: true,
            title: true,
            images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
            variants: { select: { price: true, salePrice: true, stock: true } },
          },
        },
        store: {
          select: {
            name: true,
            user: { select: { email: true, firstName: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException("Flash deal item not found.");
    }

    if (dto.flashPrice !== undefined) {
      const originalPrice = getBaseOriginalPrice(existing.product.variants);
      if (originalPrice > 0 && dto.flashPrice >= originalPrice) {
        throw new BadRequestException(
          "Flash price must be lower than the regular price."
        );
      }
    }

    const nextStatus =
      dto.status !== undefined ? (dto.status as FlashDealStatus) : existing.status;

    if (
      nextStatus === FlashDealStatus.APPROVED &&
      existing.status !== FlashDealStatus.APPROVED
    ) {
      const approvedCount = await this.prisma.flashDealItem.count({
        where: {
          campaignId: existing.campaignId,
          status: FlashDealStatus.APPROVED,
        },
      });
      if (approvedCount >= existing.campaign.maxSlots) {
        throw new BadRequestException(
          `This campaign already reached its maximum of ${existing.campaign.maxSlots} approved products.`
        );
      }
    }

    const updated = await this.prisma.flashDealItem.update({
      where: { id: itemId },
      data: {
        status: nextStatus,
        flashPrice: dto.flashPrice,
        sortOrder: dto.sortOrder,
        rejectionReason:
          nextStatus === FlashDealStatus.REJECTED
            ? dto.rejectionReason?.trim() || null
            : null,
      },
    });

    this.invalidateCache();

    // Non-blocking wishlist price-drop alert when approved or flash price drops
    if (
      nextStatus === FlashDealStatus.APPROVED &&
      existing.campaign.endAt > new Date() &&
      (existing.status !== FlashDealStatus.APPROVED ||
        updated.flashPrice < existing.flashPrice)
    ) {
      const effPrices = existing.product.variants
        .map((v) =>
          v.salePrice !== null && v.salePrice > 0 ? v.salePrice : v.price
        )
        .filter((p) => p > 0);
      const prevMin =
        existing.status === FlashDealStatus.APPROVED
          ? existing.flashPrice
          : effPrices.length > 0
            ? Math.min(...effPrices)
            : getBaseOriginalPrice(existing.product.variants);
      const totalStock = existing.product.variants.reduce(
        (sum, v) => sum + v.stock,
        0
      );
      this.wishlistService.notifyWishlistAlertsForProduct({
        productId: existing.product.id,
        slug: existing.product.slug,
        title: existing.product.title,
        image: existing.product.images[0]?.url ?? null,
        prevMinPrice: prevMin,
        newMinPrice: updated.flashPrice,
        prevStock: totalStock,
        newStock: totalStock,
        source: "FLASH_DEAL",
      });
    }

    // Non-blocking email notification
    if (
      existing.status !== nextStatus &&
      (nextStatus === FlashDealStatus.APPROVED ||
        nextStatus === FlashDealStatus.REJECTED)
    ) {
      this.mailService
        .sendFlashDealStatusEmail({
          to: existing.store.user.email,
          firstName: existing.store.user.firstName,
          storeName: existing.store.name,
          campaignTitle: existing.campaign.title,
          productTitle: existing.product.title,
          status: nextStatus,
          reason:
            nextStatus === FlashDealStatus.REJECTED
              ? dto.rejectionReason?.trim() || null
              : null,
        })
        .catch(() => undefined);
    }

    return updated;
  }

  async deleteAdminCampaignItem(itemId: string) {
    const existing = await this.prisma.flashDealItem.findUnique({
      where: { id: itemId },
    });
    if (!existing) {
      throw new NotFoundException("Flash deal item not found.");
    }
    await this.prisma.flashDealItem.delete({ where: { id: itemId } });
    this.invalidateCache();
    return { message: "Product removed from flash campaign." };
  }

  // ==================== SELLER ====================

  async listSellerCampaigns(userId: string) {
    const store = await this.getApprovedSellerStore(userId);
    const now = new Date();

    const campaigns = await this.prisma.flashCampaign.findMany({
      where: {
        isActive: true,
        endAt: { gt: now },
      },
      orderBy: { startAt: "asc" },
      include: {
        items: {
          where: { storeId: store.id },
          include: {
            product: {
              select: {
                id: true,
                title: true,
                images: {
                  orderBy: { sortOrder: "asc" },
                  take: 1,
                  select: { url: true },
                },
                variants: { select: { price: true, stock: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: {
            items: { where: { status: FlashDealStatus.APPROVED } },
          },
        },
      },
    });

    return campaigns.map((c) => {
      const state: "LIVE" | "UPCOMING" =
        c.startAt.getTime() <= now.getTime() ? "LIVE" : "UPCOMING";

      return {
        id: c.id,
        title: c.title,
        startAt: c.startAt,
        endAt: c.endAt,
        minDiscountPercent: c.minDiscountPercent,
        minStock: c.minStock,
        maxSlots: c.maxSlots,
        approvedSlotsUsed: c._count.items,
        state,
        mySubmissions: c.items.map((item) => {
          const originalPrice = getBaseOriginalPrice(item.product.variants);
          return {
            id: item.id,
            productId: item.product.id,
            productTitle: item.product.title,
            imageUrl: item.product.images[0]?.url ?? null,
            originalPrice,
            flashPrice: item.flashPrice,
            flashStock: item.flashStock,
            discountPercent: computeDiscountPercent(
              originalPrice,
              item.flashPrice
            ),
            status: item.status,
            rejectionReason: item.rejectionReason,
            createdAt: item.createdAt,
          };
        }),
      };
    });
  }

  async applySellerProduct(
    userId: string,
    campaignId: string,
    dto: SubmitFlashDealItemDto
  ) {
    const store = await this.getApprovedSellerStore(userId);
    const campaign = await this.prisma.flashCampaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign || !campaign.isActive) {
      throw new NotFoundException("Flash campaign is not available.");
    }
    if (campaign.endAt.getTime() <= Date.now()) {
      throw new BadRequestException("This flash campaign has already ended.");
    }

    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, storeId: store.id },
      include: { variants: { select: { price: true, stock: true } } },
    });
    if (!product) {
      throw new NotFoundException(
        "Product not found or does not belong to your store."
      );
    }
    if (product.status !== ProductStatus.ACTIVE) {
      throw new BadRequestException(
        "Only Active products can be submitted to Flash Deals."
      );
    }

    const totalStock = getTotalStock(product.variants);
    if (totalStock < campaign.minStock) {
      throw new BadRequestException(
        `This campaign requires at least ${campaign.minStock} items in stock (current: ${totalStock}).`
      );
    }

    const originalPrice = getBaseOriginalPrice(product.variants);
    if (originalPrice <= 0) {
      throw new BadRequestException("Product must have a valid regular price.");
    }
    if (dto.flashPrice >= originalPrice) {
      throw new BadRequestException(
        "Flash deal price must be lower than regular price."
      );
    }

    const discountPercent = computeDiscountPercent(
      originalPrice,
      dto.flashPrice
    );
    if (discountPercent < campaign.minDiscountPercent) {
      throw new BadRequestException(
        `Minimum ${campaign.minDiscountPercent}% discount is required (your discount is ${discountPercent}%).`
      );
    }

    const duplicate = await this.prisma.flashDealItem.findUnique({
      where: {
        campaignId_productId: { campaignId, productId: product.id },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        "You have already submitted this product for this campaign."
      );
    }

    const created = await this.prisma.flashDealItem.create({
      data: {
        campaignId,
        productId: product.id,
        storeId: store.id,
        flashPrice: dto.flashPrice,
        flashStock: dto.flashStock ?? null,
        status: FlashDealStatus.PENDING,
        submittedByAdmin: false,
      },
    });

    return created;
  }

  async withdrawSellerSubmission(userId: string, itemId: string) {
    const store = await this.getApprovedSellerStore(userId);
    const existing = await this.prisma.flashDealItem.findFirst({
      where: { id: itemId, storeId: store.id },
    });
    if (!existing) {
      throw new NotFoundException("Submission not found.");
    }
    if (existing.status !== FlashDealStatus.PENDING) {
      throw new BadRequestException(
        "Only pending submissions can be withdrawn."
      );
    }

    await this.prisma.flashDealItem.delete({ where: { id: existing.id } });
    return { message: "Submission withdrawn." };
  }

  private async getApprovedSellerStore(userId: string): Promise<Store> {
    const store = await this.prisma.store.findUnique({ where: { userId } });
    if (!store) {
      throw new NotFoundException("Seller store not found.");
    }
    if (store.status !== StoreStatus.APPROVED) {
      throw new ForbiddenException(
        "Your store must be approved by admin before applying to Flash Deals."
      );
    }
    return store;
  }
}
