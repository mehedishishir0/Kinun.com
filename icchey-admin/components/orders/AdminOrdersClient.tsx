"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  Loader2,
  MapPin,
  Package,
  Printer,
  Search,
  Tag,
  X,
  XCircle,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import { OrderInvoiceModal } from "./OrderInvoiceModal";

type AdminOrderStatus =
  | "PENDING"
  | "PROCESSING"
  | "HANDED_TO_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";

interface AdminOrderItem {
  id: string;
  productId: string;
  title: string;
  slug: string;
  image: string;
  qty: number;
  unitPrice: number;
  originalPrice: number;
  isFlashDeal: boolean;
  variants: Record<string, string>;
}

interface CustomerRiskSummary {
  level: "NEW" | "LOW" | "MEDIUM" | "HIGH";
  label: string;
  successRate: number | null;
  completedCount: number;
  cancelledCount: number;
  activeCount: number;
  resolvedCount: number;
  totalOrders: number;
  codBlocked: boolean;
  requiresCodAdvance: boolean;
}

const RISK_BADGE_CLASSES: Record<CustomerRiskSummary["level"], string> = {
  NEW: "border border-border bg-surface-subtle text-on-surface-muted",
  LOW: "border border-success/30 bg-success-container text-success-text",
  MEDIUM: "border border-accent/60 bg-accent-container text-primary",
  HIGH: "border border-error/40 bg-error-container text-error-text",
};

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  groupCode: string;
  sellerName: string;
  status: AdminOrderStatus;
  updatedBy: "seller" | "admin" | null;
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
  addressLabel: string;
  items: AdminOrderItem[];
  customerRisk?: CustomerRiskSummary;
  createdAt: string;
  updatedAt: string;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const FILTER_TABS: ("ALL" | AdminOrderStatus)[] = [
  "ALL",
  "PENDING",
  "PROCESSING",
  "HANDED_TO_DELIVERY",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_LABELS: Record<"ALL" | AdminOrderStatus, string> = {
  ALL: "All",
  PENDING: "Pending",
  PROCESSING: "Processing",
  HANDED_TO_DELIVERY: "Handed to Delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const STATUS_BADGE_CLASSES: Record<AdminOrderStatus, string> = {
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

export function AdminOrdersClient() {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ALL" | AdminOrderStatus>("ALL");
  const [sellerFilter, setSellerFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [invoiceOrderId, setInvoiceOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ orders: AdminOrderRow[] }>(
          "/admin/orders",
          { method: "GET" }
        );
        if (!active) return;
        setOrders(res.orders ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError ? err.message : "Could not load orders."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const sellers = useMemo(
    () => Array.from(new Set(orders.map((o) => o.sellerName))).sort(),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeTab !== "ALL" && order.status !== activeTab) return false;
      if (sellerFilter !== "all" && order.sellerName !== sellerFilter) {
        return false;
      }
      if (needle) {
        const itemsText = order.items.map((i) => i.title).join(" ");
        const hay =
          `${order.orderNumber} ${order.customerName} ${order.customerPhone} ${order.sellerName} ${order.bkashTrxId ?? ""} ${itemsText}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [orders, activeTab, sellerFilter, query]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const invoiceOrder = useMemo(
    () => orders.find((o) => o.id === invoiceOrderId) ?? null,
    [orders, invoiceOrderId]
  );

  const updateOrderStatus = async (
    orderId: string,
    nextStatus: AdminOrderStatus
  ) => {
    setBusyId(orderId);
    try {
      const res = await apiRequest<{ order: AdminOrderRow }>(
        `/admin/orders/${orderId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? res.order : order))
      );
      notify(
        "success",
        `${res.order.orderNumber} marked as ${STATUS_LABELS[nextStatus]}.`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update order."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          All Orders
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {orders.length}
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card xl:flex-row xl:items-center xl:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`shrink-0 cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                activeTab === tab
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
              }`}
            >
              {STATUS_LABELS[tab]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              className="h-9 w-full cursor-pointer appearance-none border border-border-strong bg-surface-subtle pl-3 pr-8 text-[13px] sm:w-[170px]"
            >
              <option value="all">All Sellers</option>
              {sellers.map((seller) => (
                <option key={seller} value={seller}>
                  {seller}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted" />
          </div>

          <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary sm:w-[240px]">
            <Search className="h-3.5 w-3.5 shrink-0 text-on-surface-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search order, TrxID..."
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Customer</th>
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
                    className="px-5 py-14 text-center text-on-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading all orders...
                    </span>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-on-surface-muted"
                  >
                    No orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-surface-subtle/40"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-primary">
                        {order.orderNumber}
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        {formatDate(order.createdAt)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-primary">
                      {order.sellerName}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-on-surface">
                        {order.customerName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[12px] text-on-surface-muted tabular-nums">
                          {order.customerPhone}
                        </span>
                        {order.customerRisk && (
                          <span
                            title={`${order.customerRisk.completedCount} delivered · ${order.customerRisk.cancelledCount} cancelled/returned`}
                            className={`inline-flex px-1.5 py-0.5 text-[10px] font-semibold leading-3 ${RISK_BADGE_CLASSES[order.customerRisk.level]}`}
                          >
                            {order.customerRisk.label}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-on-surface-muted">
                        {order.upazila}, {order.district}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-[12px]">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold ${
                          order.paymentMethod === "BKASH"
                            ? "bg-success-container text-success-text"
                            : "bg-surface-subtle text-on-surface-muted border border-border"
                        }`}
                      >
                        {order.paymentMethod === "BKASH"
                          ? `bKash · ${order.paymentStatus}`
                          : "COD"}
                      </span>
                      {order.bkashTrxId && (
                        <p className="mt-0.5 text-[11px] text-on-surface-muted">
                          {order.bkashTrxId}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-primary">
                      {formatTaka(order.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[order.status]}`}
                      >
                        {STATUS_LABELS[order.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrderId(order.id)}
                          aria-label={`Print invoice ${order.orderNumber}`}
                          title="Print Invoice / Parcel Label"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          aria-label={`View ${order.orderNumber}`}
                          title="View Details"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </div>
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
          <div className="flex max-h-[90vh] w-full max-w-[740px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            {/* Modal Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-6 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[18px] font-semibold text-primary tabular-nums">
                    {selectedOrder.orderNumber}
                  </h2>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[selectedOrder.status]}`}
                  >
                    {STATUS_LABELS[selectedOrder.status]}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-on-surface-muted tabular-nums">
                  Store: <strong className="text-primary">{selectedOrder.sellerName}</strong>{" "}
                  &middot; Ref: {selectedOrder.groupCode} &middot;{" "}
                  {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInvoiceOrderId(selectedOrder.id)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-2.5 text-[12px] font-medium text-primary hover:border-primary"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6 text-[13px]">
              {/* Info Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="border border-border bg-background p-4">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <MapPin className="h-3.5 w-3.5 text-accent" />
                    <span>Customer &amp; Shipping Address</span>
                  </p>
                  <p className="mt-1.5 font-semibold text-primary">
                    {selectedOrder.customerName}
                    <span className="ml-2 bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-on-surface-muted">
                      {selectedOrder.addressLabel || "Home"}
                    </span>
                  </p>
                  <p className="text-[12px] font-medium text-on-surface tabular-nums">
                    {selectedOrder.customerPhone}
                  </p>
                  {selectedOrder.customerRisk && (
                    <div className="mt-1.5 flex flex-col gap-1">
                      <span
                        className={`inline-flex w-fit px-2 py-0.5 text-[10px] font-semibold ${RISK_BADGE_CLASSES[selectedOrder.customerRisk.level]}`}
                      >
                        {selectedOrder.customerRisk.label}
                      </span>
                      <span className="text-[11px] text-on-surface-muted tabular-nums">
                        {selectedOrder.customerRisk.completedCount} delivered ·{" "}
                        {selectedOrder.customerRisk.cancelledCount} cancelled/returned
                        {selectedOrder.customerRisk.codBlocked
                          ? " · COD auto-blocked"
                          : selectedOrder.customerRisk.requiresCodAdvance
                            ? " · Advance required"
                            : ""}
                      </span>
                    </div>
                  )}
                  <p className="mt-1 leading-5 text-on-surface-muted">
                    {selectedOrder.street}
                    <br />
                    {selectedOrder.upazila}, {selectedOrder.district}
                  </p>
                </div>

                <div className="border border-border bg-background p-4 tabular-nums">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <CreditCard className="h-3.5 w-3.5 text-primary" />
                    <span>Payment &amp; Order Meta</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold ${
                        selectedOrder.paymentMethod === "BKASH" ||
                        selectedOrder.paymentStatus === "PARTIAL"
                          ? "bg-success-container text-success-text"
                          : "border border-border bg-surface text-primary"
                      }`}
                    >
                      {selectedOrder.paymentMethod === "BKASH"
                        ? `bKash · ${selectedOrder.paymentStatus}`
                        : selectedOrder.paymentStatus === "PARTIAL"
                          ? "COD · Delivery Paid"
                          : `COD · ${selectedOrder.paymentStatus}`}
                    </span>
                    <span className="text-[12px] text-on-surface-muted">
                      {selectedOrder.district.toLowerCase() === "dhaka"
                        ? "Inside Dhaka"
                        : "Outside Dhaka"}
                    </span>
                  </div>
                  {selectedOrder.bkashTrxId && (
                    <p className="mt-1.5 text-[12px] text-on-surface">
                      TrxID:{" "}
                      <strong className="font-semibold text-primary">
                        {selectedOrder.bkashTrxId}
                      </strong>
                    </p>
                  )}
                  <p className="mt-1 text-[12px] text-on-surface-muted">
                    Last updated:{" "}
                    {selectedOrder.updatedBy
                      ? selectedOrder.updatedBy === "admin"
                        ? "Admin"
                        : "Seller"
                      : "System"}{" "}
                    · {formatDateTime(selectedOrder.updatedAt)}
                  </p>
                </div>
              </div>

              {/* Ordered Items with Images & Variants */}
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Ordered Items (
                  {selectedOrder.items.reduce((sum, i) => sum + i.qty, 0)})
                </p>
                <ul className="divide-y divide-border border border-border">
                  {selectedOrder.items.map((item) => {
                    const variantEntries = Object.entries(item.variants ?? {});
                    const hasDiscount = item.originalPrice > item.unitPrice;
                    return (
                      <li
                        key={item.id}
                        className="flex items-center gap-3.5 p-3.5 sm:p-4"
                      >
                        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle sm:h-[72px] sm:w-[72px]">
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              unoptimized
                              sizes="72px"
                              className="object-cover"
                            />
                          ) : (
                            <Package className="h-6 w-6 text-on-surface-muted" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold leading-5 text-primary">
                            {item.title}
                          </p>
                          {(variantEntries.length > 0 || item.isFlashDeal) && (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {variantEntries.map(([k, v]) => (
                                <span
                                  key={k}
                                  className="border border-border bg-surface-subtle px-2 py-0.5 text-[11px] text-on-surface-muted"
                                >
                                  {k}:{" "}
                                  <strong className="font-semibold text-primary">
                                    {v}
                                  </strong>
                                </span>
                              ))}
                              {item.isFlashDeal && (
                                <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold text-on-accent-container">
                                  Flash Deal
                                </span>
                              )}
                            </div>
                          )}
                          <p className="mt-1 text-[12px] text-on-surface-muted tabular-nums">
                            {formatTaka(item.unitPrice)} &times; {item.qty}
                            {hasDiscount && (
                              <span className="ml-2 line-through">
                                {formatTaka(item.originalPrice)}
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-[15px] font-semibold text-primary">
                            {formatTaka(item.qty * item.unitPrice)}
                          </p>
                          {hasDiscount && (
                            <p className="text-[11px] text-on-surface-muted line-through">
                              {formatTaka(item.qty * item.originalPrice)}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Price Breakdown */}
              <dl className="flex flex-col gap-2 border border-border bg-background p-4 text-[13px] tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-on-surface-muted">Subtotal</dt>
                  <dd className="font-medium text-on-surface">
                    {formatTaka(selectedOrder.subtotal)}
                  </dd>
                </div>
                {selectedOrder.voucherDiscount > 0 && (
                  <div className="flex justify-between gap-2 text-success-text">
                    <dt className="inline-flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" />
                      <span>
                        Promo Code{" "}
                        {selectedOrder.promoCode
                          ? `(${selectedOrder.promoCode})`
                          : ""}
                      </span>
                    </dt>
                    <dd className="font-semibold">
                      -{formatTaka(selectedOrder.voucherDiscount)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-on-surface-muted">
                    Delivery Fee (
                    {selectedOrder.district.toLowerCase() === "dhaka"
                      ? "Inside Dhaka"
                      : "Outside Dhaka"}
                    )
                  </dt>
                  <dd className="font-medium text-on-surface">
                    {selectedOrder.deliveryFee === 0
                      ? "Free"
                      : formatTaka(selectedOrder.deliveryFee)}
                  </dd>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-border pt-2.5">
                  <dt className="text-[15px] font-semibold text-primary">
                    Total Payable
                  </dt>
                  <dd className="text-[20px] font-semibold text-primary">
                    {formatTaka(selectedOrder.totalAmount)}
                  </dd>
                </div>
                {selectedOrder.paymentMethod === "COD" &&
                  (selectedOrder.advancePaidAmount ?? 0) > 0 && (
                    <>
                      <div className="flex items-center justify-between gap-2 text-[13px] text-success-text">
                        <dt>Advance Paid (Delivery via bKash)</dt>
                        <dd className="font-semibold">
                          -{formatTaka(selectedOrder.advancePaidAmount ?? 0)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[14px] font-semibold text-primary">
                        <dt>Collect on Delivery</dt>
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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                {selectedOrder.status !== "COMPLETED" && (
                  <button
                    type="button"
                    disabled={busyId === selectedOrder.id}
                    onClick={() =>
                      void updateOrderStatus(selectedOrder.id, "COMPLETED")
                    }
                    className="inline-flex h-8 cursor-pointer items-center gap-1 bg-success px-3 text-[12px] font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark Completed</span>
                  </button>
                )}
                {selectedOrder.status !== "CANCELLED" && (
                  <button
                    type="button"
                    disabled={busyId === selectedOrder.id}
                    onClick={() =>
                      void updateOrderStatus(selectedOrder.id, "CANCELLED")
                    }
                    className="inline-flex h-8 cursor-pointer items-center gap-1 border border-error/40 bg-surface px-3 text-[12px] font-semibold text-error-text hover:bg-error-container disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="h-8 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {invoiceOrder && (
        <OrderInvoiceModal
          order={invoiceOrder}
          onClose={() => setInvoiceOrderId(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : "border-error/20 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" />
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
