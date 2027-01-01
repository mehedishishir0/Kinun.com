"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2, MapPin, Package, X } from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";
import { ApiError, apiRequest } from "@/lib/api";

type OrderStatus =
  | "PENDING"
  | "PROCESSING"
  | "HANDED_TO_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";

interface CustomerOrderItem {
  id: string;
  productId: string;
  title: string;
  slug: string;
  image: string;
  variants: Record<string, string>;
  qty: number;
  unitPrice: number;
}

interface CustomerOrder {
  id: string;
  orderNumber: string;
  sellerName: string;
  status: OrderStatus;
  paymentMethod: "COD" | "BKASH";
  paymentStatus: string;
  bkashTrxId: string | null;
  subtotal: number;
  voucherDiscount: number;
  deliveryFee: number;
  totalAmount: number;
  advancePaidAmount?: number;
  dueAmount?: number;
  promoCode: string | null;
  customerName: string;
  customerPhone: string;
  district: string;
  upazila: string;
  street: string;
  items: CustomerOrderItem[];
  createdAt: string;
}

const STATUS_TABS: ("ALL" | OrderStatus)[] = [
  "ALL",
  "PENDING",
  "PROCESSING",
  "HANDED_TO_DELIVERY",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_LABELS: Record<"ALL" | OrderStatus, string> = {
  ALL: "All",
  PENDING: "Pending",
  PROCESSING: "Processing",
  HANDED_TO_DELIVERY: "Shipped",
  COMPLETED: "Delivered",
  CANCELLED: "Cancelled",
};

const STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  PENDING: "bg-surface-subtle text-on-surface-muted border border-border",
  PROCESSING: "bg-primary-container text-primary",
  HANDED_TO_DELIVERY: "bg-accent-container text-on-accent-container",
  COMPLETED: "bg-success-container text-success-text",
  CANCELLED: "bg-error-container text-error-text",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function OrdersClient() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ALL" | OrderStatus>("ALL");
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(
    null
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ orders: CustomerOrder[] }>(
          "/account/orders",
          { method: "GET" }
        );
        if (!active) return;
        setOrders(res.orders ?? []);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Could not load your orders."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredOrders = useMemo(() => {
    if (activeTab === "ALL") return orders;
    return orders.filter((order) => order.status === activeTab);
  }, [activeTab, orders]);

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          My Orders
        </h1>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors duration-150 ${
                  isActive
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                }`}
              >
                {STATUS_LABELS[tab]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="border border-error/25 bg-error-container px-4 py-2.5 text-[13px] font-medium text-error-text">
          {error}
        </div>
      )}

      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Payment</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-[13px] text-on-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading orders...
                    </span>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-[14px] text-on-surface-muted"
                  >
                    No orders found.{" "}
                    <Link
                      href="/products"
                      className="font-semibold text-primary underline underline-offset-4"
                    >
                      Start shopping
                    </Link>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors duration-150 hover:bg-surface-subtle/40"
                  >
                    <td className="px-5 py-4 font-semibold text-primary">
                      {order.orderNumber}
                    </td>
                    <td className="px-5 py-4 text-on-surface-muted">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-on-surface">
                      {order.sellerName}
                    </td>
                    <td className="px-5 py-4 text-[12px]">
                      <span className="font-medium text-primary">
                        {order.paymentMethod === "BKASH" ? "bKash" : "COD"}
                      </span>
                      <span className="ml-1.5 text-on-surface-muted">
                        ({order.paymentStatus})
                      </span>
                    </td>
                    <td className="px-5 py-4 font-semibold text-primary">
                      {formatTaka(order.totalAmount)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[order.status]}`}
                      >
                        {STATUS_LABELS[order.status]}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="cursor-pointer border border-border bg-surface px-3 py-1.5 text-[12px] font-semibold text-primary transition-colors hover:border-primary"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90vh] w-full max-w-[620px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-primary tabular-nums">
                  {selectedOrder.orderNumber}
                </h2>
                <p className="text-[12px] text-on-surface-muted">
                  {selectedOrder.sellerName} &middot;{" "}
                  {formatDate(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6 text-[13px]">
              <div className="border border-border bg-background p-4">
                <p className="inline-flex items-center gap-1.5 font-semibold text-primary">
                  <MapPin className="h-4 w-4 text-accent" />
                  <span>Delivery Address</span>
                </p>
                <p className="mt-1 font-medium text-on-surface">
                  {selectedOrder.customerName} ·{" "}
                  <span className="tabular-nums">
                    {selectedOrder.customerPhone}
                  </span>
                </p>
                <p className="text-on-surface-muted">
                  {selectedOrder.street}, {selectedOrder.upazila},{" "}
                  {selectedOrder.district}
                </p>
              </div>

              <ul className="divide-y divide-border border border-border">
                {selectedOrder.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 p-3.5">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden border border-border bg-surface-subtle">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.title}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <Package className="m-auto h-5 w-5 text-on-surface-muted" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-primary">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-on-surface-muted tabular-nums">
                        {formatTaka(item.unitPrice)} &times; {item.qty}
                      </p>
                    </div>
                    <p className="font-semibold text-primary tabular-nums">
                      {formatTaka(item.unitPrice * item.qty)}
                    </p>
                  </li>
                ))}
              </ul>

              <dl className="flex flex-col gap-1.5 border-t border-border pt-3 tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-on-surface-muted">Payment</dt>
                  <dd className="font-medium text-primary">
                    {selectedOrder.paymentMethod === "BKASH"
                      ? `bKash (${selectedOrder.paymentStatus})`
                      : selectedOrder.paymentStatus === "PARTIAL"
                        ? "COD (Delivery Paid via bKash)"
                        : "Cash on Delivery"}
                    {selectedOrder.bkashTrxId
                      ? ` · ${selectedOrder.bkashTrxId}`
                      : ""}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-on-surface-muted">Subtotal</dt>
                  <dd>{formatTaka(selectedOrder.subtotal)}</dd>
                </div>
                {selectedOrder.voucherDiscount > 0 && (
                  <div className="flex justify-between text-success-text">
                    <dt>
                      Promo{" "}
                      {selectedOrder.promoCode
                        ? `(${selectedOrder.promoCode})`
                        : ""}
                    </dt>
                    <dd>-{formatTaka(selectedOrder.voucherDiscount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-on-surface-muted">Delivery Fee</dt>
                  <dd>
                    {selectedOrder.deliveryFee === 0
                      ? "Free"
                      : formatTaka(selectedOrder.deliveryFee)}
                  </dd>
                </div>
                <div className="mt-1 flex justify-between border-t border-border pt-2 text-[15px] font-semibold text-primary">
                  <dt>Total</dt>
                  <dd>{formatTaka(selectedOrder.totalAmount)}</dd>
                </div>
                {selectedOrder.paymentMethod === "COD" &&
                  (selectedOrder.advancePaidAmount ?? 0) > 0 && (
                    <>
                      <div className="flex justify-between text-[13px] text-success-text">
                        <dt>Paid via bKash (Delivery)</dt>
                        <dd>-{formatTaka(selectedOrder.advancePaidAmount ?? 0)}</dd>
                      </div>
                      <div className="flex justify-between text-[14px] font-semibold text-primary">
                        <dt>Due on Delivery</dt>
                        <dd>
                          {formatTaka(
                            selectedOrder.dueAmount ??
                              Math.max(
                                0,
                                selectedOrder.totalAmount -
                                  (selectedOrder.advancePaidAmount ?? 0)
                              )
                          )}
                        </dd>
                      </div>
                    </>
                  )}
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
