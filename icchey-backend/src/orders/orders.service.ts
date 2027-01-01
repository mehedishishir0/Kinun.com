import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  IncompleteCheckoutStatus,
  NotificationType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from "@prisma/client";
import { AddressesService } from "../addresses/addresses.service";
import { BkashService } from "../ads/bkash.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { SettingsService } from "../settings/settings.service";
import {
  getCustomerRiskForCheckout,
  getCustomerRiskMapForOrders,
  type CustomerRiskSummary,
} from "./customer-risk.util";
import type { PlaceOrderDto } from "./dto/order.dto";

export interface SafeOrderItem {
  id: string;
  productId: string;
  title: string;
  slug: string;
  image: string;
  variants: Record<string, string>;
  qty: number;
  unitPrice: number;
  originalPrice: number;
  isFlashDeal: boolean;
}

export interface SafeOrder {
  id: string;
  orderNumber: string;
  groupCode: string;
  storeId: string;
  sellerName: string;
  status: OrderStatus;
  updatedBy: "seller" | "admin" | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  bkashTrxId: string | null;
  subtotal: number;
  voucherDiscount: number;
  deliveryFee: number;
  totalAmount: number;
  advancePaidAmount: number;
  dueAmount: number;
  promoCode: string | null;
  customerName: string;
  customerPhone: string;
  district: string;
  upazila: string;
  street: string;
  addressLabel: string;
  items: SafeOrderItem[];
  customerRisk?: CustomerRiskSummary;
  createdAt: string;
  updatedAt: string;
}

export interface OrderBkashExecuteResult {
  outcome: "success" | "failed" | "cancelled";
  message: string;
  groupCode: string;
  bkashTrxId?: string | null;
  totalAmount?: number;
  advancePaidAmount?: number;
  dueAmount?: number;
  paymentMethod?: PaymentMethod;
}

function asStringRecord(value: Prisma.JsonValue): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== null && v !== undefined && String(v).trim() !== "") {
      out[k] = String(v);
    }
  }
  return out;
}

