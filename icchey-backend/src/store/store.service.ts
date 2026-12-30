import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ProductStatus, Role, StoreStatus, type Store } from "@prisma/client";
import { generateUniqueStoreSlug } from "../common/utils/slug.util";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  type UploadedImageFile,
  UploadService,
} from "../upload/upload.service";
import type { UpdateSellerStatusDto } from "./dto/update-seller-status.dto";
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
  createdAt: Date;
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
    private readonly mailService: MailService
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
    }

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
      rating: store.rating,
      reviewCount: store.reviewCount,
      createdAt: store.createdAt,
      updatedAt: store.updatedAt,
    };
  }
}
