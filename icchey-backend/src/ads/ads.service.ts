import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import {
  BannerStatus,
  NotificationType,
  Prisma,
  SellerHeroAdStatus,
  SellerSubscriptionStatus,
  StoreStatus,
  SubscriptionTierTone,
} from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { UploadService } from "../upload/upload.service";
import { BkashService } from "./bkash.service";
import type {
  CreateHeroBannerDto,
  CreateSellerHeroAdDto,
  ResubmitSellerHeroAdDto,
  UpsertSubscriptionPlanDto,
} from "./dto/ads.dto";

export interface PublicHeroSlide {
  id: string;
  source: "ADMIN" | "SELLER";
  imageUrl: string;
  targetUrl: string;
  alt: string;
  storeName: string | null;
}

const DEFAULT_PLANS = [
  {
    name: "Starter Plan",
    tierLabel: "Basic",
    tierTone: SubscriptionTierTone.neutral,
    dailyAds: 1,
    dailyRate: 30,
    features: [
      "Post 1 Hero Ad per day",
      "Homepage Hero Banner slot",
      "Custom days (e.g. 5 days = ৳150)",
    ],
    sortOrder: 0,
  },
  {
    name: "Growth Premium",
    tierLabel: "Popular",
    tierTone: SubscriptionTierTone.primary,
    dailyAds: 3,
    dailyRate: 50,
    features: [
      "Post up to 3 Hero Ads per day",
      "Priority Homepage rotation",
      "Custom days (e.g. 5 days = ৳250)",
    ],
    sortOrder: 1,
  },
  {
    name: "Pro Premium",
    tierLabel: "Premium Max",
    tierTone: SubscriptionTierTone.accent,
    dailyAds: 5,
    dailyRate: 70,
    features: [
      "Post up to 5 Hero Ads per day",
      "Top Hero Slot + Flash Tag",
      "Custom days (e.g. 5 days = ৳350)",
    ],
    sortOrder: 2,
  },
];

const HERO_CACHE_TTL_MS = 15_000;

