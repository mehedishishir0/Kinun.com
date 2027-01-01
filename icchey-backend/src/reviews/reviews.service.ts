import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { NotificationType, OrderStatus, Prisma } from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { UploadService } from "../upload/upload.service";
import type { CreateReviewDto, UpdateReviewDto } from "./dto/review.dto";

export interface ReviewImage {
  url: string;
  publicId?: string;
}

function parseReviewImages(value: Prisma.JsonValue): ReviewImage[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as { url?: unknown; publicId?: unknown };
      if (typeof obj.url !== "string" || !obj.url.trim()) return null;
      return {
        url: obj.url.trim(),
        ...(typeof obj.publicId === "string" && obj.publicId.trim()
          ? { publicId: obj.publicId.trim() }
          : {}),
      };
    })
    .filter((item): item is ReviewImage => item !== null)
    .slice(0, 4);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CU";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
    private readonly notifications: NotificationsService
  ) {}

  private async recalculateRatings(productId: string, storeId: string) {
    const [productAgg, storeAgg] = await Promise.all([
      this.prisma.review.aggregate({
        where: { productId },
        _avg: { rating: true },
        _count: { id: true },
      }),
      this.prisma.review.aggregate({
        where: { storeId },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    await Promise.all([
      this.prisma.product.update({
        where: { id: productId },
        data: {
          rating: Number((productAgg._avg.rating ?? 0).toFixed(2)),
          reviewCount: productAgg._count.id,
        },
      }),
      this.prisma.store.update({
        where: { id: storeId },
        data: {
          rating: Number((storeAgg._avg.rating ?? 0).toFixed(2)),
          reviewCount: storeAgg._count.id,
        },
      }),
    ]);
  }

  // ==================== CUSTOMER DASHBOARD (/account/reviews) ====================

  async listCustomerReviewsAndPending(userId: string) {
    const [pendingItems, submitted] = await Promise.all([
      this.prisma.orderItem.findMany({
        where: {
          order: {
            userId,
            status: OrderStatus.COMPLETED,
          },
          review: null,
        },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              updatedAt: true,
              store: { select: { name: true, userId: true } },
            },
          },
        },
        orderBy: { order: { updatedAt: "desc" } },
      }),
      this.prisma.review.findMany({
        where: { userId },
        include: {
          product: {
            select: {
              title: true,
              slug: true,
              images: {
                orderBy: { sortOrder: "asc" },
                take: 1,
                select: { url: true },
              },
            },
          },
          store: { select: { name: true, userId: true } },
          orderItem: {
            select: {
              image: true,
              title: true,
              slug: true,
              order: { select: { orderNumber: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return {
      pending: pendingItems.map((item) => ({
        orderItemId: item.id,
        orderNumber: item.order.orderNumber,
        productId: item.productId,
        productSlug: item.slug,
        productTitle: item.title,
        productImage: item.image,
        sellerName: item.order.store.name,
        deliveredAt: item.order.updatedAt.toISOString(),
      })),
      reviews: submitted.map((r) => ({
        id: r.id,
        orderItemId: r.orderItemId,
        orderNumber: r.orderItem.order.orderNumber,
        productId: r.productId,
        productSlug: r.product.slug || r.orderItem.slug,
        productTitle: r.product.title || r.orderItem.title,
        productImage: r.product.images[0]?.url || r.orderItem.image || "",
        sellerName: r.store.name,
        rating: r.rating,
        comment: r.comment,
        images: parseReviewImages(r.images),
        sellerReply: r.sellerReply,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async createReview(userId: string, dto: CreateReviewDto) {
    const comment = dto.comment.trim();
    if (!comment) {
      throw new BadRequestException("Review comment cannot be empty.");
    }

    const orderItem = await this.prisma.orderItem.findUnique({
      where: { id: dto.orderItemId },
      include: {
        order: true,
        review: { select: { id: true } },
      },
    });

    if (!orderItem || orderItem.order.userId !== userId) {
      throw new NotFoundException("Purchased item not found.");
    }
    if (orderItem.order.status !== OrderStatus.COMPLETED) {
      throw new BadRequestException(
        "You can review this product only after delivery is completed."
      );
    }
    if (orderItem.review) {
      throw new BadRequestException(
        "You have already submitted a review for this item."
      );
    }

    const cleanImages = (dto.images ?? [])
      .filter((img) => img.url?.trim())
      .slice(0, 4)
      .map((img) => ({
        url: img.url.trim(),
        ...(img.publicId?.trim() ? { publicId: img.publicId.trim() } : {}),
      }));

    const created = await this.prisma.review.create({
      data: {
        userId,
        productId: orderItem.productId,
        storeId: orderItem.order.storeId,
        orderItemId: orderItem.id,
        rating: dto.rating,
        comment,
        images: cleanImages,
      },
      include: {
        store: { select: { name: true, userId: true } },
        product: {
          select: {
            title: true,
            slug: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
          },
        },
        orderItem: {
          select: {
            image: true,
            title: true,
            slug: true,
            order: { select: { orderNumber: true } },
          },
        },
      },
    });

    await this.recalculateRatings(created.productId, created.storeId);

    this.notifications.notifyUser({
      userId: created.store.userId,
      type: NotificationType.REVIEW,
      title: `New ${created.rating}-star review on ${created.product.title || created.orderItem.title}`,
      body: created.comment ? created.comment.slice(0, 120) : undefined,
      href: "/reviews",
    });

    return {
      review: {
        id: created.id,
        orderItemId: created.orderItemId,
        orderNumber: created.orderItem.order.orderNumber,
        productId: created.productId,
        productSlug: created.product.slug || created.orderItem.slug,
        productTitle: created.product.title || created.orderItem.title,
        productImage:
          created.product.images[0]?.url || created.orderItem.image || "",
        sellerName: created.store.name,
        rating: created.rating,
        comment: created.comment,
        images: parseReviewImages(created.images),
        sellerReply: created.sellerReply,
        createdAt: created.createdAt.toISOString(),
      },
    };
  }

  async updateReview(userId: string, id: string, dto: UpdateReviewDto) {
    const existing = await this.prisma.review.findFirst({
      where: { id, userId },
    });
    if (!existing) throw new NotFoundException("Review not found.");

    const oldImages = parseReviewImages(existing.images);
    let nextImages = oldImages;
    const removedPublicIds: string[] = [];

    if (dto.images !== undefined) {
      nextImages = dto.images
        .filter((img) => img.url?.trim())
        .slice(0, 4)
        .map((img) => ({
          url: img.url.trim(),
          ...(img.publicId?.trim() ? { publicId: img.publicId.trim() } : {}),
        }));
      const nextUrlSet = new Set(nextImages.map((i) => i.url));
      for (const old of oldImages) {
        if (old.publicId && !nextUrlSet.has(old.url)) {
          removedPublicIds.push(old.publicId);
        }
      }
    }

    const updated = await this.prisma.review.update({
      where: { id: existing.id },
      data: {
        ...(dto.rating !== undefined ? { rating: dto.rating } : {}),
        ...(dto.comment !== undefined ? { comment: dto.comment.trim() } : {}),
        ...(dto.images !== undefined
          ? { images: nextImages as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });

    for (const publicId of removedPublicIds) {
      await this.uploadService.deleteImage(publicId);
    }

    await this.recalculateRatings(existing.productId, existing.storeId);

    return {
      review: {
        id: updated.id,
        rating: updated.rating,
        comment: updated.comment,
        images: parseReviewImages(updated.images),
      },
    };
  }

  async deleteReview(userId: string, id: string) {
    const existing = await this.prisma.review.findFirst({
      where: { id, userId },
    });
    if (!existing) throw new NotFoundException("Review not found.");

    const oldImages = parseReviewImages(existing.images);
    await this.prisma.review.delete({ where: { id: existing.id } });

    for (const img of oldImages) {
      await this.uploadService.deleteImage(img.publicId);
    }

    await this.recalculateRatings(existing.productId, existing.storeId);
    return { deleted: true, id };
  }

  // ==================== PUBLIC PRODUCT REVIEWS ====================

  async getProductReviews(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug: slug.trim() },
      select: { id: true, rating: true, reviewCount: true },
    });
    if (!product) {
      throw new NotFoundException("Product not found.");
    }

    const rows = await this.prisma.review.findMany({
      where: { productId: product.id },
      include: {
        user: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const total = rows.length;
    const starCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of rows) {
      const s = Math.max(1, Math.min(5, r.rating));
      starCounts[s] = (starCounts[s] ?? 0) + 1;
    }

    const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      percentage: total > 0 ? Math.round((starCounts[stars] / total) * 100) : 0,
    }));

    return {
      rating: total > 0 ? product.rating.toFixed(1) : "0.0",
      reviewCount: total,
      ratingBreakdown,
      reviews: rows.map((r, idx) => {
        const author =
          `${r.user.firstName} ${r.user.lastName}`.trim() || "Verified Buyer";
        return {
          id: r.id,
          author,
          initials: getInitials(author),
          date: r.createdAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          rating: r.rating,
          comment: r.comment,
          images: parseReviewImages(r.images).map((img) => img.url),
          helpfulCount: r.helpfulCount,
          sellerReply: r.sellerReply ?? undefined,
          avatarTone: idx % 2 === 0 ? ("primary" as const) : ("accent" as const),
        };
      }),
    };
  }

  async markHelpful(reviewId: string) {
    await this.prisma.review
      .update({
        where: { id: reviewId },
        data: { helpfulCount: { increment: 1 } },
      })
      .catch(() => undefined);
    return { ok: true };
  }

  // ==================== SELLER REVIEWS (VIEW + ONE-TIME REPLY) ====================

  async listSellerReviews(userId: string) {
    const store = await this.prisma.store.findUnique({ where: { userId } });
    if (!store) return { reviews: [] };

    const rows = await this.prisma.review.findMany({
      where: { storeId: store.id },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        product: {
          select: {
            id: true,
            title: true,
            slug: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
          },
        },
        orderItem: {
          select: {
            image: true,
            title: true,
            variants: true,
            order: { select: { orderNumber: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return {
      reviews: rows.map((r) => {
        const customer =
          `${r.user.firstName} ${r.user.lastName}`.trim() || "Customer";
        return {
          id: r.id,
          productTitle: r.product.title || r.orderItem.title,
          productSlug: r.product.slug,
          productImage: r.product.images[0]?.url || r.orderItem.image || "",
          orderRef: r.orderItem.order.orderNumber,
          customer,
          customerAvatarUrl: r.user.avatarUrl,
          initials: getInitials(customer),
          rating: r.rating,
          comment: r.comment,
          images: parseReviewImages(r.images).map((img) => img.url),
          helpfulCount: r.helpfulCount,
          reply: r.sellerReply,
          createdAt: r.createdAt.toISOString(),
        };
      }),
    };
  }

  async replyToReview(userId: string, reviewId: string, rawReply: string) {
    const reply = rawReply.trim();
    if (!reply) {
      throw new BadRequestException("Reply cannot be empty.");
    }

    const store = await this.prisma.store.findUnique({ where: { userId } });
    if (!store) throw new NotFoundException("Store not found.");

    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, storeId: store.id },
    });
    if (!review) {
      throw new NotFoundException("Review not found for your store.");
    }
    if (review.sellerReply) {
      throw new BadRequestException(
        "You have already replied to this review. Only one reply is allowed."
      );
    }

    const updated = await this.prisma.review.update({
      where: { id: review.id },
      data: { sellerReply: reply },
    });

    this.notifications.notifyUser({
      userId: review.userId,
      type: NotificationType.REVIEW,
      title: `${store.name} replied to your review`,
      body: reply.slice(0, 120),
      href: "/account/reviews",
    });

    return {
      id: updated.id,
      reply: updated.sellerReply,
    };
  }

  // ==================== ADMIN REVIEWS (ALL + FULL DETAILS + DELETE) ====================

  async listAdminReviews() {
    const rows = await this.prisma.review.findMany({
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            isVerified: true,
          },
        },
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            rating: true,
            reviewCount: true,
          },
        },
        product: {
          select: {
            id: true,
            title: true,
            slug: true,
            rating: true,
            reviewCount: true,
            brand: true,
            images: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { url: true },
            },
          },
        },
        orderItem: {
          select: {
            image: true,
            title: true,
            unitPrice: true,
            qty: true,
            variants: true,
            order: {
              select: {
                orderNumber: true,
                createdAt: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    return {
      reviews: rows.map((r) => {
        const customerName =
          `${r.user.firstName} ${r.user.lastName}`.trim() || "Customer";
        const variants =
          r.orderItem.variants &&
          typeof r.orderItem.variants === "object" &&
          !Array.isArray(r.orderItem.variants)
            ? Object.fromEntries(
                Object.entries(
                  r.orderItem.variants as Record<string, unknown>
                ).map(([k, v]) => [k, String(v ?? "")])
              )
            : {};

        return {
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          images: parseReviewImages(r.images).map((img) => img.url),
          helpfulCount: r.helpfulCount,
          sellerReply: r.sellerReply,
          createdAt: r.createdAt.toISOString(),
          orderNumber: r.orderItem.order.orderNumber,
          orderDate: r.orderItem.order.createdAt.toISOString(),
          customer: {
            id: r.user.id,
            name: customerName,
            initials: getInitials(customerName),
            email: r.user.email,
            phone: r.user.phone,
            avatarUrl: r.user.avatarUrl,
            isVerified: r.user.isVerified,
          },
          seller: {
            id: r.store.id,
            name: r.store.name,
            slug: r.store.slug,
            logoUrl: r.store.logoUrl,
            rating: Number(r.store.rating.toFixed(1)),
            reviewCount: r.store.reviewCount,
          },
          product: {
            id: r.product.id,
            title: r.product.title || r.orderItem.title,
            slug: r.product.slug,
            brand: r.product.brand,
            image: r.product.images[0]?.url || r.orderItem.image || "",
            rating: Number(r.product.rating.toFixed(1)),
            reviewCount: r.product.reviewCount,
            purchasedPrice: r.orderItem.unitPrice,
            purchasedQty: r.orderItem.qty,
            variants,
          },
        };
      }),
    };
  }

  async deleteAdminReview(reviewId: string) {
    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });
    if (!existing) throw new NotFoundException("Review not found.");

    const oldImages = parseReviewImages(existing.images);
    await this.prisma.review.delete({ where: { id: existing.id } });

    for (const img of oldImages) {
      await this.uploadService.deleteImage(img.publicId);
    }

    await this.recalculateRatings(existing.productId, existing.storeId);
    return { deleted: true, id: reviewId };
  }
}
