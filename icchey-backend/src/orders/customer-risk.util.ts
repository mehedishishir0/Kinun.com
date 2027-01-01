import { OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import type { PrismaService } from "../prisma/prisma.service";

export type CustomerRiskLevel = "NEW" | "LOW" | "MEDIUM" | "HIGH";

export interface CustomerRiskSummary {
  level: CustomerRiskLevel;
  label: string;
  successRate: number | null;
  completedCount: number;
  cancelledCount: number;
  activeCount: number;
  resolvedCount: number;
  totalOrders: number;
  codBlocked: boolean;
  requiresCodAdvance: boolean;
  reason: string | null;
}

export function normalizePhoneKey(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("880") && digits.length >= 13) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

export function computeCustomerRisk(counts: {
  completedCount: number;
  cancelledCount: number;
  activeCount: number;
}): CustomerRiskSummary {
  const completedCount = Math.max(0, counts.completedCount);
  const cancelledCount = Math.max(0, counts.cancelledCount);
  const activeCount = Math.max(0, counts.activeCount);
  const resolvedCount = completedCount + cancelledCount;
  const totalOrders = resolvedCount + activeCount;

  if (resolvedCount === 0) {
    return {
      level: "NEW",
      label: "New Customer",
      successRate: null,
      completedCount,
      cancelledCount,
      activeCount,
      resolvedCount,
      totalOrders,
      codBlocked: false,
      requiresCodAdvance: false,
      reason: null,
    };
  }

  const successRate = Math.round((completedCount / resolvedCount) * 100);

  // High return/cancel risk: auto-disable COD, require full bKash advance
  if (
    (cancelledCount >= 2 && successRate < 40) ||
    (cancelledCount >= 3 && successRate < 50)
  ) {
    return {
      level: "HIGH",
      label: `${successRate}% Success · High Return Risk`,
      successRate,
      completedCount,
      cancelledCount,
      activeCount,
      resolvedCount,
      totalOrders,
      codBlocked: true,
      requiresCodAdvance: true,
      reason:
        "Cash on Delivery is disabled due to repeated cancelled or returned orders. Please pay via bKash to confirm your order.",
    };
  }

  // Medium risk: auto-require delivery charge advance on COD
  if (cancelledCount >= 1 && successRate < 75) {
    return {
      level: "MEDIUM",
      label: `${successRate}% Success · Medium Risk`,
      successRate,
      completedCount,
      cancelledCount,
      activeCount,
      resolvedCount,
      totalOrders,
      codBlocked: false,
      requiresCodAdvance: true,
      reason:
        "Due to previous cancelled orders, Cash on Delivery requires paying the delivery charge in advance via bKash.",
    };
  }

  return {
    level: "LOW",
    label: `${successRate}% Success · Low Risk`,
    successRate,
    completedCount,
    cancelledCount,
    activeCount,
    resolvedCount,
    totalOrders,
    codBlocked: false,
    requiresCodAdvance: false,
    reason: null,
  };
}

/**
 * Only count real submitted orders (exclude abandoned unpaid bKash drafts).
 */
const REAL_ORDER_FILTER = {
  OR: [
    {
      paymentMethod: PaymentMethod.COD,
    },
    {
      paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.PARTIAL] },
    },
  ],
};

export async function getCustomerRiskForCheckout(
  prisma: PrismaService,
  userId: string,
  phone?: string | null
): Promise<CustomerRiskSummary> {
  const normalizedTarget = normalizePhoneKey(phone);
  const rawSuffix =
    normalizedTarget.length >= 10 ? normalizedTarget.slice(-10) : "";

  const rows = await prisma.order.findMany({
    where: {
      AND: [
        REAL_ORDER_FILTER,
        rawSuffix
          ? {
              OR: [{ userId }, { customerPhone: { endsWith: rawSuffix } }],
            }
          : { userId },
      ],
    },
    select: {
      status: true,
      userId: true,
      customerPhone: true,
    },
  });

  let completedCount = 0;
  let cancelledCount = 0;
  let activeCount = 0;

  for (const row of rows) {
    const sameUser = row.userId === userId;
    const samePhone =
      normalizedTarget.length > 0 &&
      normalizePhoneKey(row.customerPhone) === normalizedTarget;
    if (!sameUser && !samePhone) continue;

    if (row.status === OrderStatus.COMPLETED) completedCount += 1;
    else if (row.status === OrderStatus.CANCELLED) cancelledCount += 1;
    else activeCount += 1;
  }

  return computeCustomerRisk({ completedCount, cancelledCount, activeCount });
}