function sanitizeTargetUrl(raw: string): string {
  const value = raw.trim();
  if (!value) {
    throw new BadRequestException("Target link URL is required.");
  }
  if (
    value.startsWith("/") ||
    value.startsWith("https://") ||
    value.startsWith("http://")
  ) {
    return value;
  }
  throw new BadRequestException(
    "Target link must start with '/', 'https://', or 'http://'."
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function parseFeaturesJson(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

function parsePreferredStartDate(raw?: string): Date | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const parsed = match
    ? new Date(
        Date.UTC(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          0,
          0,
          0,
          0
        )
      )
    : new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException("Please select a valid start date.");
  }

  // Allow up to 24h buffer for timezone offsets (e.g. Asia/Dhaka UTC+6)
  const earliestAllowed = startOfTodayUtc().getTime() - 24 * 60 * 60 * 1000;
  if (parsed.getTime() < earliestAllowed) {
    throw new BadRequestException("Start date cannot be in the past.");
  }

  return parsed;
}

export interface BkashCompletionResult {
  outcome: "success" | "failed" | "cancelled" | "refunded";
  message?: string;
  subscription: ReturnType<AdsService["mapSubscriptionForClient"]>;
}

@Injectable()
export class AdsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AdsService.name);
  private publicHeroCache: { slides: PublicHeroSlide[]; expiresAt: number } | null =
    null;
  private readonly bkashExecuteLocks = new Map<
    string,
    Promise<BkashCompletionResult>
  >();

  private expiryReminderTimer: ReturnType<typeof setInterval> | null = null;
  private expiryStartupTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
    private readonly bkashService: BkashService,
    private readonly notifications: NotificationsService
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const count = await this.prisma.subscriptionPlan.count();
      if (count === 0) {
        await this.prisma.subscriptionPlan.createMany({
          data: DEFAULT_PLANS.map((plan) => ({
            ...plan,
            features: plan.features,
            isActive: true,
          })),
        });
      }
    } catch (err) {
      this.logger.warn(
        `Could not check/seed default subscription plans: ${(err as Error)?.message}`
      );
    }

    // Check expiring subscriptions & hero ads every 30 minutes (24h warning)
    this.expiryStartupTimer = setTimeout(() => {
      void this.sendExpiringReminders();
    }, 15_000);
    this.expiryStartupTimer.unref?.();

    this.expiryReminderTimer = setInterval(() => {
      void this.sendExpiringReminders();
    }, 30 * 60 * 1000);
    this.expiryReminderTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.expiryStartupTimer) clearTimeout(this.expiryStartupTimer);
    if (this.expiryReminderTimer) clearInterval(this.expiryReminderTimer);
  }

  private async sendExpiringReminders(): Promise<void> {
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const dedupeSince = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const formatDhaka = (date: Date) =>
      date.toLocaleString("en-US", {
        timeZone: "Asia/Dhaka",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });

    try {
      const [expiringSubs, expiringAds] = await Promise.all([
        this.prisma.sellerSubscription.findMany({
          where: {
            status: SellerSubscriptionStatus.ACTIVE,
            expiresAt: { gt: now, lte: in24h },
          },
          select: {
            id: true,
            planName: true,
            expiresAt: true,
            store: { select: { userId: true } },
          },
        }),
        this.prisma.sellerHeroAd.findMany({
          where: {
            status: SellerHeroAdStatus.LIVE,
            expiresAt: { gt: now, lte: in24h },
          },
          select: {
            id: true,
            expiresAt: true,
            store: { select: { userId: true } },
          },
        }),
      ]);

      for (const sub of expiringSubs) {
        if (!sub.expiresAt) continue;
        const endLabel = formatDhaka(sub.expiresAt);
        const title = `Ad subscription "${sub.planName}" ends soon`;
        const alreadySent = await this.prisma.notification.findFirst({
          where: {
            userId: sub.store.userId,
            type: NotificationType.SUBSCRIPTION,
            title,
            createdAt: { gte: dedupeSince },
          },
          select: { id: true },
        });
        if (!alreadySent) {
          this.notifications.notifyUser({
            userId: sub.store.userId,
            type: NotificationType.SUBSCRIPTION,
            title,
            body: `Your subscription will expire on ${endLabel}. Renew early to keep your ads running.`,
            href: "/subscription",
          });
        }
      }

      for (const ad of expiringAds) {
        if (!ad.expiresAt) continue;
        const endLabel = formatDhaka(ad.expiresAt);
        const title = `Your Hero Ad ends on ${endLabel}`;
        const alreadySent = await this.prisma.notification.findFirst({
          where: {
            userId: ad.store.userId,
            type: NotificationType.AD,
            title,
            createdAt: { gte: dedupeSince },
          },
          select: { id: true },
        });
        if (!alreadySent) {
          this.notifications.notifyUser({
            userId: ad.store.userId,
            type: NotificationType.AD,
            title,
            body: `Your active homepage ad will end at ${endLabel}. Submit a new ad to stay featured.`,
            href: "/hero-ads",
          });
        }
      }
    } catch (err) {
      this.logger.warn(
        `Expiry reminder job failed: ${(err as Error)?.message}`
      );
    }
  }

  private invalidatePublicHeroCache(): void {
    this.publicHeroCache = null;
  }

  // ==================== PUBLIC WEBSITE HERO ====================

  async getPublicHeroSlides(): Promise<{ slides: PublicHeroSlide[] }> {
    const now = Date.now();
    if (this.publicHeroCache && this.publicHeroCache.expiresAt > now) {
      return { slides: this.publicHeroCache.slides };
    }

    const nowDate = new Date();
    const [adminBanners, sellerAds] = await Promise.all([
      this.prisma.heroBanner.findMany({
        where: { status: BannerStatus.LIVE },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        take: 10,
      }),
      this.prisma.sellerHeroAd.findMany({
        where: {
          status: SellerHeroAdStatus.LIVE,
          subscription: {
            status: SellerSubscriptionStatus.ACTIVE,
            expiresAt: { gt: nowDate },
          },
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: nowDate } }] },
            { OR: [{ expiresAt: null }, { expiresAt: { gt: nowDate } }] },
          ],
        },
        include: {
          store: { select: { name: true } },
        },
        orderBy: [{ startsAt: "desc" }, { approvedAt: "desc" }, { createdAt: "desc" }],
        take: 10,
      }),
    ]);

    const slides: PublicHeroSlide[] = [
      ...adminBanners.map((banner) => ({
        id: `admin-${banner.id}`,
        source: "ADMIN" as const,
        imageUrl: banner.imageUrl,
        targetUrl: banner.targetUrl,
        alt: banner.altText || "Featured promotion banner",
        storeName: null,
      })),
      ...sellerAds.map((ad) => ({
        id: `seller-${ad.id}`,
        source: "SELLER" as const,
        imageUrl: ad.imageUrl,
        targetUrl: ad.targetUrl,
        alt: `${ad.store.name} featured banner`,
        storeName: ad.store.name,
      })),
    ];

    this.publicHeroCache = {
      slides,
      expiresAt: now + HERO_CACHE_TTL_MS,
    };

    return { slides };
  }

  async trackHeroAdClick(adId: string): Promise<{ ok: boolean }> {
    const rawId = adId.replace(/^seller-/, "").trim();
    if (!rawId) return { ok: false };
    await this.prisma.sellerHeroAd
      .update({
        where: { id: rawId },
        data: { clicks: { increment: 1 } },
      })
      .catch(() => undefined);
    return { ok: true };
  }

  // ==================== ADMIN BANNERS (/banners) ====================

  async listAdminBanners() {
    const rows = await this.prisma.heroBanner.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return {
      banners: rows.map((row) => ({
        id: row.id,
        imageUrl: row.imageUrl,
        publicId: row.publicId,
        targetUrl: row.targetUrl,
        altText: row.altText,
        status: row.status,
        sortOrder: row.sortOrder,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async createAdminBanner(dto: CreateHeroBannerDto) {
    const targetUrl = sanitizeTargetUrl(dto.targetUrl);
    const agg = await this.prisma.heroBanner.aggregate({
      _min: { sortOrder: true },
    });
    const nextOrder = (agg._min.sortOrder ?? 1) - 1;

    const created = await this.prisma.heroBanner.create({
      data: {
        imageUrl: dto.imageUrl.trim(),
        publicId: dto.publicId?.trim() || null,
        targetUrl,
        altText: dto.altText?.trim() || null,
        status: BannerStatus.LIVE,
        sortOrder: nextOrder,
      },
    });
    this.invalidatePublicHeroCache();

    return {
      banner: {
        id: created.id,
        imageUrl: created.imageUrl,
        publicId: created.publicId,
        targetUrl: created.targetUrl,
        altText: created.altText,
        status: created.status,
        sortOrder: created.sortOrder,
        createdAt: created.createdAt.toISOString(),
      },
    };
  }

  async updateAdminBannerStatus(id: string, status: BannerStatus) {
    const existing = await this.prisma.heroBanner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Banner not found.");

    const updated = await this.prisma.heroBanner.update({
      where: { id },
      data: { status },
    });
    this.invalidatePublicHeroCache();

    return {
      banner: {
        id: updated.id,
        imageUrl: updated.imageUrl,
        publicId: updated.publicId,
        targetUrl: updated.targetUrl,
        altText: updated.altText,
        status: updated.status,
        sortOrder: updated.sortOrder,
        createdAt: updated.createdAt.toISOString(),
      },
    };
  }

  async reorderAdminBanners(ids: string[]) {
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.heroBanner.updateMany({
          where: { id },
          data: { sortOrder: index },
        })
      )
    );
    this.invalidatePublicHeroCache();
    return this.listAdminBanners();
  }

  async deleteAdminBanner(id: string) {
    const existing = await this.prisma.heroBanner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Banner not found.");

    await this.prisma.heroBanner.delete({ where: { id } });
    await this.uploadService.deleteImage(existing.publicId);
    this.invalidatePublicHeroCache();
    return { deleted: true, id };
  }

  // ==================== SUBSCRIPTION PLANS ====================

  async listPlans(onlyActive = false) {
    const rows = await this.prisma.subscriptionPlan.findMany({
      where: onlyActive ? { isActive: true } : undefined,
      include: {
        _count: {
          select: {
            subscriptions: {
              where: {
                status: SellerSubscriptionStatus.ACTIVE,
                expiresAt: { gt: new Date() },
              },
            },
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { dailyRate: "asc" }],
    });

    return {
      plans: rows.map((row) => ({
        id: row.id,
        name: row.name,
        tierLabel: row.tierLabel,
        tierTone: row.tierTone,
        dailyAds: row.dailyAds,
        dailyRate: row.dailyRate,
        features: parseFeaturesJson(row.features),
        active: row.isActive,
        activeSubscribers: row._count.subscriptions,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async createPlan(dto: UpsertSubscriptionPlanDto) {
    const cleanFeatures = dto.features.map((f) => f.trim()).filter(Boolean);
    if (cleanFeatures.length === 0) {
      throw new BadRequestException("Add at least one feature line.");
    }
    const count = await this.prisma.subscriptionPlan.count();
    const row = await this.prisma.subscriptionPlan.create({
      data: {
        name: dto.name.trim(),
        tierLabel: dto.tierLabel.trim(),
        tierTone: dto.tierTone,
        dailyAds: dto.dailyAds,
        dailyRate: dto.dailyRate,
        features: cleanFeatures,
        isActive: dto.isActive ?? true,
        sortOrder: count,
      },
    });

    return {
      plan: {
        id: row.id,
        name: row.name,
        tierLabel: row.tierLabel,
        tierTone: row.tierTone,
        dailyAds: row.dailyAds,
        dailyRate: row.dailyRate,
        features: parseFeaturesJson(row.features),
        active: row.isActive,
        activeSubscribers: 0,
        createdAt: row.createdAt.toISOString(),
      },
    };
  }

  async updatePlan(id: string, dto: UpsertSubscriptionPlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("Subscription plan not found.");

    const cleanFeatures = dto.features.map((f) => f.trim()).filter(Boolean);
    if (cleanFeatures.length === 0) {
      throw new BadRequestException("Add at least one feature line.");
    }

    const row = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        tierLabel: dto.tierLabel.trim(),
        tierTone: dto.tierTone,
        dailyAds: dto.dailyAds,
        dailyRate: dto.dailyRate,
        features: cleanFeatures,
        ...(typeof dto.isActive === "boolean"
          ? { isActive: dto.isActive }
          : {}),
      },
      include: {
        _count: {
          select: {
            subscriptions: {
              where: {
                status: SellerSubscriptionStatus.ACTIVE,
                expiresAt: { gt: new Date() },
              },
            },
          },
        },
      },
    });

    return {
      plan: {
        id: row.id,
        name: row.name,
        tierLabel: row.tierLabel,
        tierTone: row.tierTone,
        dailyAds: row.dailyAds,
        dailyRate: row.dailyRate,
        features: parseFeaturesJson(row.features),
        active: row.isActive,
        activeSubscribers: row._count.subscriptions,
        createdAt: row.createdAt.toISOString(),
      },
    };
  }

  async togglePlanActive(id: string, isActive: boolean) {
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("Subscription plan not found.");

    const updated = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: { isActive },
    });
    return { id: updated.id, active: updated.isActive };
  }

  async deletePlan(id: string) {
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
      include: { _count: { select: { subscriptions: true } } },
    });
    if (!existing) throw new NotFoundException("Subscription plan not found.");
    if (existing._count.subscriptions > 0) {
      throw new BadRequestException(
        "This plan already has subscriber records. Pause it instead of deleting."
      );
    }

    await this.prisma.subscriptionPlan.delete({ where: { id } });
    return { deleted: true, id };
  }

  // ==================== SELLER SUBSCRIPTIONS + bKash ====================

  private async requireSellerStore(userId: string) {
    const store = await this.prisma.store.findUnique({
      where: { userId },
      include: { user: { select: { firstName: true, lastName: true, phone: true } } },
    });
    if (!store) {
      throw new NotFoundException("Please set up your store profile first.");
    }
    return store;
  }

  private mapSubscriptionForClient(sub: {
    id: string;
    planId: string;
    planName: string;
    dailyAds: number;
    dailyRate: number;
    durationDays: number;
    totalAmount: number;
    status: SellerSubscriptionStatus;
    paymentMethod: string;
    invoiceNumber: string;
    bkashPaymentId: string | null;
    bkashTrxId: string | null;
    payerMsisdn: string | null;
    refundTrxId: string | null;
    refundedAmount: number | null;
    refundReason: string | null;
    refundedAt: Date | null;
    startAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
  }) {
    const nowMs = Date.now();
    const isExpired =
      sub.status === SellerSubscriptionStatus.ACTIVE &&
      sub.expiresAt !== null &&
      sub.expiresAt.getTime() <= nowMs;
    const daysRemaining =
      sub.expiresAt && !isExpired && sub.status === SellerSubscriptionStatus.ACTIVE
        ? Math.max(
            0,
            Math.ceil((sub.expiresAt.getTime() - nowMs) / (24 * 60 * 60 * 1000))
          )
        : 0;

    return {
      id: sub.id,
      planId: sub.planId,
      planName: sub.planName,
      dailyAds: sub.dailyAds,
      dailyRate: sub.dailyRate,
      durationDays: sub.durationDays,
      totalAmount: sub.totalAmount,
      status: isExpired ? SellerSubscriptionStatus.EXPIRED : sub.status,
      paymentMethod: sub.paymentMethod,
      invoiceNumber: sub.invoiceNumber,
      bkashPaymentId: sub.bkashPaymentId,
      bkashTrxId: sub.bkashTrxId,
      payerMsisdn: sub.payerMsisdn,
      refundTrxId: sub.refundTrxId,
      refundedAmount: sub.refundedAmount,
      refundReason: sub.refundReason,
      refundedAt: sub.refundedAt ? sub.refundedAt.toISOString() : null,
      startAt: sub.startAt ? sub.startAt.toISOString() : null,
      expiresAt: sub.expiresAt ? sub.expiresAt.toISOString() : null,
      daysRemaining,
      createdAt: sub.createdAt.toISOString(),
    };
  }

  private async ensureOfficialSubscription(storeId: string) {
    const now = new Date();
    const existing = await this.prisma.sellerSubscription.findFirst({
      where: {
        storeId,
        paymentMethod: "OFFICIAL",
        status: SellerSubscriptionStatus.ACTIVE,
        expiresAt: { gt: now },
      },
      orderBy: { expiresAt: "desc" },
    });
    if (existing) return existing;

    const firstPlan = await this.prisma.subscriptionPlan.findFirst({
      orderBy: { sortOrder: "asc" },
      select: { id: true },
    });
    if (!firstPlan) {
      throw new NotFoundException(
        "No subscription plan exists yet to link official access."
      );
    }

    const tenYearsLater = new Date(now.getTime() + 10 * 365 * 24 * 60 * 60 * 1000);
    const invoiceNumber = `ICC-OFF-${storeId.slice(-6).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

    return this.prisma.sellerSubscription.create({
      data: {
        storeId,
        planId: firstPlan.id,
        planName: "Icchey Official (Complimentary)",
        dailyAds: 999,
        dailyRate: 0,
        durationDays: 3650,
        totalAmount: 0,
        status: SellerSubscriptionStatus.ACTIVE,
        paymentMethod: "OFFICIAL",
        invoiceNumber,
        startAt: now,
        expiresAt: tenYearsLater,
      },
    });
  }

  async getSellerSubscriptionSummary(userId: string) {
    const store = await this.requireSellerStore(userId);
    const now = new Date();

    if (store.isOfficial) {
      await this.ensureOfficialSubscription(store.id);
    }

    const [activeSub, history] = await Promise.all([
      this.prisma.sellerSubscription.findFirst({
        where: {
          storeId: store.id,
          status: SellerSubscriptionStatus.ACTIVE,
          expiresAt: { gt: now },
        },
        orderBy: { expiresAt: "desc" },
      }),
      this.prisma.sellerSubscription.findMany({
        where: { storeId: store.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

    const postedToday = activeSub
      ? await this.prisma.sellerHeroAd.count({
          where: {
            storeId: store.id,
            subscriptionId: activeSub.id,
            createdAt: { gte: startOfTodayUtc() },
            status: { not: SellerHeroAdStatus.REJECTED },
          },
        })
      : 0;

    return {
      isOfficial: store.isOfficial,
      commissionRate: store.isOfficial ? 0 : (store.commissionRate ?? 5),
      storeStatus: store.status,
      activeSubscription: activeSub
        ? {
            ...this.mapSubscriptionForClient(activeSub),
            postedToday,
          }
        : null,
      history: history.map((s) => this.mapSubscriptionForClient(s)),
    };
  }

  async initiateBkashCheckout(userId: string, planId: string, days: number) {
    const store = await this.requireSellerStore(userId);
    if (store.isOfficial) {
      throw new BadRequestException(
        "Official Icchey stores have complimentary unlimited access — no payment is required."
      );
    }
    if (store.status !== StoreStatus.APPROVED) {
      throw new ForbiddenException(
        "Your store must be approved by admin before purchasing ad subscriptions."
      );
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });
    if (!plan || !plan.isActive) {
      throw new NotFoundException("Selected subscription plan is not available.");
    }

    const safeDays = Math.max(1, Math.min(365, Math.floor(days)));
    // Server always calculates amount — never trust frontend amount
    const totalAmount = Number((plan.dailyRate * safeDays).toFixed(2));
    const invoiceNumber = `ICC-AD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

    const subscription = await this.prisma.sellerSubscription.create({
      data: {
        storeId: store.id,
        planId: plan.id,
        planName: plan.name,
        dailyAds: plan.dailyAds,
        dailyRate: plan.dailyRate,
        durationDays: safeDays,
        totalAmount,
        status: SellerSubscriptionStatus.PENDING,
        paymentMethod: "bKash",
        invoiceNumber,
      },
    });

    try {
      const bkashRes = await this.bkashService.createPayment({
        amount: totalAmount,
        invoiceNumber,
        payerReference: store.phone || store.user.phone || store.id,
      });

      await this.prisma.sellerSubscription.update({
        where: { id: subscription.id },
        data: {
          bkashPaymentId: bkashRes.paymentID,
          bkashRawStatus: bkashRes.transactionStatus ?? "Initiated",
        },
      });

      return {
        subscriptionId: subscription.id,
        paymentID: bkashRes.paymentID,
        bkashURL: bkashRes.bkashURL,
        invoiceNumber,
        totalAmount,
      };
    } catch (err) {
      await this.prisma.sellerSubscription.update({
        where: { id: subscription.id },
        data: {
          status: SellerSubscriptionStatus.FAILED,
          bkashRawStatus: "CreateFailed",
        },
      });
      throw err;
    }
  }

  async completeBkashCheckout(
    userId: string,
    paymentID: string,
    callbackStatus?: string
  ): Promise<BkashCompletionResult> {
    const cleanPaymentId = paymentID.trim();
    const lockKey = `${userId}:${cleanPaymentId}`;

    // Deduplicate concurrent execute requests for the same paymentID
    // (e.g. React StrictMode double-mount, double-click, or tab refresh)
    const inFlight = this.bkashExecuteLocks.get(lockKey);
    if (inFlight) {
      return inFlight;
    }

    const work = this.executeBkashCheckoutOnce(
      userId,
      cleanPaymentId,
      callbackStatus
    ).finally(() => {
      this.bkashExecuteLocks.delete(lockKey);
    });

    this.bkashExecuteLocks.set(lockKey, work);
    return work;
  }

  private async executeBkashCheckoutOnce(
    userId: string,
    paymentID: string,
    callbackStatus?: string
  ): Promise<BkashCompletionResult> {
    const store = await this.requireSellerStore(userId);
    const subscription = await this.prisma.sellerSubscription.findUnique({
      where: { bkashPaymentId: paymentID },
    });

    if (!subscription || subscription.storeId !== store.id) {
      throw new NotFoundException("Payment session not found for your store.");
    }

    // Idempotency: already finalized in DB
    if (subscription.status === SellerSubscriptionStatus.ACTIVE) {
      return {
        outcome: "success",
        message: `${subscription.planName} is active for ${subscription.durationDays} days.`,
        subscription: this.mapSubscriptionForClient(subscription),
      };
    }
    if (subscription.status === SellerSubscriptionStatus.REFUNDED) {
      return {
        outcome: "refunded",
        message: "This subscription payment was refunded via bKash.",
        subscription: this.mapSubscriptionForClient(subscription),
      };
    }

    const normalized = (callbackStatus ?? "success").trim().toLowerCase();
    if (normalized === "cancel" || normalized === "cancelled") {
      await this.prisma.sellerSubscription.updateMany({
        where: {
          id: subscription.id,
          status: SellerSubscriptionStatus.PENDING,
        },
        data: {
          status: SellerSubscriptionStatus.CANCELLED,
          bkashRawStatus: "Cancelled",
        },
      });
      const latest = await this.prisma.sellerSubscription.findUniqueOrThrow({
        where: { id: subscription.id },
      });
      if (latest.status === SellerSubscriptionStatus.ACTIVE) {
        return {
          outcome: "success",
          message: `${latest.planName} is active for ${latest.durationDays} days.`,
          subscription: this.mapSubscriptionForClient(latest),
        };
      }
      return {
        outcome: "cancelled",
        message: "bKash payment was cancelled.",
        subscription: this.mapSubscriptionForClient(latest),
      };
    }

    if (normalized === "failure" || normalized === "failed") {
      await this.prisma.sellerSubscription.updateMany({
        where: {
          id: subscription.id,
          status: SellerSubscriptionStatus.PENDING,
        },
        data: {
          status: SellerSubscriptionStatus.FAILED,
          bkashRawStatus: "Failed",
        },
      });
      const latest = await this.prisma.sellerSubscription.findUniqueOrThrow({
        where: { id: subscription.id },
      });
      if (latest.status === SellerSubscriptionStatus.ACTIVE) {
        return {
          outcome: "success",
          message: `${latest.planName} is active for ${latest.durationDays} days.`,
          subscription: this.mapSubscriptionForClient(latest),
        };
      }
      return {
        outcome: "failed",
        message: "bKash payment failed. Please try again.",
        subscription: this.mapSubscriptionForClient(latest),
      };
    }

    // Execute server-to-server; ALWAYS verify with queryPayment if execute
    // throws or returns a non-Completed status (e.g. duplicate/timeout/2062).
    let trxID: string | undefined;
    let transactionStatus: string | undefined;
    let payerMsisdn: string | undefined;
    let paidAmountRaw: string | undefined;
    let paidCurrency: string | undefined;
    let statusMessage: string | undefined;

    try {
      const exec = await this.bkashService.executePayment(paymentID);
      trxID = exec.trxID;
      transactionStatus = exec.transactionStatus;
      payerMsisdn = exec.customerMsisdn || exec.payerAccount;
      paidAmountRaw = exec.amount;
      paidCurrency = exec.currency;
      statusMessage = exec.statusMessage;
    } catch (err) {
      this.logger.warn(
        `bKash execute error for ${paymentID}, falling back to queryPayment: ${(err as Error)?.message}`
      );
    }

    if (transactionStatus !== "Completed" || !trxID) {
      try {
        const queried = await this.bkashService.queryPayment(paymentID);
        if (queried.transactionStatus === "Completed" && queried.trxID) {
          trxID = queried.trxID;
          transactionStatus = queried.transactionStatus;
          payerMsisdn =
            queried.customerMsisdn || queried.payerAccount || payerMsisdn;
          paidAmountRaw = queried.amount ?? paidAmountRaw;
          paidCurrency = queried.currency ?? paidCurrency;
          statusMessage = queried.statusMessage ?? statusMessage;
        } else {
          statusMessage = queried.statusMessage || statusMessage;
        }
      } catch (err) {
        this.logger.warn(
          `bKash queryPayment fallback failed for ${paymentID}: ${(err as Error)?.message}`
        );
      }
    }

    // Re-check amount & currency against server DB record (production safety)
    const amountMatches =
      paidAmountRaw === undefined ||
      Math.abs(Number(paidAmountRaw) - subscription.totalAmount) < 0.01;
    const currencyMatches =
      !paidCurrency || paidCurrency.toUpperCase() === "BDT";

    if (transactionStatus === "Completed" && trxID) {
      if (!amountMatches || !currencyMatches) {
        this.logger.error(
          `bKash amount/currency mismatch for ${paymentID}: expected=${subscription.totalAmount} BDT got=${paidAmountRaw} ${paidCurrency}`
        );
        await this.prisma.sellerSubscription.updateMany({
          where: {
            id: subscription.id,
            status: SellerSubscriptionStatus.PENDING,
          },
          data: {
            status: SellerSubscriptionStatus.FAILED,
            bkashTrxId: trxID,
            bkashRawStatus: "AmountMismatch",
          },
        });
        const latest = await this.prisma.sellerSubscription.findUniqueOrThrow({
          where: { id: subscription.id },
        });
        return {
          outcome: "failed",
          message:
            "Paid amount did not match subscription price. Contact support with your TrxID.",
          subscription: this.mapSubscriptionForClient(latest),
        };
      }

      const startAt = new Date();
      const expiresAt = new Date(
        startAt.getTime() + subscription.durationDays * 24 * 60 * 60 * 1000
      );

      await this.prisma.sellerSubscription.updateMany({
        where: {
          id: subscription.id,
          status: {
            in: [
              SellerSubscriptionStatus.PENDING,
              SellerSubscriptionStatus.FAILED,
            ],
          },
        },
        data: {
          status: SellerSubscriptionStatus.ACTIVE,
          bkashTrxId: trxID,
          payerMsisdn: payerMsisdn ?? null,
          bkashRawStatus: transactionStatus,
          startAt,
          expiresAt,
        },
      });

      const latest = await this.prisma.sellerSubscription.findUniqueOrThrow({
        where: { id: subscription.id },
      });

      return {
        outcome: "success",
        message: `${latest.planName} activated for ${latest.durationDays} days.`,
        subscription: this.mapSubscriptionForClient(latest),
      };
    }

    // Never overwrite an ACTIVE or REFUNDED subscription with FAILED
    await this.prisma.sellerSubscription.updateMany({
      where: {
        id: subscription.id,
        status: SellerSubscriptionStatus.PENDING,
      },
      data: {
        status: SellerSubscriptionStatus.FAILED,
        bkashRawStatus: transactionStatus ?? "Incomplete",
      },
    });

    const latest = await this.prisma.sellerSubscription.findUniqueOrThrow({
      where: { id: subscription.id },
    });

    if (latest.status === SellerSubscriptionStatus.ACTIVE) {
      return {
        outcome: "success",
        message: `${latest.planName} activated for ${latest.durationDays} days.`,
        subscription: this.mapSubscriptionForClient(latest),
      };
    }

    return {
      outcome: "failed",
      message: statusMessage || "Payment could not be verified with bKash.",
      subscription: this.mapSubscriptionForClient(latest),
    };
  }

  // ==================== ADMIN SUBSCRIBERS (/subscribers) ====================

  async listAdminSubscribers() {
    const rows = await this.prisma.sellerSubscription.findMany({
      include: {
        store: {
          include: {
            user: {
              select: { firstName: true, lastName: true, phone: true },
            },
          },
        },
        _count: {
          select: {
            heroAds: {
              where: {
                createdAt: { gte: startOfTodayUtc() },
                status: { not: SellerHeroAdStatus.REJECTED },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    const nowMs = Date.now();
    const subscribers = rows.map((sub) => {
      const ownerName =
        `${sub.store.user.firstName} ${sub.store.user.lastName}`.trim() ||
        "Seller";
      const isExpired =
        sub.status === SellerSubscriptionStatus.ACTIVE &&
        sub.expiresAt !== null &&
        sub.expiresAt.getTime() <= nowMs;
      const daysRemaining =
        sub.expiresAt && !isExpired && sub.status === SellerSubscriptionStatus.ACTIVE
          ? Math.max(
              0,
              Math.ceil((sub.expiresAt.getTime() - nowMs) / (24 * 60 * 60 * 1000))
            )
          : 0;

      let displayStatus: string;
      if (sub.status === SellerSubscriptionStatus.REFUNDED) {
        displayStatus = "Refunded";
      } else if (sub.status === SellerSubscriptionStatus.PENDING) {
        displayStatus = "Pending";
      } else if (
        sub.status === SellerSubscriptionStatus.FAILED ||
        sub.status === SellerSubscriptionStatus.CANCELLED
      ) {
        displayStatus = "Failed";
      } else if (isExpired || sub.status === SellerSubscriptionStatus.EXPIRED) {
        displayStatus = "Expired";
      } else if (daysRemaining <= 3) {
        displayStatus = "Expiring Soon";
      } else {
        displayStatus = "Active";
      }

      return {
        id: sub.id,
        sellerId: sub.store.id,
        sellerName: sub.store.name,
        ownerName,
        initials: getInitials(sub.store.name),
        phone: sub.payerMsisdn || sub.store.phone || sub.store.user.phone || "—",
        planName: sub.planName,
        dailyAds: sub.dailyAds,
        dailyRate: sub.dailyRate,
        durationDays: sub.durationDays,
        totalPaid: sub.totalAmount,
        paymentMethod: sub.paymentMethod,
        invoiceNumber: sub.invoiceNumber,
        bkashPaymentId: sub.bkashPaymentId,
        bkashTrxId: sub.bkashTrxId,
        refundTrxId: sub.refundTrxId,
        refundedAmount: sub.refundedAmount,
        refundReason: sub.refundReason,
        refundedAt: sub.refundedAt ? sub.refundedAt.toISOString() : null,
        startDate: sub.startAt ? sub.startAt.toISOString() : null,
        endDate: sub.expiresAt ? sub.expiresAt.toISOString() : null,
        daysRemaining,
        adsUsedToday: sub._count.heroAds,
        status: displayStatus,
        rawStatus: sub.status,
        createdAt: sub.createdAt.toISOString(),
      };
    });

    return { subscribers };
  }

  // ==================== SELLER HERO ADS (/hero-ads) ====================

  async listSellerHeroAds(userId: string) {
    const store = await this.requireSellerStore(userId);
    const now = new Date();

    if (store.isOfficial) {
      await this.ensureOfficialSubscription(store.id);
    }

    const [activeSub, ads] = await Promise.all([
      this.prisma.sellerSubscription.findFirst({
        where: {
          storeId: store.id,
          status: SellerSubscriptionStatus.ACTIVE,
          expiresAt: { gt: now },
        },
        orderBy: { expiresAt: "desc" },
      }),
      this.prisma.sellerHeroAd.findMany({
        where: { storeId: store.id },
        include: {
          subscription: {
            select: {
              planName: true,
              status: true,
              refundTrxId: true,
              refundedAmount: true,
              refundedAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const postedToday = activeSub
      ? await this.prisma.sellerHeroAd.count({
          where: {
            storeId: store.id,
            subscriptionId: activeSub.id,
            createdAt: { gte: startOfTodayUtc() },
            status: { not: SellerHeroAdStatus.REJECTED },
          },
        })
      : 0;

    return {
      isOfficial: store.isOfficial,
      activeSubscription: activeSub
        ? {
            ...this.mapSubscriptionForClient(activeSub),
            postedToday,
          }
        : null,
      ads: ads.map((ad) => ({
        id: ad.id,
        imageUrl: ad.imageUrl,
        publicId: ad.publicId,
        targetUrl: ad.targetUrl,
        status: ad.status,
        rejectionReason: ad.rejectionReason,
        preferredStartDate: ad.preferredStartDate
          ? ad.preferredStartDate.toISOString()
          : null,
        startsAt: ad.startsAt ? ad.startsAt.toISOString() : null,
        approvedAt: ad.approvedAt ? ad.approvedAt.toISOString() : null,
        expiresAt: ad.expiresAt ? ad.expiresAt.toISOString() : null,
        views: ad.views,
        clicks: ad.clicks,
        planName: ad.subscription.planName,
        subscriptionStatus: ad.subscription.status,
        refundTrxId: ad.subscription.refundTrxId,
        refundedAmount: ad.subscription.refundedAmount,
        refundedAt: ad.subscription.refundedAt
          ? ad.subscription.refundedAt.toISOString()
          : null,
        createdAt: ad.createdAt.toISOString(),
      })),
    };
  }

  async createSellerHeroAd(userId: string, dto: CreateSellerHeroAdDto) {
    const store = await this.requireSellerStore(userId);
    if (!store.isOfficial && store.status !== StoreStatus.APPROVED) {
      throw new ForbiddenException("Your store is not approved yet.");
    }

    const activeSub = store.isOfficial
      ? await this.ensureOfficialSubscription(store.id)
      : await this.prisma.sellerSubscription.findFirst({
          where: {
            storeId: store.id,
            status: SellerSubscriptionStatus.ACTIVE,
            expiresAt: { gt: new Date() },
          },
          orderBy: { expiresAt: "desc" },
        });

    if (!activeSub) {
      throw new BadRequestException(
        "Please purchase an active Hero Ad subscription first."
      );
    }

    if (!store.isOfficial) {
      const postedToday = await this.prisma.sellerHeroAd.count({
        where: {
          storeId: store.id,
          subscriptionId: activeSub.id,
          createdAt: { gte: startOfTodayUtc() },
          status: { not: SellerHeroAdStatus.REJECTED },
        },
      });

      if (postedToday >= activeSub.dailyAds) {
        throw new BadRequestException(
          `Daily quota reached (${postedToday}/${activeSub.dailyAds}). Try again tomorrow or upgrade your plan.`
        );
      }
    }

    const targetUrl = sanitizeTargetUrl(dto.targetUrl);
    const preferredStartDate = parsePreferredStartDate(dto.preferredStartDate);
    const now = new Date();
    const officialEndsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const created = await this.prisma.sellerHeroAd.create({
      data: {
        storeId: store.id,
        subscriptionId: activeSub.id,
        imageUrl: dto.imageUrl.trim(),
        publicId: dto.publicId?.trim() || null,
        targetUrl,
        status: store.isOfficial
          ? SellerHeroAdStatus.LIVE
          : SellerHeroAdStatus.PENDING,
        preferredStartDate: preferredStartDate ?? startOfTodayUtc(),
        startsAt: store.isOfficial ? now : null,
        approvedAt: store.isOfficial ? now : null,
        expiresAt: store.isOfficial ? officialEndsAt : null,
      },
      include: {
        subscription: {
          select: {
            planName: true,
            status: true,
            refundTrxId: true,
            refundedAmount: true,
            refundedAt: true,
          },
        },
      },
    });

    if (store.isOfficial) {
      this.invalidatePublicHeroCache();
    } else {
      this.notifications.notifyAdmins({
        type: NotificationType.AD,
        title: `New Hero Ad submitted by ${store.name}`,
        body: "Review and approve or reject this banner.",
        href: "/hero-ads",
      });
    }

    return {
      ad: {
        id: created.id,
        imageUrl: created.imageUrl,
        publicId: created.publicId,
        targetUrl: created.targetUrl,
        status: created.status,
        rejectionReason: created.rejectionReason,
        preferredStartDate: created.preferredStartDate
          ? created.preferredStartDate.toISOString()
          : null,
        startsAt: created.startsAt ? created.startsAt.toISOString() : null,
        approvedAt: created.approvedAt ? created.approvedAt.toISOString() : null,
        expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
        views: created.views,
        clicks: created.clicks,
        planName: created.subscription.planName,
        subscriptionStatus: created.subscription.status,
        refundTrxId: created.subscription.refundTrxId,
        refundedAmount: created.subscription.refundedAmount,
        refundedAt: null,
        createdAt: created.createdAt.toISOString(),
      },
    };
  }

  async resubmitSellerHeroAd(
    userId: string,
    id: string,
    dto: ResubmitSellerHeroAdDto
  ) {
    const store = await this.requireSellerStore(userId);
    const existing = await this.prisma.sellerHeroAd.findFirst({
      where: { id, storeId: store.id },
      include: { subscription: true },
    });
    if (!existing) throw new NotFoundException("Hero ad not found.");
    if (existing.status !== SellerHeroAdStatus.REJECTED) {
      throw new BadRequestException(
        "Only rejected banners can be edited and resubmitted."
      );
    }
    if (existing.subscription.status === SellerSubscriptionStatus.REFUNDED) {
      throw new BadRequestException(
        "This subscription has been refunded. Please purchase a new plan."
      );
    }

    const targetUrl = sanitizeTargetUrl(dto.targetUrl);
    const nextImageUrl = dto.imageUrl.trim();
    const nextPublicId = dto.publicId?.trim() || null;
    const preferredStartDate =
      parsePreferredStartDate(dto.preferredStartDate) ??
      existing.preferredStartDate ??
      startOfTodayUtc();

    const oldPublicIdToDelete =
      existing.publicId &&
      nextPublicId &&
      existing.publicId !== nextPublicId
        ? existing.publicId
        : null;

    const updated = await this.prisma.sellerHeroAd.update({
      where: { id: existing.id },
      data: {
        imageUrl: nextImageUrl,
        publicId: nextPublicId ?? existing.publicId,
        targetUrl,
        preferredStartDate,
        status: SellerHeroAdStatus.PENDING,
        rejectionReason: null,
        startsAt: null,
        approvedAt: null,
        expiresAt: null,
      },
      include: {
        subscription: {
          select: {
            planName: true,
            status: true,
            refundTrxId: true,
            refundedAmount: true,
            refundedAt: true,
          },
        },
      },
    });

    if (oldPublicIdToDelete) {
      await this.uploadService.deleteImage(oldPublicIdToDelete);
    }
    this.invalidatePublicHeroCache();

    return {
      ad: {
        id: updated.id,
        imageUrl: updated.imageUrl,
        publicId: updated.publicId,
        targetUrl: updated.targetUrl,
        status: updated.status,
        rejectionReason: updated.rejectionReason,
        preferredStartDate: updated.preferredStartDate
          ? updated.preferredStartDate.toISOString()
          : null,
        startsAt: null,
        approvedAt: null,
        expiresAt: null,
        views: updated.views,
        clicks: updated.clicks,
        planName: updated.subscription.planName,
        subscriptionStatus: updated.subscription.status,
        refundTrxId: updated.subscription.refundTrxId,
        refundedAmount: updated.subscription.refundedAmount,
        refundedAt: updated.subscription.refundedAt
          ? updated.subscription.refundedAt.toISOString()
          : null,
        createdAt: updated.createdAt.toISOString(),
      },
    };
  }

  async toggleSellerHeroAdPause(userId: string, id: string) {
    const store = await this.requireSellerStore(userId);
    const ad = await this.prisma.sellerHeroAd.findFirst({
      where: { id, storeId: store.id },
    });
    if (!ad) throw new NotFoundException("Hero ad not found.");
    if (
      ad.status !== SellerHeroAdStatus.LIVE &&
      ad.status !== SellerHeroAdStatus.PAUSED
    ) {
      throw new BadRequestException(
        "Only Live or Paused banners can be toggled."
      );
    }

    const nextStatus =
      ad.status === SellerHeroAdStatus.LIVE
        ? SellerHeroAdStatus.PAUSED
        : SellerHeroAdStatus.LIVE;
    await this.prisma.sellerHeroAd.update({
      where: { id: ad.id },
      data: { status: nextStatus },
    });
    this.invalidatePublicHeroCache();

    return { id: ad.id, status: nextStatus };
  }

  async deleteSellerHeroAd(userId: string, id: string) {
    const store = await this.requireSellerStore(userId);
    const ad = await this.prisma.sellerHeroAd.findFirst({
      where: { id, storeId: store.id },
    });
    if (!ad) throw new NotFoundException("Hero ad not found.");

    await this.prisma.sellerHeroAd.delete({ where: { id: ad.id } });
    await this.uploadService.deleteImage(ad.publicId);
    this.invalidatePublicHeroCache();
    return { deleted: true, id };
  }

  // ==================== ADMIN HERO ADS + OPTION B AUTO-REFUND ====================

  async listAdminHeroAds() {
    const rows = await this.prisma.sellerHeroAd.findMany({
      include: {
        store: {
          select: { name: true, logoUrl: true, phone: true },
        },
        subscription: {
          select: {
            id: true,
            planName: true,
            durationDays: true,
            totalAmount: true,
            status: true,
            bkashPaymentId: true,
            bkashTrxId: true,
            payerMsisdn: true,
            refundTrxId: true,
            refundedAmount: true,
            refundReason: true,
            refundedAt: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const rank: Record<SellerHeroAdStatus, number> = {
      PENDING: 0,
      LIVE: 1,
      PAUSED: 2,
      REJECTED: 3,
    };

    const sorted = rows.sort(
      (a, b) =>
        rank[a.status] - rank[b.status] ||
        b.createdAt.getTime() - a.createdAt.getTime()
    );

    return {
      ads: sorted.map((ad) => ({
        id: ad.id,
        sellerName: ad.store.name,
        initials: getInitials(ad.store.name),
        storeLogoUrl: ad.store.logoUrl,
        imageUrl: ad.imageUrl,
        targetUrl: ad.targetUrl,
        status: ad.status,
        rejectionReason: ad.rejectionReason,
        preferredStartDate: ad.preferredStartDate
          ? ad.preferredStartDate.toISOString()
          : null,
        startsAt: ad.startsAt ? ad.startsAt.toISOString() : null,
        approvedAt: ad.approvedAt ? ad.approvedAt.toISOString() : null,
        expiresAt: ad.expiresAt ? ad.expiresAt.toISOString() : null,
        views: ad.views,
        clicks: ad.clicks,
        submittedAt: ad.createdAt.toISOString(),
        planName: ad.subscription.planName,
        durationDays: ad.subscription.durationDays,
        subscriptionId: ad.subscription.id,
        subscriptionStatus: ad.subscription.status,
        totalPaid: ad.subscription.totalAmount,
        bkashPaymentId: ad.subscription.bkashPaymentId,
        bkashTrxId: ad.subscription.bkashTrxId,
        payerMsisdn: ad.subscription.payerMsisdn || ad.store.phone,
        refundTrxId: ad.subscription.refundTrxId,
        refundedAmount: ad.subscription.refundedAmount,
        refundReason: ad.subscription.refundReason,
        refundedAt: ad.subscription.refundedAt
          ? ad.subscription.refundedAt.toISOString()
          : null,
      })),
    };
  }

  async approveAdminHeroAd(id: string) {
    const ad = await this.prisma.sellerHeroAd.findUnique({
      where: { id },
      include: { subscription: true },
    });
    if (!ad) throw new NotFoundException("Hero ad not found.");
    if (ad.subscription.status === SellerSubscriptionStatus.REFUNDED) {
      throw new BadRequestException(
        "This subscription has already been refunded and cannot go live."
      );
    }

    const now = new Date();
    const isFirstApprovalForAd = !ad.approvedAt;

    // Count subscription duration starting from approval date — or from the
    // seller's preferred future start date if it hasn't arrived yet.
    let nextStartsAt = ad.startsAt ?? now;
    let nextExpiresAt = ad.expiresAt;

    if (isFirstApprovalForAd) {
      const requestedStart = ad.preferredStartDate;
      nextStartsAt =
        requestedStart && requestedStart.getTime() > now.getTime()
          ? requestedStart
          : now;
      nextExpiresAt = new Date(
        nextStartsAt.getTime() +
          ad.subscription.durationDays * 24 * 60 * 60 * 1000
      );

      // Sync subscription clock on its very first approved ad so seller never
      // loses days waiting for admin approval or their scheduled start date.
      const priorApprovedCount = await this.prisma.sellerHeroAd.count({
        where: {
          subscriptionId: ad.subscriptionId,
          id: { not: ad.id },
          approvedAt: { not: null },
        },
      });
      if (priorApprovedCount === 0) {
        await this.prisma.sellerSubscription.update({
          where: { id: ad.subscriptionId },
          data: {
            startAt: nextStartsAt,
            expiresAt: nextExpiresAt,
          },
        });
      }
    }

    const updated = await this.prisma.sellerHeroAd.update({
      where: { id },
      data: {
        status: SellerHeroAdStatus.LIVE,
        approvedAt: ad.approvedAt ?? now,
        startsAt: nextStartsAt,
        expiresAt: nextExpiresAt,
        rejectionReason: null,
      },
    });
    this.invalidatePublicHeroCache();

    const approvedStore = await this.prisma.store.findUnique({
      where: { id: ad.storeId },
      select: { userId: true },
    });
    if (approvedStore) {
      this.notifications.notifyUser({
        userId: approvedStore.userId,
        type: NotificationType.AD,
        title: "Your Hero Ad has been approved",
        body: "Your banner is now scheduled / live on the homepage.",
        href: "/hero-ads",
      });
    }

    return {
      id: updated.id,
      status: updated.status,
      startsAt: updated.startsAt ? updated.startsAt.toISOString() : null,
      expiresAt: updated.expiresAt ? updated.expiresAt.toISOString() : null,
      approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
    };
  }

  async pauseAdminHeroAd(id: string) {
    const ad = await this.prisma.sellerHeroAd.findUnique({ where: { id } });
    if (!ad) throw new NotFoundException("Hero ad not found.");

    const updated = await this.prisma.sellerHeroAd.update({
      where: { id },
      data: { status: SellerHeroAdStatus.PAUSED },
    });
    this.invalidatePublicHeroCache();

    return { id: updated.id, status: updated.status };
  }

  /**
   * Reject ONLY the selected hero ad with a feedback note so the seller can
   * fix their banner and resubmit. Other ads under the same subscription are
   * never affected, and the subscription stays active.
   */
  async rejectAdminHeroAd(id: string, rawReason?: string) {
    const ad = await this.prisma.sellerHeroAd.findUnique({
      where: { id },
    });
    if (!ad) throw new NotFoundException("Hero ad not found.");

    const reason =
      rawReason?.trim() ||
      "Please update your banner image or target link and resubmit.";

    const updated = await this.prisma.sellerHeroAd.update({
      where: { id: ad.id },
      data: {
        status: SellerHeroAdStatus.REJECTED,
        rejectionReason: reason,
        startsAt: null,
        approvedAt: null,
        expiresAt: null,
      },
    });

    this.invalidatePublicHeroCache();

    const rejectedStore = await this.prisma.store.findUnique({
      where: { id: ad.storeId },
      select: { userId: true },
    });
    if (rejectedStore) {
      this.notifications.notifyUser({
        userId: rejectedStore.userId,
        type: NotificationType.AD,
        title: "Your Hero Ad was rejected",
        body: reason,
        href: "/hero-ads",
      });
    }

    return {
      id: updated.id,
      status: updated.status,
      rejectionReason: updated.rejectionReason,
    };
  }

  /**
   * Optional explicit full bKash refund action for Admin (from /subscribers).
   */
  async refundSubscription(subscriptionId: string, rawReason?: string) {
    const sub = await this.prisma.sellerSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!sub) throw new NotFoundException("Subscription not found.");
    if (sub.status === SellerSubscriptionStatus.REFUNDED) {
      throw new BadRequestException("This subscription is already refunded.");
    }
    if (!sub.bkashPaymentId || !sub.bkashTrxId) {
      throw new BadRequestException(
        "No completed bKash transaction found for this subscription."
      );
    }

    const amountToRefund = Number(
      (sub.totalAmount - (sub.refundedAmount ?? 0)).toFixed(2)
    );
    if (amountToRefund <= 0) {
      throw new BadRequestException("Nothing left to refund.");
    }

    const reason =
      rawReason?.trim() || "Subscription refunded by admin via bKash";

    const refundRes = await this.bkashService.refundPayment({
      paymentID: sub.bkashPaymentId,
      trxID: sub.bkashTrxId,
      amount: amountToRefund,
      sku: `hero-ad-${sub.invoiceNumber}`,
      reason,
    });

    const refundTrxId = refundRes.refundTrxID ?? null;

    await this.prisma.$transaction([
      this.prisma.sellerSubscription.update({
        where: { id: sub.id },
        data: {
          status: SellerSubscriptionStatus.REFUNDED,
          refundTrxId,
          refundedAmount: amountToRefund,
          refundReason: reason,
          refundedAt: new Date(),
        },
      }),
      this.prisma.sellerHeroAd.updateMany({
        where: {
          subscriptionId: sub.id,
          status: {
            in: [
              SellerHeroAdStatus.PENDING,
              SellerHeroAdStatus.LIVE,
              SellerHeroAdStatus.PAUSED,
            ],
          },
        },
        data: {
          status: SellerHeroAdStatus.REJECTED,
          rejectionReason: reason,
        },
      }),
    ]);

    this.invalidatePublicHeroCache();

    return {
      refunded: true,
      refundTrxId,
      refundedAmount: amountToRefund,
      subscriptionStatus: SellerSubscriptionStatus.REFUNDED,
    };
  }

  async deleteAdminHeroAd(id: string) {
    const ad = await this.prisma.sellerHeroAd.findUnique({ where: { id } });
    if (!ad) throw new NotFoundException("Hero ad not found.");

    await this.prisma.sellerHeroAd.delete({ where: { id } });
    await this.uploadService.deleteImage(ad.publicId);
    this.invalidatePublicHeroCache();
    return { deleted: true, id };
  }
}
