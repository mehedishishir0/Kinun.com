import { Injectable, NotFoundException } from "@nestjs/common";
import {
  PromoApplyScope,
  PromoDiscountType,
  PromoOwnerType,
  PromoStatus,
} from "@prisma/client";
import { CartService } from "../cart/cart.service";
import { getCustomerRiskForCheckout } from "../orders/customer-risk.util";
import { PrismaService } from "../prisma/prisma.service";
import { isPromoExpired } from "../promo-codes/promo-codes.service";
import { SettingsService } from "../settings/settings.service";
import type {
  CheckoutPreviewDto,
  CreateAddressDto,
  UpdateAddressDto,
} from "./dto/address.dto";

export const DELIVERY_FEE_DHAKA = 70;
export const DELIVERY_FEE_OUTSIDE = 150;

export type DeliveryZone = "dhaka" | "outside";

export function getDeliveryInfo(district: string): {
  deliveryZone: DeliveryZone;
  deliveryFee: number;
  deliveryEta: string;
} {
  const isDhaka = district.trim().toLowerCase() === "dhaka";
  return isDhaka
    ? {
        deliveryZone: "dhaka",
        deliveryFee: DELIVERY_FEE_DHAKA,
        deliveryEta: "1–2 business days",
      }
    : {
        deliveryZone: "outside",
        deliveryFee: DELIVERY_FEE_OUTSIDE,
        deliveryEta: "3–5 business days",
      };
}

export interface SafeCustomerAddress {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  district: string;
  upazila: string;
  street: string;
  isDefault: boolean;
  deliveryZone: DeliveryZone;
  deliveryFee: number;
  deliveryEta: string;
  createdAt: string;
  updatedAt: string;
}