/**
 * Batch computes risk scores for a list of orders in ONE database query
 * (no N+1 overhead) keyed by order ID.
 */
export async function getCustomerRiskMapForOrders(
  prisma: PrismaService,
  orders: Array<{ id: string; userId: string; phone: string }>
): Promise<Map<string, CustomerRiskSummary>> {
  const result = new Map<string, CustomerRiskSummary>();
  if (orders.length === 0) return result;

  const userIds = Array.from(new Set(orders.map((o) => o.userId)));
  const phoneSuffixes = Array.from(
    new Set(
      orders
        .map((o) => normalizePhoneKey(o.phone))
        .filter((p) => p.length >= 10)
        .map((p) => p.slice(-10))
    )
  );

  const historyRows = await prisma.order.findMany({
    where: {
      AND: [
        REAL_ORDER_FILTER,
        {
          OR: [
            { userId: { in: userIds } },
            ...phoneSuffixes.map((suffix) => ({
              customerPhone: { endsWith: suffix },
            })),
          ],
        },
      ],
    },
    select: {
      id: true,
      userId: true,
      customerPhone: true,
      status: true,
    },
  });

  // Track unique order IDs per user and per normalized phone to avoid double counting
  const byUser = new Map<
    string,
    { completed: Set<string>; cancelled: Set<string>; active: Set<string> }
  >();
  const byPhone = new Map<
    string,
    { completed: Set<string>; cancelled: Set<string>; active: Set<string> }
  >();

  const ensureBucket = (
    map: Map<
      string,
      { completed: Set<string>; cancelled: Set<string>; active: Set<string> }
    >,
    key: string
  ) => {
    let b = map.get(key);
    if (!b) {
      b = {
        completed: new Set(),
        cancelled: new Set(),
        active: new Set(),
      };
      map.set(key, b);
    }
    return b;
  };

  for (const row of historyRows) {
    const userBucket = ensureBucket(byUser, row.userId);
    const phoneKey = normalizePhoneKey(row.customerPhone);
    const phoneBucket = phoneKey ? ensureBucket(byPhone, phoneKey) : null;

    const add = (
      bucket: {
        completed: Set<string>;
        cancelled: Set<string>;
        active: Set<string>;
      }
    ) => {
      if (row.status === OrderStatus.COMPLETED) bucket.completed.add(row.id);
      else if (row.status === OrderStatus.CANCELLED) bucket.cancelled.add(row.id);
      else bucket.active.add(row.id);
    };

    add(userBucket);
    if (phoneBucket) add(phoneBucket);
  }

  for (const order of orders) {
    const phoneKey = normalizePhoneKey(order.phone);
    const userBucket = byUser.get(order.userId);
    const phoneBucket = phoneKey ? byPhone.get(phoneKey) : undefined;

    const completed = new Set<string>([
      ...(userBucket?.completed ?? []),
      ...(phoneBucket?.completed ?? []),
    ]);
    const cancelled = new Set<string>([
      ...(userBucket?.cancelled ?? []),
      ...(phoneBucket?.cancelled ?? []),
    ]);
    const active = new Set<string>([
      ...(userBucket?.active ?? []),
      ...(phoneBucket?.active ?? []),
    ]);

    result.set(
      order.id,
      computeCustomerRisk({
        completedCount: completed.size,
        cancelledCount: cancelled.size,
        activeCount: active.size,
      })
    );
  }

  return result;
}
