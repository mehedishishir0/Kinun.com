"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  Printer,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { INITIAL_ADMIN_ORDERS } from "@/data/orders";
import { formatTaka } from "@/lib/format";
import type { AdminOrder, AdminOrderStatus } from "@/types/admin";

const FILTER_TABS: ("All" | AdminOrderStatus)[] = [
  "All",
  "Pending",
  "Processing",
  "Handed to Delivery",
  "Completed",
  "Cancelled",
];

const STATUS_BADGE_CLASSES: Record<AdminOrderStatus, string> = {
  Pending: "bg-surface-subtle text-on-surface-muted border border-border",
  Processing: "bg-primary-container text-primary",
  "Handed to Delivery": "bg-accent-container text-on-accent-container",
  Completed: "bg-success-container text-success-text",
  Cancelled: "bg-error-container text-error-text",
};

function getOrderSubtotal(order: AdminOrder): number {
  return order.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
}

function getOrderTotal(order: AdminOrder): number {
  const subtotal = getOrderSubtotal(order);
  return Math.max(0, subtotal - order.voucherDiscount + order.deliveryFee);
}

function getOrderQty(order: AdminOrder): number {
  return order.items.reduce((sum, item) => sum + item.qty, 0);
}

export function AdminOrdersClient() {
  const [orders, setOrders] = useState<AdminOrder[]>(INITIAL_ADMIN_ORDERS);
  const [activeTab, setActiveTab] = useState<"All" | AdminOrderStatus>("All");
  const [sellerFilter, setSellerFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const sellers = useMemo(
    () => Array.from(new Set(orders.map((o) => o.sellerName))).sort(),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeTab !== "All" && order.status !== activeTab) return false;
      if (sellerFilter !== "all" && order.sellerName !== sellerFilter) {
        return false;
      }
      if (needle) {
        const itemsText = order.items.map((i) => i.title).join(" ");
        const hay =
          `${order.id} ${order.customerName} ${order.customerPhone} ${order.sellerName} ${itemsText}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [orders, activeTab, sellerFilter, query]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const updateOrderStatus = (orderId: string, nextStatus: AdminOrderStatus) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? { ...order, status: nextStatus, updatedBy: "admin" }
          : order
      )
    );
    notify(`${orderId} marked as ${nextStatus}.`);
  };

  const closeModal = () => {
    setSelectedOrderId(null);
    setShowInvoice(false);
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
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
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  isActive
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary sm:w-[240px]">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search order, buyer, seller..."
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
          </div>

          <div className="relative sm:w-[200px]">
            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              aria-label="Filter by seller"
              className="h-9 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] font-medium text-primary focus:border-primary focus:outline-none"
            >
              <option value="all">All Sellers</option>
              {sellers.map((seller) => (
                <option key={seller} value={seller}>
                  {seller}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Qty</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const firstItem = order.items[0];
                  const extraCount = order.items.length - 1;

                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      <td className="px-5 py-4 font-semibold text-primary tabular-nums">
                        {order.id}
                      </td>
                      <td className="px-5 py-4">
                        <p className="max-w-[210px] truncate font-medium text-on-surface">
                          {firstItem?.title}
                        </p>
                        {extraCount > 0 ? (
                          <p className="text-[11px] text-on-surface-muted tabular-nums">
                            +{extraCount} more item{extraCount > 1 ? "s" : ""}
                          </p>
                        ) : (
                          firstItem?.variant && (
                            <p className="text-[11px] text-on-surface-muted">
                              {firstItem.variant}
                            </p>
                          )
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-primary">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-on-surface-muted tabular-nums">
                          {order.customerPhone}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-on-surface-muted">
                        {order.sellerName}
                      </td>
                      <td className="px-5 py-4 font-medium text-on-surface tabular-nums">
                        {getOrderQty(order)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-primary tabular-nums">
                        {formatTaka(getOrderTotal(order))}
                      </td>
                      <td className="px-5 py-4 text-on-surface-muted tabular-nums">
                        {order.date}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[order.status]}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setShowInvoice(false);
                          }}
                          aria-label={`View order ${order.id}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Order Details / Invoice Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.id}`}
        >
          <div className="flex max-h-[92vh] w-full max-w-[720px] flex-col overflow-hidden border border-border bg-surface shadow-card-hover">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                {showInvoice && (
                  <button
                    type="button"
                    onClick={() => setShowInvoice(false)}
                    aria-label="Back to details"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-primary hover:border-primary"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <h2 className="text-[16px] font-semibold text-primary tabular-nums">
                  {showInvoice
                    ? `Invoice ${selectedOrder.id}`
                    : `Order ${selectedOrder.id}`}
                </h2>
                <span
                  className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[selectedOrder.status]}`}
                >
                  {selectedOrder.status}
                </span>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {showInvoice ? (
                <div
                  id="printable-invoice"
                  className="flex flex-col gap-6 border border-border bg-surface p-6"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                    <div>
                      <p className="text-[20px] font-semibold tracking-[-0.02em] text-primary">
                        Kinun
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        {selectedOrder.sellerName}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-[16px] font-semibold uppercase tracking-[0.06em] text-primary">
                        Invoice
                      </p>
                      <p className="text-[13px] font-medium text-on-surface">
                        {selectedOrder.id}
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        {selectedOrder.date}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        Delivery To
                      </span>
                      <p className="font-semibold text-primary">
                        {selectedOrder.customerName}
                      </p>
                      <p className="text-on-surface tabular-nums">
                        {selectedOrder.customerPhone}
                      </p>
                      <p className="text-on-surface-muted">
                        {selectedOrder.deliveryAddress}
                      </p>
                      <p className="text-on-surface-muted">
                        {selectedOrder.deliveryArea}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1 sm:text-right">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        Payment
                      </span>
                      <p className="font-semibold text-primary">
                        {selectedOrder.paymentMethod}
                      </p>
                      <p className="text-on-surface-muted">
                        Status: {selectedOrder.status}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-hidden border border-border">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        <tr>
                          <th className="px-4 py-2.5">Product</th>
                          <th className="px-3 py-2.5 text-center">Qty</th>
                          <th className="px-3 py-2.5 text-right">Price</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {selectedOrder.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-3">
                              <p className="font-medium text-primary">
                                {item.title}
                              </p>
                              {item.variant && (
                                <p className="text-[11px] text-on-surface-muted">
                                  {item.variant}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-3 text-center text-on-surface">
                              {item.qty}
                            </td>
                            <td className="px-3 py-3 text-right text-on-surface">
                              {formatTaka(item.unitPrice)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-primary">
                              {formatTaka(item.qty * item.unitPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <dl className="ml-auto flex w-full max-w-[260px] flex-col gap-2 text-[13px] tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-on-surface-muted">Subtotal</dt>
                      <dd className="font-medium text-on-surface">
                        {formatTaka(getOrderSubtotal(selectedOrder))}
                      </dd>
                    </div>
                    {selectedOrder.voucherDiscount > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-on-surface-muted">
                          Voucher ({selectedOrder.voucherCode})
                        </dt>
                        <dd className="font-medium text-success-text">
                          -{formatTaka(selectedOrder.voucherDiscount)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-on-surface-muted">Delivery Fee</dt>
                      <dd className="font-medium text-on-surface">
                        {formatTaka(selectedOrder.deliveryFee)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-primary pt-2.5 text-[15px] font-semibold text-primary">
                      <dt>Grand Total</dt>
                      <dd>{formatTaka(getOrderTotal(selectedOrder))}</dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  {/* Customer & Seller Cards */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1 border border-border bg-background p-4 text-[13px]">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        Customer
                      </span>
                      <p className="font-semibold text-primary">
                        {selectedOrder.customerName}
                      </p>
                      <p className="text-on-surface tabular-nums">
                        {selectedOrder.customerPhone}
                      </p>
                      <p className="text-on-surface-muted">
                        {selectedOrder.deliveryAddress}
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        {selectedOrder.deliveryArea} &middot;{" "}
                        {selectedOrder.paymentMethod}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1 border border-border bg-background p-4 text-[13px]">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        Seller
                      </span>
                      <p className="font-semibold text-primary">
                        {selectedOrder.sellerName}
                      </p>
                      <p className="text-on-surface tabular-nums">
                        {selectedOrder.sellerPhone}
                      </p>
                      <p className="text-on-surface-muted">
                        {selectedOrder.sellerAddress}
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        Updated by: {selectedOrder.updatedBy}
                      </p>
                    </div>
                  </div>

                  {/* Products Table */}
                  <div className="overflow-hidden border border-border">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        <tr>
                          <th className="px-4 py-2.5">Product</th>
                          <th className="px-3 py-2.5 text-center">Qty</th>
                          <th className="px-3 py-2.5 text-right">Unit</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {selectedOrder.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-primary">
                                {item.title}
                              </p>
                              {item.variant && (
                                <p className="text-[12px] text-on-surface-muted">
                                  {item.variant}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-3 text-center text-on-surface">
                              {item.qty}
                            </td>
                            <td className="px-3 py-3 text-right text-on-surface">
                              {formatTaka(item.unitPrice)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-primary">
                              {formatTaka(item.qty * item.unitPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Billing Summary */}
                  <dl className="flex flex-col gap-2 border border-border bg-surface-subtle/40 p-4 text-[13px] tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-on-surface-muted">Subtotal</dt>
                      <dd className="font-medium text-on-surface">
                        {formatTaka(getOrderSubtotal(selectedOrder))}
                      </dd>
                    </div>
                    {selectedOrder.voucherDiscount > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-on-surface-muted">
                          Voucher ({selectedOrder.voucherCode})
                        </dt>
                        <dd className="font-medium text-success-text">
                          -{formatTaka(selectedOrder.voucherDiscount)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-on-surface-muted">Delivery Fee</dt>
                      <dd className="font-medium text-on-surface">
                        {formatTaka(selectedOrder.deliveryFee)}
                      </dd>
                    </div>
                    <div className="mt-1 flex justify-between border-t border-border pt-2.5 text-[15px] font-semibold text-primary">
                      <dt>Total</dt>
                      <dd>{formatTaka(getOrderTotal(selectedOrder))}</dd>
                    </div>
                  </dl>

                  {/* Admin Status Controls */}
                  <div className="flex flex-col gap-2.5 border-t border-border pt-4">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
                      Admin Action
                    </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateOrderStatus(selectedOrder.id, "Completed")
                        }
                        disabled={selectedOrder.status === "Completed"}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 bg-success px-4 text-[13px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Mark Completed</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateOrderStatus(selectedOrder.id, "Cancelled")
                        }
                        disabled={selectedOrder.status === "Cancelled"}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 bg-error px-4 text-[13px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Mark Cancelled</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-subtle/50 px-5 py-3.5">
              {showInvoice ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowInvoice(false)}
                    className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Print Invoice</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInvoice(true)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Invoice</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border border-success/20 bg-success-container px-4 py-3 text-[13px] font-medium text-success-text shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm"
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