function makeCode(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.floor(Math.random() * 900 + 100);
  return `${prefix}-${ts}-${rnd}`;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly bkashExecuteLocks = new Map<
    string,
    Promise<OrderBkashExecuteResult>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly addressesService: AddressesService,
    private readonly bkashService: BkashService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly settingsService: SettingsService
  ) {}

  private notifyNewOrders(
    customerId: string,
    groupCode: string,
    orders: { orderNumber: string; totalAmount: number; store: { userId: string; name: string } }[],
    paymentLabel: string
  ): void {
    this.notifications.notifyUser({
      userId: customerId,
      type: NotificationType.ORDER,
      title: `Order ${groupCode} confirmed (${paymentLabel})`,
      body: `${orders.length} store order(s) placed successfully.`,
      href: "/account/orders",
    });
    for (const order of orders) {
      this.notifications.notifyUser({
        userId: order.store.userId,
        type: NotificationType.ORDER,
        title: `New order #${order.orderNumber} (${paymentLabel})`,
        body: `Total: ৳${order.totalAmount.toLocaleString("en-IN")}`,
        href: "/orders",
      });
    }
    this.notifications.notifyAdmins({
      type: NotificationType.ORDER,
      title: `New order ${groupCode} (${paymentLabel})`,
      body: `${orders.length} store order(s) placed.`,
      href: "/orders",
    });
  }

  private readonly orderInclude = {
    store: { select: { name: true, userId: true } },
    orderGroup: { select: { groupCode: true } },
    items: true,
  } as const;

  private mapOrder(row: {
    id: string;
    orderNumber: string;
    storeId: string;
    status: OrderStatus;
    updatedByRole: string | null;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    bkashTrxId: string | null;
    subtotal: number;
    voucherDiscount: number;
    deliveryFee: number;
    totalAmount: number;
    advancePaidAmount: number;
    promoCode: string | null;
    customerName: string;
    customerPhone: string;
    district: string;
    upazila: string;
    street: string;
    addressLabel: string;
    createdAt: Date;
    updatedAt: Date;
    store: { name: string };
    orderGroup: { groupCode: string };
    items: Array<{
      id: string;
      productId: string;
      title: string;
      slug: string;
      image: string;
      variants: Prisma.JsonValue;
      qty: number;
      unitPrice: number;
      originalPrice: number;
      isFlashDeal: boolean;
    }>;
  }): SafeOrder {
    return {
      id: row.id,
      orderNumber: row.orderNumber,
      groupCode: row.orderGroup.groupCode,
      storeId: row.storeId,
      sellerName: row.store.name,
      status: row.status,
      updatedBy:
        row.updatedByRole === "admin"
          ? "admin"
          : row.updatedByRole === "seller"
            ? "seller"
            : null,
      paymentMethod: row.paymentMethod,
      paymentStatus: row.paymentStatus,
      bkashTrxId: row.bkashTrxId,
      subtotal: row.subtotal,
      voucherDiscount: row.voucherDiscount,
      deliveryFee: row.deliveryFee,
      totalAmount: row.totalAmount,
      advancePaidAmount: row.advancePaidAmount,
      dueAmount:
        row.paymentStatus === PaymentStatus.PAID ||
        row.status === OrderStatus.CANCELLED ||
        row.paymentStatus === PaymentStatus.FAILED ||
        row.paymentStatus === PaymentStatus.CANCELLED
          ? 0
          : Math.max(0, row.totalAmount - row.advancePaidAmount),
      promoCode: row.promoCode,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      district: row.district,
      upazila: row.upazila,
      street: row.street,
      addressLabel: row.addressLabel,
      items: row.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        title: item.title,
        slug: item.slug,
        image: item.image,
        variants: asStringRecord(item.variants),
        qty: item.qty,
        unitPrice: item.unitPrice,
        originalPrice: item.originalPrice,
        isFlashDeal: item.isFlashDeal,
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private getOrderCallbackUrl(): string {
    return (
      this.config.get<string>("BKASH_ORDER_CALLBACK_URL")?.trim() ||
      "http://localhost:3000/checkout/bkash-callback"
    );
  }

  private async finalizeOrderInventoryAndCart(
    tx: Prisma.TransactionClient,
    params: {
      userId: string;
      cartItems: Array<{
        id: string;
        productId: string;
        variantId: string | null;
        qty: number;
      }>;
      promoCode: string | null;
    }
  ): Promise<void> {
    for (const item of params.cartItems) {
      if (item.variantId) {
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          select: { stock: true },
        });
        if (variant) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: Math.max(0, variant.stock - item.qty) },
          });
        }
      }
      await tx.product.update({
        where: { id: item.productId },
        data: { soldCount: { increment: item.qty } },
      });
    }

    if (params.promoCode) {
      await tx.promoCode
        .update({
          where: { code: params.promoCode },
          data: { usedCount: { increment: 1 } },
        })
        .catch(() => undefined);
    }

    const cartIds = params.cartItems.map((c) => c.id);
    if (cartIds.length > 0) {
      await tx.cartItem.deleteMany({
        where: { userId: params.userId, id: { in: cartIds } },
      });
    }
  }

  // ==================== PLACE ORDER (COD OR BKASH) ====================

  async placeOrder(userId: string, dto: PlaceOrderDto) {
    const preview = await this.addressesService.buildCheckoutPreview(userId, {
      addressId: dto.addressId,
      promoCode: dto.promoCode,
    });

    if (preview.items.length === 0) {
      throw new BadRequestException("No items selected in your cart.");
    }

    const address = preview.addresses.find((a) => a.id === dto.addressId);
    if (!address) {
      throw new BadRequestException("Please select a valid delivery address.");
    }

    for (const item of preview.items) {
      if (item.stockCount < item.quantity) {
        throw new BadRequestException(
          `"${item.title}" has only ${item.stockCount} left in stock.`
        );
      }
    }

    if (dto.promoCode?.trim() && preview.promoError) {
      throw new BadRequestException(preview.promoError);
    }

    // Group selected cart items by seller store
    const byStore = new Map<string, typeof preview.items>();
    for (const item of preview.items) {
      const list = byStore.get(item.sellerId) ?? [];
      list.push(item);
      byStore.set(item.sellerId, list);
    }

    const storeEntries = Array.from(byStore.entries());
    const eligibleSet = new Set(preview.promo?.eligibleProductIds ?? []);

    // Calculate eligible subtotal per store for proportional discount split
    const storeEligibleSubtotals = storeEntries.map(([, items]) =>
      items.reduce(
        (sum, item) =>
          eligibleSet.has(item.productId)
            ? sum + item.unitPrice * item.quantity
            : sum,
        0
      )
    );
    const totalEligible = storeEligibleSubtotals.reduce((a, b) => a + b, 0);
    const totalDiscount = preview.discountAmount;
    let allocatedDiscount = 0;

    // Identify last eligible store index to absorb rounding remainder
    let lastEligibleIdx = -1;
    storeEligibleSubtotals.forEach((val, idx) => {
      if (val > 0) lastEligibleIdx = idx;
    });

    const groupCode = makeCode("ICC");
    const paymentMethod: PaymentMethod =
      dto.paymentMethod === "BKASH" ? PaymentMethod.BKASH : PaymentMethod.COD;
    const settings = await this.settingsService.getPlatformSettings();
    const customerRisk = await getCustomerRiskForCheckout(
      this.prisma,
      userId,
      address.phone
    );
    if (paymentMethod === PaymentMethod.COD && customerRisk.codBlocked) {
      throw new BadRequestException(
        customerRisk.reason ||
          "Cash on Delivery is disabled due to repeated cancelled or returned orders. Please pay via bKash."
      );
    }
    const needsCodAdvance =
      paymentMethod === PaymentMethod.COD &&
      (settings.requireCodDeliveryAdvance || customerRisk.requiresCodAdvance) &&
      preview.shippingFee > 0;
    const requiresBkash = paymentMethod === PaymentMethod.BKASH || needsCodAdvance;

    const createdGroup = await this.prisma.$transaction(async (tx) => {
      const group = await tx.orderGroup.create({
        data: {
          groupCode,
          userId,
          paymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          subtotal: preview.subtotal,
          discountAmount: preview.discountAmount,
          deliveryFee: preview.shippingFee,
          totalAmount: preview.totalPayable,
          promoCode: preview.promo?.code ?? null,
          recipient: address.recipient,
          phone: address.phone,
          district: address.district,
          upazila: address.upazila,
          street: address.street,
          addressLabel: address.label,
        },
      });

      const createdOrders = [];
      for (let i = 0; i < storeEntries.length; i += 1) {
        const [storeId, storeItems] = storeEntries[i];
        const storeSubtotal = Math.round(
          storeItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
        );
        let voucherDiscount = 0;
        if (totalDiscount > 0 && totalEligible > 0 && storeEligibleSubtotals[i] > 0) {
          if (i === lastEligibleIdx) {
            voucherDiscount = Math.max(0, totalDiscount - allocatedDiscount);
          } else {
            voucherDiscount = Math.round(
              (totalDiscount * storeEligibleSubtotals[i]) / totalEligible
            );
            allocatedDiscount += voucherDiscount;
          }
        }
        const deliveryFee = i === 0 ? preview.shippingFee : 0;
        const orderTotal = Math.max(0, storeSubtotal - voucherDiscount + deliveryFee);

        const order = await tx.order.create({
          data: {
            orderNumber:
              storeEntries.length > 1
                ? `${groupCode}-${i + 1}`
                : makeCode("ORD"),
            orderGroupId: group.id,
            userId,
            storeId,
            status: OrderStatus.PENDING,
            paymentMethod,
            paymentStatus: PaymentStatus.PENDING,
            subtotal: storeSubtotal,
            voucherDiscount,
            deliveryFee,
            totalAmount: orderTotal,
            promoCode:
              voucherDiscount > 0 || (preview.promo?.freeShipping && i === 0)
                ? (preview.promo?.code ?? null)
                : null,
            customerName: address.recipient,
            customerPhone: address.phone,
            district: address.district,
            upazila: address.upazila,
            street: address.street,
            addressLabel: address.label,
            items: {
              create: storeItems.map((item) => ({
                productId: item.productId,
                variantId: item.variantId,
                title: item.title,
                slug: item.slug,
                image: item.image,
                variants: item.variants,
                qty: item.quantity,
                unitPrice: item.unitPrice,
                originalPrice: item.originalPrice,
                isFlashDeal: item.isFlashDeal,
              })),
            },
          },
          include: this.orderInclude,
        });
        createdOrders.push(order);
      }

      if (!requiresBkash) {
        await this.finalizeOrderInventoryAndCart(tx, {
          userId,
          cartItems: preview.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            variantId: item.variantId,
            qty: item.quantity,
          })),
          promoCode: preview.promo?.code ?? null,
        });
      }

      return { group, orders: createdOrders };
    });

    // Direct COD completes immediately when advance delivery fee is not required
    if (!requiresBkash) {
      this.markIncompleteCheckoutsRecovered({
        userId,
        sessionKey: dto.incompleteSessionKey,
        phone: address.phone,
        groupCode: createdGroup.group.groupCode,
      });
      this.notifyNewOrders(
        userId,
        createdGroup.group.groupCode,
        createdGroup.orders.map((o) => ({
          orderNumber: o.orderNumber,
          totalAmount: o.totalAmount,
          store: { userId: o.store.userId, name: o.store.name },
        })),
        "COD"
      );
      return {
        outcome: "success",
        paymentMethod: "COD",
        groupCode: createdGroup.group.groupCode,
        totalAmount: createdGroup.group.totalAmount,
        orders: createdGroup.orders.map((o) => this.mapOrder(o)),
      };
    }

    // bKash payment initiation (full total for BKASH, delivery fee only for COD advance)
    const chargeAmount = needsCodAdvance
      ? createdGroup.group.deliveryFee
      : createdGroup.group.totalAmount;
    try {
      const bkashRes = await this.bkashService.createPayment({
        amount: chargeAmount,
        invoiceNumber: createdGroup.group.groupCode,
        payerReference: address.phone || userId,
        callbackUrl: this.getOrderCallbackUrl(),
      });

      await this.prisma.orderGroup.update({
        where: { id: createdGroup.group.id },
        data: {
          bkashPaymentId: bkashRes.paymentID,
          bkashRawStatus: bkashRes.transactionStatus ?? "Initiated",
        },
      });

      return {
        outcome: "redirect",
        paymentMethod,
        requiresCodAdvance: needsCodAdvance,
        chargeAmount,
        dueOnDelivery: needsCodAdvance
          ? Math.max(0, createdGroup.group.totalAmount - chargeAmount)
          : 0,
        groupCode: createdGroup.group.groupCode,
        paymentID: bkashRes.paymentID,
        bkashURL: bkashRes.bkashURL,
        totalAmount: createdGroup.group.totalAmount,
      };
    } catch (err) {
      await this.prisma.$transaction([
        this.prisma.orderGroup.update({
          where: { id: createdGroup.group.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            bkashRawStatus: "CreateFailed",
          },
        }),
        this.prisma.order.updateMany({
          where: { orderGroupId: createdGroup.group.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            status: OrderStatus.CANCELLED,
          },
        }),
      ]);
      throw err;
    }
  }

  // ==================== BKASH EXECUTE (STRICTMODE-SAFE & IDEMPOTENT) ====================

  async executeOrderBkash(
    userId: string,
    paymentID: string,
    callbackStatus?: string
  ): Promise<OrderBkashExecuteResult> {
    const cleanPaymentId = paymentID.trim();
    const lockKey = `${userId}:${cleanPaymentId}`;
    const inFlight = this.bkashExecuteLocks.get(lockKey);
    if (inFlight) return inFlight;

    const promise = this.executeOrderBkashOnce(
      userId,
      cleanPaymentId,
      callbackStatus
    ).finally(() => {
      this.bkashExecuteLocks.delete(lockKey);
    });
    this.bkashExecuteLocks.set(lockKey, promise);
    return promise;
  }

  private async executeOrderBkashOnce(
    userId: string,
    paymentID: string,
    callbackStatus?: string
  ): Promise<OrderBkashExecuteResult> {
    const group = await this.prisma.orderGroup.findUnique({
      where: { bkashPaymentId: paymentID },
      include: { orders: { include: { items: true } } },
    });

    if (!group || group.userId !== userId) {
      throw new NotFoundException("Order payment session not found.");
    }

    if (
      group.paymentStatus === PaymentStatus.PAID ||
      group.paymentStatus === PaymentStatus.PARTIAL
    ) {
      return {
        outcome: "success",
        message:
          group.paymentStatus === PaymentStatus.PARTIAL
            ? "Delivery charge paid via bKash. Remaining balance is due on delivery."
            : "Order payment completed successfully.",
        groupCode: group.groupCode,
        bkashTrxId: group.bkashTrxId,
        totalAmount: group.totalAmount,
        advancePaidAmount: group.advancePaidAmount,
        dueAmount: Math.max(0, group.totalAmount - group.advancePaidAmount),
        paymentMethod: group.paymentMethod,
      };
    }

    const normalized = (callbackStatus ?? "success").trim().toLowerCase();
    if (normalized === "cancel" || normalized === "cancelled") {
      await this.markGroupFailedOrCancelled(group.id, PaymentStatus.CANCELLED, "Cancelled");
      return {
        outcome: "cancelled",
        message: "bKash payment was cancelled. Your cart items are still saved.",
        groupCode: group.groupCode,
      };
    }

    if (normalized === "failure" || normalized === "failed") {
      await this.markGroupFailedOrCancelled(group.id, PaymentStatus.FAILED, "Failed");
      return {
        outcome: "failed",
        message: "bKash payment failed. Please try again.",
        groupCode: group.groupCode,
      };
    }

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
        `Order bKash execute error for ${paymentID}, checking queryPayment: ${(err as Error)?.message}`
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
          `Order bKash query fallback failed for ${paymentID}: ${(err as Error)?.message}`
        );
      }
    }

    const isCodAdvance = group.paymentMethod === PaymentMethod.COD;
    const expectedAmount = isCodAdvance ? group.deliveryFee : group.totalAmount;
    const amountMatches =
      paidAmountRaw === undefined ||
      Math.abs(Number(paidAmountRaw) - expectedAmount) < 0.01;
    const currencyMatches =
      !paidCurrency || paidCurrency.toUpperCase() === "BDT";

    if (transactionStatus === "Completed" && trxID) {
      if (!amountMatches || !currencyMatches) {
        await this.markGroupFailedOrCancelled(
          group.id,
          PaymentStatus.FAILED,
          "AmountMismatch"
        );
        return {
          outcome: "failed",
          message:
            "Paid amount did not match required payment. Please contact support with your TrxID.",
          groupCode: group.groupCode,
          bkashTrxId: trxID,
        };
      }

      const nextPaymentStatus = isCodAdvance
        ? PaymentStatus.PARTIAL
        : PaymentStatus.PAID;
      const advancePaid = isCodAdvance ? group.deliveryFee : 0;

      const finalized = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.orderGroup.updateMany({
          where: {
            id: group.id,
            paymentStatus: {
              in: [PaymentStatus.PENDING, PaymentStatus.FAILED],
            },
          },
          data: {
            paymentStatus: nextPaymentStatus,
            advancePaidAmount: advancePaid,
            bkashTrxId: trxID,
            payerMsisdn: payerMsisdn ?? null,
            bkashRawStatus: transactionStatus,
          },
        });

        if (updated.count === 0) {
          return false;
        }

        if (isCodAdvance) {
          for (const subOrder of group.orders) {
            await tx.order.update({
              where: { id: subOrder.id },
              data: {
                paymentStatus: PaymentStatus.PARTIAL,
                advancePaidAmount: subOrder.deliveryFee,
                bkashTrxId: trxID,
                status: OrderStatus.PENDING,
              },
            });
          }
        } else {
          await tx.order.updateMany({
            where: { orderGroupId: group.id },
            data: {
              paymentStatus: PaymentStatus.PAID,
              bkashTrxId: trxID,
              status: OrderStatus.PENDING,
            },
          });
        }

        const matchingCartItems = await tx.cartItem.findMany({
          where: { userId, selected: true },
          select: {
            id: true,
            productId: true,
            variantId: true,
            quantity: true,
          },
        });

        await this.finalizeOrderInventoryAndCart(tx, {
          userId,
          cartItems: matchingCartItems.map((c) => ({
            id: c.id,
            productId: c.productId,
            variantId: c.variantId,
            qty: c.quantity,
          })),
          promoCode: group.promoCode,
        });

        return true;
      });

      this.logger.log(
        `Order ${group.groupCode} bKash ${nextPaymentStatus} (${trxID}), finalized=${finalized}`
      );

      if (finalized) {
        this.markIncompleteCheckoutsRecovered({
          userId,
          phone: group.phone,
          groupCode: group.groupCode,
        });
        const paidOrders = await this.prisma.order.findMany({
          where: { orderGroupId: group.id },
          select: {
            orderNumber: true,
            totalAmount: true,
            store: { select: { userId: true, name: true } },
          },
        });
        this.notifyNewOrders(
          userId,
          group.groupCode,
          paidOrders,
          isCodAdvance ? "COD · Delivery Paid" : "bKash"
        );
      }

      return {
        outcome: "success",
        message: isCodAdvance
          ? "Delivery charge paid via bKash. Pay remaining balance on delivery."
          : "Order confirmed and paid via bKash.",
        groupCode: group.groupCode,
        bkashTrxId: trxID,
        totalAmount: group.totalAmount,
        advancePaidAmount: advancePaid,
        dueAmount: isCodAdvance
          ? Math.max(0, group.totalAmount - advancePaid)
          : 0,
        paymentMethod: group.paymentMethod,
      };
    }

    await this.markGroupFailedOrCancelled(
      group.id,
      PaymentStatus.FAILED,
      transactionStatus ?? "Incomplete"
    );

    const latest = await this.prisma.orderGroup.findUniqueOrThrow({
      where: { id: group.id },
    });
    if (latest.paymentStatus === PaymentStatus.PAID) {
      return {
        outcome: "success",
        message: "Order confirmed and paid via bKash.",
        groupCode: latest.groupCode,
        bkashTrxId: latest.bkashTrxId,
        totalAmount: latest.totalAmount,
      };
    }

    return {
      outcome: "failed",
      message: statusMessage || "bKash payment could not be completed.",
      groupCode: group.groupCode,
    };
  }

  private markIncompleteCheckoutsRecovered(params: {
    userId: string;
    sessionKey?: string;
    phone?: string | null;
    groupCode: string;
  }): void {
    const orFilters: Prisma.IncompleteCheckoutWhereInput[] = [
      { userId: params.userId },
    ];
    if (params.sessionKey?.trim()) {
      orFilters.push({ sessionKey: params.sessionKey.trim() });
    }
    if (params.phone?.trim()) {
      orFilters.push({ phone: params.phone.trim() });
    }

    void this.prisma.incompleteCheckout
      .updateMany({
        where: {
          status: {
            in: [
              IncompleteCheckoutStatus.OPEN,
              IncompleteCheckoutStatus.CONTACTED,
            ],
          },
          OR: orFilters,
        },
        data: {
          status: IncompleteCheckoutStatus.RECOVERED,
          convertedGroupCode: params.groupCode,
        },
      })
      .catch(() => undefined);
  }

  private async markGroupFailedOrCancelled(
    groupId: string,
    nextStatus: PaymentStatus,
    rawStatus: string
  ) {
    await this.prisma.$transaction([
      this.prisma.orderGroup.updateMany({
        where: { id: groupId, paymentStatus: PaymentStatus.PENDING },
        data: { paymentStatus: nextStatus, bkashRawStatus: rawStatus },
      }),
      this.prisma.order.updateMany({
        where: { orderGroupId: groupId, paymentStatus: PaymentStatus.PENDING },
        data: { paymentStatus: nextStatus, status: OrderStatus.CANCELLED },
      }),
    ]);
  }

  // ==================== RECEIPT ====================

  async getOrderReceipt(userId: string, groupCode: string) {
    const group = await this.prisma.orderGroup.findFirst({
      where: { groupCode: groupCode.trim(), userId },
      include: { orders: { include: this.orderInclude } },
    });
    if (!group) throw new NotFoundException("Order receipt not found.");

    return {
      group: {
        groupCode: group.groupCode,
        paymentMethod: group.paymentMethod,
        paymentStatus: group.paymentStatus,
        bkashTrxId: group.bkashTrxId,
        subtotal: group.subtotal,
        discountAmount: group.discountAmount,
        deliveryFee: group.deliveryFee,
        totalAmount: group.totalAmount,
        advancePaidAmount: group.advancePaidAmount,
        dueAmount:
          group.paymentStatus === PaymentStatus.PAID
            ? 0
            : Math.max(0, group.totalAmount - group.advancePaidAmount),
        promoCode: group.promoCode,
        recipient: group.recipient,
        phone: group.phone,
        district: group.district,
        upazila: group.upazila,
        street: group.street,
        addressLabel: group.addressLabel,
        createdAt: group.createdAt.toISOString(),
      },
      orders: group.orders.map((o) => this.mapOrder(o)),
    };
  }

  // ==================== CUSTOMER ORDERS ====================

  async listCustomerOrders(userId: string): Promise<SafeOrder[]> {
    const rows = await this.prisma.order.findMany({
      where: {
        userId,
        OR: [
          {
            paymentMethod: PaymentMethod.COD,
            orderGroup: { bkashPaymentId: null },
          },
          {
            paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.PARTIAL] },
          },
        ],
      },
      include: this.orderInclude,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return rows.map((r) => this.mapOrder(r));
  }

  // ==================== SELLER ORDERS ====================

  async listSellerOrders(userId: string): Promise<SafeOrder[]> {
    const store = await this.prisma.store.findUnique({ where: { userId } });
    if (!store) return [];

    const rows = await this.prisma.order.findMany({
      where: {
        storeId: store.id,
        OR: [
          {
            paymentMethod: PaymentMethod.COD,
            orderGroup: { bkashPaymentId: null },
          },
          {
            paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.PARTIAL] },
          },
        ],
      },
      include: this.orderInclude,
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return rows.map((r) => this.mapOrder(r));
  }

  async updateSellerOrderStatus(
    userId: string,
    orderId: string,
    nextStatus: OrderStatus
  ): Promise<SafeOrder> {
    const store = await this.prisma.store.findUnique({ where: { userId } });
    if (!store) throw new NotFoundException("Store not found.");

    const order = await this.prisma.order.findFirst({
      where: { id: orderId, storeId: store.id },
    });
    if (!order) throw new NotFoundException("Order not found.");

    if (
      order.status === OrderStatus.COMPLETED ||
      order.updatedByRole === "admin"
    ) {
      throw new ForbiddenException(
        "This order is locked and can only be updated by Admin."
      );
    }

    const allowed: OrderStatus[] = [
      OrderStatus.PROCESSING,
      OrderStatus.HANDED_TO_DELIVERY,
      OrderStatus.CANCELLED,
    ];
    if (!allowed.includes(nextStatus)) {
      throw new BadRequestException(
        "Sellers can only set Processing, Handed to Delivery, or Cancelled."
      );
    }

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        updatedByRole: "seller",
      },
      include: this.orderInclude,
    });

    const statusLabel = nextStatus
      .toLowerCase()
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    this.notifications.notifyUser({
      userId: updated.userId,
      type: NotificationType.ORDER,
      title: `Order #${updated.orderNumber} is now ${statusLabel}`,
      body: `Updated by ${store.name}.`,
      href: "/account/orders",
    });
    this.notifications.notifyAdmins({
      type: NotificationType.ORDER,
      title: `Order #${updated.orderNumber} updated to ${statusLabel}`,
      body: `Updated by seller: ${store.name}.`,
      href: "/orders",
    });

    return this.mapOrder(updated);
  }

  // ==================== ADMIN ORDERS ====================

  async listAdminOrders(): Promise<SafeOrder[]> {
    const rows = await this.prisma.order.findMany({
      where: {
        OR: [
          {
            paymentMethod: PaymentMethod.COD,
            orderGroup: { bkashPaymentId: null },
          },
          {
            paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.PARTIAL] },
          },
        ],
      },
      include: this.orderInclude,
      orderBy: { createdAt: "desc" },
      take: 250,
    });
    const riskMap = await getCustomerRiskMapForOrders(
      this.prisma,
      rows.map((r) => ({ id: r.id, userId: r.userId, phone: r.customerPhone }))
    );
    return rows.map((r) => ({
      ...this.mapOrder(r),
      customerRisk: riskMap.get(r.id),
    }));
  }

  async updateAdminOrderStatus(
    orderId: string,
    nextStatus: OrderStatus
  ): Promise<SafeOrder> {
    const existing = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!existing) throw new NotFoundException("Order not found.");

    const updated = await this.prisma.order.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        updatedByRole: "admin",
        ...(nextStatus === OrderStatus.COMPLETED &&
        existing.paymentMethod === PaymentMethod.COD
          ? { paymentStatus: PaymentStatus.PAID }
          : {}),
      },
      include: this.orderInclude,
    });

    const statusLabel = nextStatus
      .toLowerCase()
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    this.notifications.notifyUser({
      userId: updated.userId,
      type: NotificationType.ORDER,
      title: `Order #${updated.orderNumber} is now ${statusLabel}`,
      body: "Updated by Icchey Admin.",
      href: "/account/orders",
    });
    this.notifications.notifyUser({
      userId: updated.store.userId,
      type: NotificationType.ORDER,
      title: `Admin updated order #${updated.orderNumber} to ${statusLabel}`,
      body: "This order status was modified by Icchey Admin.",
      href: "/orders",
    });

    return this.mapOrder(updated);
  }
}