function mapAddress(row: {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  district: string;
  upazila: string;
  street: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): SafeCustomerAddress {
  const delivery = getDeliveryInfo(row.district);
  return {
    id: row.id,
    label: row.label,
    recipient: row.recipient,
    phone: row.phone,
    district: row.district,
    upazila: row.upazila,
    street: row.street,
    isDefault: row.isDefault,
    ...delivery,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class AddressesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
    private readonly settingsService: SettingsService
  ) {}

  async listAddresses(userId: string): Promise<SafeCustomerAddress[]> {
    const rows = await this.prisma.customerAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return rows.map(mapAddress);
  }

  async createAddress(
    userId: string,
    dto: CreateAddressDto
  ): Promise<SafeCustomerAddress> {
    const existingCount = await this.prisma.customerAddress.count({
      where: { userId },
    });
    const shouldBeDefault = existingCount === 0 || Boolean(dto.isDefault);

    const created = await this.prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          userId,
          label: dto.label ?? "Home",
          recipient: dto.recipient.trim(),
          phone: dto.phone.trim(),
          district: dto.district.trim(),
          upazila: dto.upazila.trim(),
          street: dto.street.trim(),
          isDefault: shouldBeDefault,
        },
      });
    });

    return mapAddress(created);
  }

  async updateAddress(
    userId: string,
    id: string,
    dto: UpdateAddressDto
  ): Promise<SafeCustomerAddress> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException("Address not found.");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.update({
        where: { id: existing.id },
        data: {
          ...(dto.label !== undefined ? { label: dto.label } : {}),
          ...(dto.recipient !== undefined
            ? { recipient: dto.recipient.trim() }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.district !== undefined
            ? { district: dto.district.trim() }
            : {}),
          ...(dto.upazila !== undefined ? { upazila: dto.upazila.trim() } : {}),
          ...(dto.street !== undefined ? { street: dto.street.trim() } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });

    return mapAddress(updated);
  }

  async setDefaultAddress(
    userId: string,
    id: string
  ): Promise<SafeCustomerAddress> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException("Address not found.");
    }

    const [, updated] = await this.prisma.$transaction([
      this.prisma.customerAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      }),
      this.prisma.customerAddress.update({
        where: { id: existing.id },
        data: { isDefault: true },
      }),
    ]);

    return mapAddress(updated);
  }

  async deleteAddress(
    userId: string,
    id: string
  ): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException("Address not found.");
    }

    await this.prisma.customerAddress.delete({ where: { id: existing.id } });

    if (existing.isDefault) {
      const next = await this.prisma.customerAddress.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
      if (next) {
        await this.prisma.customerAddress.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
      }
    }

    return { deleted: true, id };
  }

  /**
   * Server-side authoritative Checkout Summary preview:
   * - Real DB cart prices & Flash Deal discounts
   * - Automatic delivery fee derived from selected address's district
   * - Real DB promo code validation (platform/seller + all/specific products)
   */
  async buildCheckoutPreview(userId: string, dto: CheckoutPreviewDto) {
    const [cart, addresses] = await Promise.all([
      this.cartService.getCart(userId),
      this.listAddresses(userId),
    ]);

    const selectedItems = cart.items.filter((item) => item.selected);
    const subtotal = selectedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );
    const selectedQuantity = selectedItems.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    const selectedAddress =
      (dto.addressId
        ? addresses.find((a) => a.id === dto.addressId)
        : undefined) ??
      addresses.find((a) => a.isDefault) ??
      addresses[0] ??
      null;

    const deliveryZone: DeliveryZone = selectedAddress
      ? selectedAddress.deliveryZone
      : dto.fallbackZone === "outside"
        ? "outside"
        : "dhaka";

    const baseShippingFee =
      deliveryZone === "dhaka" ? DELIVERY_FEE_DHAKA : DELIVERY_FEE_OUTSIDE;
    const deliveryEta =
      deliveryZone === "dhaka" ? "1–2 business days" : "3–5 business days";

    let promo: {
      valid: boolean;
      code: string;
      ownerType: PromoOwnerType;
      discountType: PromoDiscountType;
      value: number;
      discountAmount: number;
      freeShipping: boolean;
      eligibleProductIds: string[];
      eligibleSubtotal: number;
      error: string | null;
    } | null = null;

    let promoError: string | null = null;
    const cleanCode = dto.promoCode?.trim().toUpperCase().replace(/\s+/g, "");

    if (cleanCode) {
      const dbPromo = await this.prisma.promoCode.findUnique({
        where: { code: cleanCode },
        include: { products: { select: { productId: true } } },
      });

      if (!dbPromo || dbPromo.status !== PromoStatus.ACTIVE) {
        promoError = "Promo code is invalid or inactive.";
      } else if (isPromoExpired(dbPromo.expiresAt)) {
        promoError = "This promo code has expired.";
      } else if (dbPromo.usedCount >= dbPromo.usageLimit) {
        promoError = "This promo code has reached its usage limit.";
      } else if (selectedItems.length === 0) {
        promoError = "Select at least one item to apply a promo code.";
      } else {
        const targetProductSet = new Set(
          dbPromo.products.map((p) => p.productId)
        );
        let eligibleSubtotal = 0;
        const eligibleProductIds: string[] = [];

        for (const item of selectedItems) {
          const matchesOwner =
            dbPromo.ownerType === PromoOwnerType.PLATFORM ||
            item.sellerId === dbPromo.storeId;
          const matchesScope =
            dbPromo.applyScope === PromoApplyScope.ALL_PRODUCTS ||
            targetProductSet.has(item.productId);

          if (matchesOwner && matchesScope) {
            eligibleSubtotal += item.unitPrice * item.quantity;
            eligibleProductIds.push(item.productId);
          }
        }

        if (eligibleProductIds.length === 0) {
          promoError =
            "This promo code does not apply to the selected items in your cart.";
        } else if (eligibleSubtotal < dbPromo.minOrder) {
          promoError = `Minimum order of ৳${dbPromo.minOrder} is required for ${dbPromo.code}.`;
        } else {
          let discountAmount = 0;
          let freeShipping = false;

          if (dbPromo.discountType === PromoDiscountType.FREESHIP) {
            freeShipping = true;
          } else if (dbPromo.discountType === PromoDiscountType.PERCENT) {
            discountAmount = (eligibleSubtotal * dbPromo.value) / 100;
            if (dbPromo.maxDiscount !== null && dbPromo.maxDiscount > 0) {
              discountAmount = Math.min(discountAmount, dbPromo.maxDiscount);
            }
          } else {
            discountAmount = Math.min(dbPromo.value, eligibleSubtotal);
          }

          promo = {
            valid: true,
            code: dbPromo.code,
            ownerType: dbPromo.ownerType,
            discountType: dbPromo.discountType,
            value: dbPromo.value,
            discountAmount: Math.round(discountAmount),
            freeShipping,
            eligibleProductIds,
            eligibleSubtotal: Math.round(eligibleSubtotal),
            error: null,
          };
        }
      }
    }

    const discountAmount = promo?.discountAmount ?? 0;
    const freeShipping = Boolean(promo?.freeShipping);
    const shippingFee =
      selectedItems.length === 0 ? 0 : freeShipping ? 0 : baseShippingFee;
    const totalPayable = Math.max(0, subtotal - discountAmount + shippingFee);
    const settings = await this.settingsService.getPlatformSettings();
    const customerRisk = await getCustomerRiskForCheckout(
      this.prisma,
      userId,
      selectedAddress?.phone
    );
    const requireCodDeliveryAdvance =
      settings.requireCodDeliveryAdvance || customerRisk.requiresCodAdvance;
    const codAdvanceAmount =
      requireCodDeliveryAdvance && shippingFee > 0 ? shippingFee : 0;
    const codDueAmount = Math.max(0, totalPayable - codAdvanceAmount);

    return {
      addresses,
      selectedAddress,
      items: selectedItems,
      selectedQuantity,
      deliveryZone,
      deliveryEta,
      baseShippingFee,
      shippingFee,
      freeShipping,
      subtotal: Math.round(subtotal),
      promo,
      promoError,
      discountAmount,
      totalPayable: Math.round(totalPayable),
      requireCodDeliveryAdvance,
      codAdvanceAmount: Math.round(codAdvanceAmount),
      codDueAmount: Math.round(codDueAmount),
      customerRisk,
    };
  }
}
