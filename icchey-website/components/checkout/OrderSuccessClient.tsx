"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Loader2, MapPin, Package } from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";
import { trackPurchase } from "@/lib/analytics";
import { apiRequest } from "@/lib/api";

interface ReceiptResponse {
  group: {
    groupCode: string;
    paymentMethod: "COD" | "BKASH";
    paymentStatus: string;
    bkashTrxId: string | null;
    subtotal: number;
    discountAmount: number;
    deliveryFee: number;
    totalAmount: number;
    advancePaidAmount?: number;
    dueAmount?: number;
    promoCode: string | null;
    recipient: string;
    phone: string;
    district: string;
    upazila: string;
    street: string;
    createdAt: string;
  };
  orders: Array<{
    id: string;
    orderNumber: string;
    sellerName: string;
    totalAmount: number;
  }>;
}

export function OrderSuccessClient() {
  const searchParams = useSearchParams();
  const orderCode = searchParams.get("order") ?? "";
  const [receipt, setReceipt] = useState<ReceiptResponse | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(orderCode));

  useEffect(() => {
    if (!orderCode) return;
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<ReceiptResponse>(
          `/orders/receipt/${encodeURIComponent(orderCode)}`,
          { method: "GET" }
        );
        if (!active) return;
        setReceipt(res);
        trackPurchase({
          orderCode: res.group.groupCode,
          value: res.group.totalAmount,
          numItems: res.orders.length,
        });
      } catch {
        // leave basic confirmation visible
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [orderCode]);

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-xl items-center justify-center gap-2 border border-border bg-surface p-12 text-[13px] text-on-surface-muted shadow-card">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading order confirmation...</span>
      </div>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-6 border border-border border-t-2 border-t-success bg-surface p-6 shadow-card sm:p-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-14 w-14 items-center justify-center bg-success-container text-success-text">
          <Check className="h-7 w-7" strokeWidth={2.25} />
        </span>
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary">
          Order Placed Successfully
        </h1>
        <p className="max-w-md text-[14px] text-on-surface-muted">
          Thank you for shopping with Icchey. Your order has been sent to the
          seller and is now awaiting confirmation.
        </p>
      </div>

      {receipt && (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-1 gap-3 border border-border bg-background p-4 text-[13px] sm:grid-cols-2 tabular-nums">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                Order Reference
              </dt>
              <dd className="mt-0.5 font-semibold text-primary">
                {receipt.group.groupCode}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                Payment Method
              </dt>
              <dd className="mt-0.5 font-semibold text-primary">
                {receipt.group.paymentMethod === "BKASH"
                  ? `bKash (${receipt.group.paymentStatus})`
                  : receipt.group.paymentStatus === "PARTIAL"
                    ? "COD · Delivery Paid via bKash"
                    : "Cash on Delivery"}
              </dd>
            </div>
            {receipt.group.paymentStatus === "PARTIAL" &&
              (receipt.group.advancePaidAmount ?? 0) > 0 && (
                <>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                      Delivery Paid (bKash)
                    </dt>
                    <dd className="mt-0.5 font-semibold text-success-text">
                      {formatTaka(receipt.group.advancePaidAmount ?? 0)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                      Due on Delivery
                    </dt>
                    <dd className="mt-0.5 font-semibold text-primary">
                      {formatTaka(
                        receipt.group.dueAmount ??
                          Math.max(
                            0,
                            receipt.group.totalAmount -
                              (receipt.group.advancePaidAmount ?? 0)
                          )
                      )}
                    </dd>
                  </div>
                </>
              )}
            {receipt.group.bkashTrxId && (
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  bKash TrxID
                </dt>
                <dd className="mt-0.5 font-semibold text-primary">
                  {receipt.group.bkashTrxId}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                Total Amount
              </dt>
              <dd className="mt-0.5 font-semibold text-primary">
                {formatTaka(receipt.group.totalAmount)}
              </dd>
            </div>
          </dl>

          <div className="border border-border p-4 text-[13px]">
            <p className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <MapPin className="h-4 w-4 text-accent" />
              <span>Delivery Address</span>
            </p>
            <p className="mt-1.5 text-on-surface">
              {receipt.group.recipient} ·{" "}
              <span className="tabular-nums">{receipt.group.phone}</span>
            </p>
            <p className="text-on-surface-muted">
              {receipt.group.street}, {receipt.group.upazila},{" "}
              {receipt.group.district}
            </p>
          </div>

          {receipt.orders.length > 0 && (
            <div className="border border-border p-4 text-[13px]">
              <p className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <Package className="h-4 w-4 text-primary" />
                <span>Seller Order(s)</span>
              </p>
              <ul className="mt-2 divide-y divide-border tabular-nums">
                {receipt.orders.map((order) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <span>
                      <strong className="text-primary">
                        {order.orderNumber}
                      </strong>{" "}
                      <span className="text-on-surface-muted">
                        — {order.sellerName}
                      </span>
                    </span>
                    <span className="font-semibold text-primary">
                      {formatTaka(order.totalAmount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <Link
          href="/account/orders"
          className="inline-flex h-11 items-center bg-primary px-6 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
        >
          View My Orders
        </Link>
        <Link
          href="/products"
          className="inline-flex h-11 items-center border border-border-strong bg-surface px-6 text-[13px] font-semibold text-primary hover:border-primary"
        >
          Continue Shopping
        </Link>
      </div>
    </section>
  );
}
