import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  NotificationType,
  ProductStatus,
  Role,
  StoreStatus,
  type Store,
} from "@prisma/client";
import { generateUniqueStoreSlug } from "../common/utils/slug.util";
import { MailService } from "../mail/mail.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  type UploadedImageFile,
  UploadService,
} from "../upload/upload.service";
import type { UpdateSellerStatusDto } from "./dto/update-seller-status.dto";
import type { UpdateStoreOfficialDto } from "./dto/update-store-official.dto";
import type { UpsertStoreDto } from "./dto/upsert-store.dto";

export interface SafeStore {
  id: string;
  userId: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  businessHours: string | null;
  status: StoreStatus;
  rejectionReason: string | null;
  approvedAt: Date | null;
  suspendedAt: Date | null;
  isPaused: boolean;
  pausedAt: Date | null;
  isOfficial: boolean;
  commissionRate: number | null;
  rating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicStore {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  businessHours: string | null;
  rating: number;
  reviewCount: number;
  productCount: number;
  verified: boolean;
  isOfficial: boolean;
  createdAt: Date;
}

export interface PublicShowcaseStore {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  rating: number;
  reviewCount: number;
  productCount: number;
  totalSold: number;
  isOfficial: boolean;
}

export interface AdminSellerItem {
  id: string;
  userId: string;
  name: string;
  slug: string;
  initials: string;
  logoUrl: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerVerified: boolean;
  email: string;
  phone: string;
  address: string;
  city: string | null;
  businessHours: string | null;
  joinedAt: Date;
  status: StoreStatus;
  rejectionReason: string | null;
  approvedAt: Date | null;
  suspendedAt: Date | null;
  isPaused: boolean;
  isOfficial: boolean;
  commissionRate: number | null;
  rating: number;
  reviewCount: number;
  productCount: number;
  topProducts: { id: string; title: string; sold: number; stock: number }[];
}

@Injectable()
export class StoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
    private readonly mailService: MailService,
    private readonly notifications: NotificationsService
  ) {}

  async getMyStore(userId: string): Promise<SafeStore> {
    const store = await this.ensureStoreForSeller(userId);
    return this.toSafeStore(store);
  }

  async upsertMyStore(userId: string, dto: UpsertStoreDto): Promise<SafeStore> {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException("Store name is required.");
    }

    const existing = await this.prisma.store.findUnique({ where: { userId } });

    const data = {
      name,
      tagline: this.normalizeOptional(dto.tagline),
      address: this.normalizeOptional(dto.address),
      city: this.normalizeOptional(dto.city),
      phone: this.normalizeOptional(dto.phone),
      email: this.normalizeOptional(dto.email)?.toLowerCase() ?? null,
      businessHours: this.normalizeOptional(dto.businessHours),
    };

    if (existing) {
      const updated = await this.prisma.store.update({
        where: { id: existing.id },
        data,
      });
      return this.toSafeStore(updated);
    }

    const slug = await generateUniqueStoreSlug(this.prisma, name);
    const created = await this.prisma.store.create({
      data: {
        userId,
        slug,
        status: StoreStatus.PENDING,
        ...data,
      },
    });
    return this.toSafeStore(created);
  }

  async uploadLogo(
    userId: string,
    file: UploadedImageFile | undefined
  ): Promise<SafeStore> {
    const uploaded = await this.uploadService.uploadImage(file, "stores");
    const existing = await this.ensureStoreForSeller(userId);

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        logoUrl: uploaded.url,
        logoPublicId: uploaded.publicId,
      },
    });

    if (existing.logoPublicId && existing.logoPublicId !== uploaded.publicId) {
      await this.uploadService.deleteImage(existing.logoPublicId);
    }

    return this.toSafeStore(updated);
  }

  async removeLogo(userId: string): Promise<SafeStore> {
    const existing = await this.prisma.store.findUnique({ where: { userId } });
    if (!existing) {
      throw new NotFoundException("Store profile not found.");
    }

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        logoUrl: null,
        logoPublicId: null,
      },
    });

    await this.uploadService.deleteImage(existing.logoPublicId);
    return this.toSafeStore(updated);
  }

  async uploadCover(
    userId: string,
    file: UploadedImageFile | undefined
  ): Promise<SafeStore> {
    const uploaded = await this.uploadService.uploadImage(file, "stores");
    const existing = await this.ensureStoreForSeller(userId);

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        coverUrl: uploaded.url,
        coverPublicId: uploaded.publicId,
      },
    });

    if (
      existing.coverPublicId &&
      existing.coverPublicId !== uploaded.publicId
    ) {
      await this.uploadService.deleteImage(existing.coverPublicId);
    }

    return this.toSafeStore(updated);
  }

  async removeCover(userId: string): Promise<SafeStore> {
    const existing = await this.prisma.store.findUnique({ where: { userId } });
    if (!existing) {
      throw new NotFoundException("Store profile not found.");
    }

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        coverUrl: null,
        coverPublicId: null,
      },
    });

    await this.uploadService.deleteImage(existing.coverPublicId);
    return this.toSafeStore(updated);
  }

  async setPaused(userId: string, isPaused: boolean): Promise<SafeStore> {
    const existing = await this.prisma.store.findUnique({ where: { userId } });
    if (!existing) {
      throw new NotFoundException(
        "Please create your store profile before changing store status."
      );
    }

    if (existing.status === StoreStatus.PENDING) {
      throw new ForbiddenException(
        "Your store is pending admin approval. You can manage store availability once approved."
      );
    }

    if (existing.status === StoreStatus.SUSPENDED) {
      throw new ForbiddenException(
        "Your store is suspended by admin and cannot be paused or resumed."
      );
    }

    if (existing.status === StoreStatus.REJECTED) {
      throw new ForbiddenException(
        "Your store application was rejected and cannot be published."
      );
    }

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        isPaused,
        pausedAt: isPaused ? new Date() : null,
      },
    });

    return this.toSafeStore(updated);
  }

  async deleteMyStoreAndAccount(
    userId: string,
    confirmation: string
  ): Promise<{ message: string }> {
    if (confirmation.trim().toUpperCase() !== "DELETE") {
      throw new BadRequestException("Type DELETE to confirm store deletion.");
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { store: true },
    });

    if (!user) {
      throw new NotFoundException("Seller account not found.");
    }

    const logoPublicId = user.store?.logoPublicId ?? null;
    const coverPublicId = user.store?.coverPublicId ?? null;

    await this.prisma.user.delete({ where: { id: userId } });

    await Promise.all([
      this.uploadService.deleteImage(logoPublicId),
      this.uploadService.deleteImage(coverPublicId),
    ]);

    return { message: "Store and seller account permanently deleted." };
  }

  async listAdminSellers(): Promise<AdminSellerItem[]> {
    // Ensure every registered SELLER user has a Store row visible to Admin
    const orphanSellers = await this.prisma.user.findMany({
      where: { role: Role.SELLER, store: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
      },
    });
    for (const user of orphanSellers) {
      const fallbackName =
        `${user.firstName} ${user.lastName}`.trim() || "My Store";
      const slug = await generateUniqueStoreSlug(this.prisma, fallbackName);
      await this.prisma.store.create({
        data: {
          userId: user.id,
          name: fallbackName,
          slug,
          email: user.email,
          phone: user.phone,
          status: StoreStatus.PENDING,
        },
      });
    }

    const stores = await this.prisma.store.findMany({
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            isVerified: true,
            createdAt: true,
          },
        },
        _count: { select: { products: true } },
        products: {
          orderBy: { soldCount: "desc" },
          take: 5,
          select: {
            id: true,
            title: true,
            soldCount: true,
            variants: { select: { stock: true } },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    // Sort PENDING sellers to the top for quick admin review
    const priority: Record<StoreStatus, number> = {
      PENDING: 0,
      APPROVED: 1,
      SUSPENDED: 2,
      REJECTED: 3,
    };

    return stores
      .sort(
        (a, b) =>
          priority[a.status] - priority[b.status] ||
          b.createdAt.getTime() - a.createdAt.getTime()
      )
      .map((store) => this.toAdminSellerItem(store));
  }

  async updateSellerStatus(
    storeId: string,
    dto: UpdateSellerStatusDto
  ): Promise<AdminSellerItem> {
    const existing = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            isVerified: true,
            createdAt: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException("Seller store not found.");
    }

    const nextStatus = dto.status as StoreStatus;
    const reason =
      nextStatus === StoreStatus.REJECTED || nextStatus === StoreStatus.SUSPENDED
        ? dto.rejectionReason?.trim() || null
        : null;

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        rejectionReason: reason,
        approvedAt:
          nextStatus === StoreStatus.APPROVED ? new Date() : existing.approvedAt,
        suspendedAt:
          nextStatus === StoreStatus.SUSPENDED
            ? new Date()
            : nextStatus === StoreStatus.APPROVED
              ? null
              : existing.suspendedAt,
        isPaused: nextStatus === StoreStatus.APPROVED ? false : existing.isPaused,
        pausedAt: nextStatus === StoreStatus.APPROVED ? null : existing.pausedAt,
      },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            isVerified: true,
            createdAt: true,
          },
        },
        _count: { select: { products: true } },
        products: {
          orderBy: { soldCount: "desc" },
          take: 5,
          select: {
            id: true,
            title: true,
            soldCount: true,
            variants: { select: { stock: true } },
          },
        },
      },
    });

    if (
      existing.status !== nextStatus &&
      (nextStatus === StoreStatus.APPROVED ||
        nextStatus === StoreStatus.REJECTED ||
        nextStatus === StoreStatus.SUSPENDED)
    ) {
      await this.mailService
        .sendSellerStatusEmail({
          to: existing.user.email,
          firstName: existing.user.firstName,
          storeName: updated.name,
          status: nextStatus,
          reason,
        })
        .catch(() => undefined);

      const statusLabel =
        nextStatus === StoreStatus.APPROVED
          ? "approved"
          : nextStatus === StoreStatus.REJECTED
            ? "rejected"
            : "suspended";
      this.notifications.notifyUser({
        userId: updated.userId,
        type: NotificationType.STORE,
        title: `Your store "${updated.name}" was ${statusLabel}`,
        body: reason ?? undefined,
        href: "/profile",
      });
    }

    return this.toAdminSellerItem(updated);
  }

  async updateSellerOfficial(
    storeId: string,
    dto: UpdateStoreOfficialDto
  ): Promise<AdminSellerItem> {
    const existing = await this.prisma.store.findUnique({
      where: { id: storeId },
    });
    if (!existing) {
      throw new NotFoundException("Seller store not found.");
    }

    const nextIsOfficial = Boolean(dto.isOfficial);
    const nextCommissionRate = nextIsOfficial
      ? 0
      : dto.commissionRate === undefined
        ? null
        : dto.commissionRate;

    const updated = await this.prisma.store.update({
      where: { id: existing.id },
      data: {
        isOfficial: nextIsOfficial,
        commissionRate: nextCommissionRate,
        ...(nextIsOfficial && existing.status !== StoreStatus.APPROVED
          ? {
              status: StoreStatus.APPROVED,
              rejectionReason: null,
              approvedAt: existing.approvedAt ?? new Date(),
              suspendedAt: null,
              isPaused: false,
              pausedAt: null,
            }
          : {}),
      },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            isVerified: true,
            createdAt: true,
          },
        },
        _count: { select: { products: true } },
        products: {
          orderBy: { soldCount: "desc" },
          take: 5,
          select: {
            id: true,
            title: true,
            soldCount: true,
            variants: { select: { stock: true } },
          },
        },
      },
    });

    this.notifications.notifyUser({
      userId: updated.userId,
      type: NotificationType.STORE,
      title: nextIsOfficial
        ? `"${updated.name}" is now an Icchey Official Store`
        : `Official status removed from "${updated.name}"`,
      body: nextIsOfficial
        ? "0% commission, free unlimited subscriptions, and instant live Hero Ads are now active."
        : "Standard marketplace fees and subscription rules now apply.",
      href: "/profile",
    });

    return this.toAdminSellerItem(updated);
  }

  private toAdminSellerItem(
    store: Store & {
      user: {
        firstName: string;
        lastName: string;
        email: string;
        phone: string | null;
        isVerified: boolean;
        createdAt: Date;
      };
      _count: { products: number };
      products: {
        id: string;
        title: string;
        soldCount: number;
        variants: { stock: number }[];
      }[];
    }
  ): AdminSellerItem {
    const ownerName =
      `${store.user.firstName} ${store.user.lastName}`.trim() || "Seller";
    const initials =
      store.name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? "")
        .join("") || "ST";

    const addressParts = [store.address, store.city].filter(Boolean);

    return {
      id: store.id,
      userId: store.userId,
      name: store.name,
      slug: store.slug,
      initials,
      logoUrl: store.logoUrl,
      ownerName,
      ownerEmail: store.user.email,
      ownerPhone: store.user.phone,
      ownerVerified: store.user.isVerified,
      email: store.email || store.user.email,
      phone: store.phone || store.user.phone || "—",
      address: addressParts.length > 0 ? addressParts.join(", ") : "Not set",
      city: store.city,
      businessHours: store.businessHours,
      joinedAt: store.user.createdAt,
      status: store.status,
      rejectionReason: store.rejectionReason,
      approvedAt: store.approvedAt,
      suspendedAt: store.suspendedAt,
      isPaused: store.isPaused,
      isOfficial: store.isOfficial,
      commissionRate: store.commissionRate,
      rating: store.rating,
      reviewCount: store.reviewCount,
      productCount: store._count.products,
      topProducts: store.products.map((p) => ({
        id: p.id,
        title: p.title,
        sold: p.soldCount,
        stock: p.variants.reduce((sum, v) => sum + v.stock, 0),
      })),
    };
  }

  async getPublicStoreShowcase(): Promise<{
    officialStores: PublicShowcaseStore[];
    bestSellerStores: PublicShowcaseStore[];
  }> {
    const [stores, productStats] = await Promise.all([
      this.prisma.store.findMany({
        where: {
          status: StoreStatus.APPROVED,
          isPaused: false,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          tagline: true,
          logoUrl: true,
          coverUrl: true,
          rating: true,
          reviewCount: true,
          isOfficial: true,
          createdAt: true,
        },
      }),
      this.prisma.product.groupBy({
        by: ["storeId"],
        where: { status: ProductStatus.ACTIVE },
        _count: { id: true },
        _sum: { soldCount: true },
      }),
    ]);

    const statsMap = new Map(
      productStats.map((stat) => [
        stat.storeId,
        {
          productCount: stat._count.id,
          totalSold: stat._sum.soldCount ?? 0,
        },
      ])
    );

    const mapped = stores.map((store) => {
      const stats = statsMap.get(store.id);
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        tagline: store.tagline,
        logoUrl: store.logoUrl,
        coverUrl: store.coverUrl,
        rating: store.rating,
        reviewCount: store.reviewCount,
        productCount: stats?.productCount ?? 0,
        totalSold: stats?.totalSold ?? 0,
        isOfficial: store.isOfficial,
        createdAt: store.createdAt,
      };
    });

    const sortByRank = (
      a: (typeof mapped)[number],
      b: (typeof mapped)[number]
    ) =>
      b.totalSold - a.totalSold ||
      b.rating - a.rating ||
      b.productCount - a.productCount ||
      a.createdAt.getTime() - b.createdAt.getTime();

    const stripMeta = (
      store: (typeof mapped)[number]
    ): PublicShowcaseStore => ({
      id: store.id,
      name: store.name,
      slug: store.slug,
      tagline: store.tagline,
      logoUrl: store.logoUrl,
      coverUrl: store.coverUrl,
      rating: store.rating,
      reviewCount: store.reviewCount,
      productCount: store.productCount,
      totalSold: store.totalSold,
      isOfficial: store.isOfficial,
    });

    const officialStores = mapped
      .filter((s) => s.isOfficial)
      .sort(sortByRank)
      .slice(0, 8)
      .map(stripMeta);

    const bestSellerStores = mapped
      .filter((s) => !s.isOfficial && s.productCount > 0)
      .sort(sortByRank)
      .slice(0, 6)
      .map(stripMeta);

    return { officialStores, bestSellerStores };
  }

  async getPublicStoreBySlug(slug: string): Promise<PublicStore> {
    const store = await this.prisma.store.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            products: { where: { status: ProductStatus.ACTIVE } },
          },
        },
      },
    });
    if (!store || store.status !== StoreStatus.APPROVED || store.isPaused) {
      throw new NotFoundException("Store not found.");
    }

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      tagline: store.tagline,
      logoUrl: store.logoUrl,
      coverUrl: store.coverUrl,
      address: store.address,
      city: store.city,
      phone: store.phone,
      businessHours: store.businessHours,
      rating: store.rating,
      reviewCount: store.reviewCount,
      productCount: store._count.products,
      verified: store.status === StoreStatus.APPROVED,
      isOfficial: store.isOfficial,
      createdAt: store.createdAt,
    };
  }

  private async ensureStoreForSeller(userId: string): Promise<Store> {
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

  private normalizeOptional(value: string | undefined): string | null {
    if (value === undefined) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  private toSafeStore(store: Store): SafeStore {
    return {
      id: store.id,
      userId: store.userId,
      name: store.name,
      slug: store.slug,
      tagline: store.tagline,
      logoUrl: store.logoUrl,
      coverUrl: store.coverUrl,
      address: store.address,
      city: store.city,
      phone: store.phone,
      email: store.email,
      businessHours: store.businessHours,
      status: store.status,
      rejectionReason: store.rejectionReason,
      approvedAt: store.approvedAt,
      suspendedAt: store.suspendedAt,
      isPaused: store.isPaused,
      pausedAt: store.pausedAt,
      isOfficial: store.isOfficial,
      commissionRate: store.commissionRate,
      rating: store.rating,
      reviewCount: store.reviewCount,
      createdAt: store.createdAt,
      updatedAt: store.updatedAt,
    };
  }
}
