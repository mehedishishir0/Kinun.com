import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  PromoApplyScope,
  PromoDiscountType,
  PromoOwnerType,
  PromoStatus,
  StoreStatus,
  type PromoCode,
  type Store,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { CreatePromoCodeDto } from "./dto/create-promo-code.dto";
import type { UpdatePromoCodeDto } from "./dto/update-promo-code.dto";
import type { ValidatePromoCodeDto } from "./dto/validate-promo-code.dto";

type PromoWithRelations = PromoCode & {
  store: { id: string; name: string } | null;
  products: {
    productId: string;
    product: { id: string; title: string };
  }[];
};

const PROMO_INCLUDE = {
  store: { select: { id: true, name: true } },
  products: {
    include: {
      product: { select: { id: true, title: true } },
    },
  },
};

export interface SafePromoCode {
  id: string;
  code: string;
  ownerType: PromoOwnerType;
  storeId: string | null;
  storeName: string | null;
  discountType: PromoDiscountType;
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  usageLimit: number;
  usedCount: number;
  applyScope: PromoApplyScope;
  products: { id: string; title: string }[];
  expiresAt: Date | null;
  status: PromoStatus;
  createdAt: Date;
  updatedAt: Date;
}

function parsePromoExpiryDate(raw: string): Date {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T23:59:59.999Z`);
  }
  return new Date(trimmed);
}

export function isPromoExpired(expiresAt: Date | null): boolean {
  if (!expiresAt) return false;
  // Legacy date-only entries saved at exact UTC midnight (00:00:00.000Z)
  // remain valid through the end of that selected calendar day.
  const isUtcMidnight =
    expiresAt.getUTCHours() === 0 &&
    expiresAt.getUTCMinutes() === 0 &&
    expiresAt.getUTCSeconds() === 0 &&
    expiresAt.getUTCMilliseconds() === 0;
  const effectiveMs = isUtcMidnight
    ? expiresAt.getTime() + (24 * 60 * 60 * 1000 - 1)
    : expiresAt.getTime();
  return effectiveMs < Date.now();
}

@Injectable()
export class PromoCodesService {
  constructor(private readonly prisma: PrismaService) {}

  // ==================== SELLER ====================

  async listSellerPromos(userId: string): Promise<SafePromoCode[]> {
    const store = await this.getApprovedSellerStore(userId);
    const rows = await this.prisma.promoCode.findMany({
      where: {
        ownerType: PromoOwnerType.SELLER,
        storeId: store.id,
      },
      include: PROMO_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.toSafePromo(row));
  }

  async createSellerPromo(
    userId: string,
    dto: CreatePromoCodeDto
  ): Promise<SafePromoCode> {
    const store = await this.getApprovedSellerStore(userId);

    if (dto.discountType === "FREESHIP") {
      throw new BadRequestException(
        "Sellers can only create percentage or fixed amount promo codes."
      );
    }

    const code = this.normalizeCode(dto.code);
    await this.assertCodeUnique(code);

    const { value, maxDiscount } = this.validateDiscountValues(
      dto.discountType,
      dto.value,
      dto.maxDiscount
    );

    const applyScope =
      dto.applyScope === "SPECIFIC_PRODUCTS"
        ? PromoApplyScope.SPECIFIC_PRODUCTS
        : PromoApplyScope.ALL_PRODUCTS;

    const validProductIds =
      applyScope === PromoApplyScope.SPECIFIC_PRODUCTS
        ? await this.validateProductIds(dto.productIds, store.id)
        : [];

    const created = await this.prisma.promoCode.create({
      data: {
        code,
        ownerType: PromoOwnerType.SELLER,
        storeId: store.id,
        discountType: dto.discountType as PromoDiscountType,
        value,
        minOrder: Math.max(0, Number(dto.minOrder) || 0),
        maxDiscount,
        usageLimit: dto.usageLimit ?? 50,
        applyScope,
        expiresAt: dto.expiresAt ? parsePromoExpiryDate(dto.expiresAt) : null,
        status: PromoStatus.ACTIVE,
        products: {
          create: validProductIds.map((productId) => ({ productId })),
        },
      },
      include: PROMO_INCLUDE,
    });

    return this.toSafePromo(created);
  }

  async updateSellerPromo(
    userId: string,
    id: string,
    dto: UpdatePromoCodeDto
  ): Promise<SafePromoCode> {
    const store = await this.getApprovedSellerStore(userId);
    const existing = await this.prisma.promoCode.findFirst({
      where: { id, ownerType: PromoOwnerType.SELLER, storeId: store.id },
    });
    if (!existing) {
      throw new NotFoundException("Promo code not found.");
    }

    return this.applyPromoUpdate(existing, dto, store.id);
  }

  async deleteSellerPromo(
    userId: string,
    id: string
  ): Promise<{ message: string }> {
    const store = await this.getApprovedSellerStore(userId);
    const existing = await this.prisma.promoCode.findFirst({
      where: { id, ownerType: PromoOwnerType.SELLER, storeId: store.id },
    });
    if (!existing) {
      throw new NotFoundException("Promo code not found.");
    }

    await this.prisma.promoCode.delete({ where: { id: existing.id } });
    return { message: "Promo code deleted successfully." };
  }

  // ==================== ADMIN (PLATFORM) ====================

  async listAdminPromos(includeSeller = false): Promise<SafePromoCode[]> {
    const rows = await this.prisma.promoCode.findMany({
      where: includeSeller ? undefined : { ownerType: PromoOwnerType.PLATFORM },
      include: PROMO_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.toSafePromo(row));
  }

  async createAdminPromo(dto: CreatePromoCodeDto): Promise<SafePromoCode> {
    const code = this.normalizeCode(dto.code);
    await this.assertCodeUnique(code);

    const { value, maxDiscount } = this.validateDiscountValues(
      dto.discountType,
      dto.value,
      dto.maxDiscount
    );

    const applyScope =
      dto.applyScope === "SPECIFIC_PRODUCTS"
        ? PromoApplyScope.SPECIFIC_PRODUCTS
        : PromoApplyScope.ALL_PRODUCTS;

    const validProductIds =
      applyScope === PromoApplyScope.SPECIFIC_PRODUCTS
        ? await this.validateProductIds(dto.productIds, null)
        : [];

    const created = await this.prisma.promoCode.create({
      data: {
        code,
        ownerType: PromoOwnerType.PLATFORM,
        storeId: null,
        discountType: dto.discountType as PromoDiscountType,
        value,
        minOrder: Math.max(0, Number(dto.minOrder) || 0),
        maxDiscount,
        usageLimit: dto.usageLimit ?? 100,
        applyScope,
        expiresAt: dto.expiresAt ? parsePromoExpiryDate(dto.expiresAt) : null,
        status: PromoStatus.ACTIVE,
        products: {
          create: validProductIds.map((productId) => ({ productId })),
        },
      },
      include: PROMO_INCLUDE,
    });

    return this.toSafePromo(created);
  }

  async updateAdminPromo(
    id: string,
    dto: UpdatePromoCodeDto
  ): Promise<SafePromoCode> {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Promo code not found.");
    }

    return this.applyPromoUpdate(
      existing,
      dto,
      existing.ownerType === PromoOwnerType.SELLER ? existing.storeId : null
    );
  }

  async deleteAdminPromo(id: string): Promise<{ message: string }> {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Promo code not found.");
    }

    await this.prisma.promoCode.delete({ where: { id: existing.id } });
    return { message: "Promo code deleted successfully." };
  }

  // ==================== CHECKOUT VALIDATION ====================

  async validatePromoCode(dto: ValidatePromoCodeDto) {
    const code = this.normalizeCode(dto.code);
    const promo = await this.prisma.promoCode.findUnique({
      where: { code },
      include: {
        products: { select: { productId: true } },
      },
    });

    if (!promo || promo.status !== PromoStatus.ACTIVE) {
      throw new BadRequestException("Promo code is invalid or inactive.");
    }

    if (isPromoExpired(promo.expiresAt)) {
      throw new BadRequestException("This promo code has expired.");
    }

    if (promo.usedCount >= promo.usageLimit) {
      throw new BadRequestException(
        "This promo code has reached its usage limit."
      );
    }

    const itemProductIds = Array.from(
      new Set(dto.items.map((item) => item.productId))
    );
    const dbProducts = await this.prisma.product.findMany({
      where: { id: { in: itemProductIds } },
      select: { id: true, storeId: true },
    });
    const productStoreMap = new Map(dbProducts.map((p) => [p.id, p.storeId]));
    const targetProductSet = new Set(promo.products.map((p) => p.productId));

    let eligibleSubtotal = 0;
    const eligibleProductIds: string[] = [];

    for (const item of dto.items) {
      const itemStoreId = productStoreMap.get(item.productId);
      if (!itemStoreId) continue;

      const matchesOwner =
        promo.ownerType === PromoOwnerType.PLATFORM ||
        itemStoreId === promo.storeId;
      const matchesScope =
        promo.applyScope === PromoApplyScope.ALL_PRODUCTS ||
        targetProductSet.has(item.productId);

      if (matchesOwner && matchesScope) {
        eligibleSubtotal += Math.max(0, item.price) * Math.max(1, item.qty);
        eligibleProductIds.push(item.productId);
      }
    }

    if (eligibleProductIds.length === 0) {
      throw new BadRequestException(
        "This promo code does not apply to the items in your cart."
      );
    }

    if (eligibleSubtotal < promo.minOrder) {
      throw new BadRequestException(
        `Minimum order of ৳${promo.minOrder} is required for this promo code.`
      );
    }

    let discountAmount = 0;
    let freeShipping = false;

    if (promo.discountType === PromoDiscountType.FREESHIP) {
      freeShipping = true;
    } else if (promo.discountType === PromoDiscountType.PERCENT) {
      discountAmount = (eligibleSubtotal * promo.value) / 100;
      if (promo.maxDiscount !== null && promo.maxDiscount > 0) {
        discountAmount = Math.min(discountAmount, promo.maxDiscount);
      }
    } else {
      discountAmount = Math.min(promo.value, eligibleSubtotal);
    }

    return {
      valid: true,
      code: promo.code,
      discountType: promo.discountType,
      discountAmount: Math.round(discountAmount),
      freeShipping,
      eligibleSubtotal: Math.round(eligibleSubtotal),
      eligibleProductIds,
    };
  }

  // ==================== HELPERS ====================

  private async applyPromoUpdate(
    existing: PromoCode,
    dto: UpdatePromoCodeDto,
    ownerStoreId: string | null
  ): Promise<SafePromoCode> {
    const nextScope =
      dto.applyScope !== undefined
        ? dto.applyScope === "SPECIFIC_PRODUCTS"
          ? PromoApplyScope.SPECIFIC_PRODUCTS
          : PromoApplyScope.ALL_PRODUCTS
        : existing.applyScope;

    let replaceProductIds: string[] | null = null;
    if (nextScope === PromoApplyScope.ALL_PRODUCTS && dto.applyScope === "ALL_PRODUCTS") {
      replaceProductIds = [];
    } else if (
      nextScope === PromoApplyScope.SPECIFIC_PRODUCTS &&
      dto.productIds !== undefined
    ) {
      replaceProductIds = await this.validateProductIds(
        dto.productIds,
        ownerStoreId
      );
    } else if (
      nextScope === PromoApplyScope.SPECIFIC_PRODUCTS &&
      dto.applyScope === "SPECIFIC_PRODUCTS" &&
      dto.productIds === undefined
    ) {
      const existingLinks = await this.prisma.promoCodeProduct.count({
        where: { promoCodeId: existing.id },
      });
      if (existingLinks === 0) {
        throw new BadRequestException(
          "Select at least one product for a specific-product promo code."
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (replaceProductIds !== null) {
        await tx.promoCodeProduct.deleteMany({
          where: { promoCodeId: existing.id },
        });
        if (replaceProductIds.length > 0) {
          await tx.promoCodeProduct.createMany({
            data: replaceProductIds.map((productId) => ({
              promoCodeId: existing.id,
              productId,
            })),
          });
        }
      }

      return tx.promoCode.update({
        where: { id: existing.id },
        data: {
          status:
            dto.status !== undefined ? (dto.status as PromoStatus) : undefined,
          usageLimit: dto.usageLimit,
          minOrder: dto.minOrder,
          maxDiscount: dto.maxDiscount,
          applyScope: nextScope,
          expiresAt:
            dto.expiresAt === undefined
              ? undefined
              : dto.expiresAt
                ? parsePromoExpiryDate(dto.expiresAt)
                : null,
        },
        include: PROMO_INCLUDE,
      });
    });

    return this.toSafePromo(updated);
  }

  private async getApprovedSellerStore(userId: string): Promise<Store> {
    const store = await this.prisma.store.findUnique({ where: { userId } });
    if (!store) {
      throw new NotFoundException("Seller store not found.");
    }
    if (store.status !== StoreStatus.APPROVED) {
      throw new ForbiddenException(
        "Your store must be approved by admin before managing promo codes."
      );
    }
    return store;
  }

  private normalizeCode(raw: string): string {
    const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
    if (!clean || clean.length < 2) {
      throw new BadRequestException(
        "Promo code must be at least 2 characters."
      );
    }
    return clean;
  }

  private async assertCodeUnique(code: string): Promise<void> {
    const existing = await this.prisma.promoCode.findUnique({
      where: { code },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`Promo code "${code}" already exists.`);
    }
  }

  private validateDiscountValues(
    discountType: "PERCENT" | "FIXED" | "FREESHIP",
    rawValue: number | undefined,
    rawMaxDiscount: number | null | undefined
  ): { value: number; maxDiscount: number | null } {
    if (discountType === "FREESHIP") {
      return { value: 0, maxDiscount: null };
    }

    const value = Number(rawValue ?? 0);
    if (!Number.isFinite(value) || value <= 0) {
      throw new BadRequestException("Enter a valid discount value greater than 0.");
    }

    if (discountType === "PERCENT" && value > 100) {
      throw new BadRequestException("Percentage discount cannot exceed 100%.");
    }

    const maxDiscount =
      discountType === "PERCENT" &&
      rawMaxDiscount !== undefined &&
      rawMaxDiscount !== null &&
      Number(rawMaxDiscount) > 0
        ? Number(rawMaxDiscount)
        : null;

    return { value, maxDiscount };
  }

  private async validateProductIds(
    rawIds: string[] | undefined,
    restrictStoreId: string | null
  ): Promise<string[]> {
    const ids = Array.from(
      new Set((rawIds ?? []).map((id) => id.trim()).filter(Boolean))
    );
    if (ids.length === 0) {
      throw new BadRequestException(
        "Please select at least one product for this promo code."
      );
    }

    const found = await this.prisma.product.findMany({
      where: {
        id: { in: ids },
        ...(restrictStoreId ? { storeId: restrictStoreId } : {}),
      },
      select: { id: true },
    });

    if (found.length !== ids.length) {
      throw new BadRequestException(
        restrictStoreId
          ? "You can only attach promo codes to your own products."
          : "One or more selected products do not exist."
      );
    }

    return found.map((p) => p.id);
  }

  private toSafePromo(row: PromoWithRelations): SafePromoCode {
    return {
      id: row.id,
      code: row.code,
      ownerType: row.ownerType,
      storeId: row.storeId,
      storeName: row.store?.name ?? null,
      discountType: row.discountType,
      value: row.value,
      minOrder: row.minOrder,
      maxDiscount: row.maxDiscount,
      usageLimit: row.usageLimit,
      usedCount: row.usedCount,
      applyScope: row.applyScope,
      products: row.products.map((link) => ({
        id: link.product.id,
        title: link.product.title,
      })),
      expiresAt: row.expiresAt,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
