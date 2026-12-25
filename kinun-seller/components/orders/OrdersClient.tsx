"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Eye,
  Lock,
  Printer,
  Search,
  X,
} from "lucide-react";
import { INITIAL_SELLER_ORDERS } from "@/data/orders";
import { formatTaka } from "@/lib/format";
import type { SellerOrder, SellerOrderStatus } from "@/types/seller";

const FILTER_TABS: ("All" | SellerOrderStatus)[] = [
  "All",
  "Pending",
  "Processing",
  "Handed to Delivery",
  "Completed",
  "Cancelled",
];

const SELLER_ALLOWED_STATUSES: SellerOrderStatus[] = [
  "Processing",
  "Handed to Delivery",
  "Cancelled",
];

const STATUS_BADGE_CLASSES: Record<SellerOrderStatus, string> = {
  Pending: "bg-surface-subtle text-on-surface-muted border border-border",
  Processing: "bg-primary-container text-primary",
  "Handed to Delivery": "bg-accent-container text-on-accent-container",
  Completed: "bg-success-container text-success-text",
  Cancelled: "bg-error-container text-error-text",
};

function getOrderSubtotal(order: SellerOrder): number {
  return order.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
}

function getOrderTotal(order: SellerOrder): number {
  const subtotal = getOrderSubtotal(order);
  return Math.max(0, subtotal - order.voucherDiscount + order.deliveryFee);
}

function getOrderQty(order: SellerOrder): number {
  return order.items.reduce((sum, item) => sum + item.qty, 0);
}

function isSellerLocked(order: SellerOrder): boolean {
  return order.status === "Completed" || order.updatedBy === "admin";
}

export function OrdersClient() {
  const [orders, setOrders] = useState<SellerOrder[]>(INITIAL_SELLER_ORDERS);
  const [activeTab, setActiveTab] = useState<"All" | SellerOrderStatus>("All");
  const [query, setQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);

  const filteredOrders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeTab !== "All" && order.status !== activeTab) return false;
      if (needle) {
        const itemsText = order.items.map((i) => i.title).join(" ");
        const hay =
          `${order.id} ${order.customerName} ${order.customerPhone} ${itemsText}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [orders, activeTab, query]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const openOrderModal = (id: string) => {
    setSelectedOrderId(id);
    setShowInvoice(false);
  };

  const closeModal = () => {
    setSelectedOrderId(null);
    setShowInvoice(false);
  };

  const handleSellerStatusUpdate = (
    orderId: string,
    nextStatus: SellerOrderStatus
  ) => {
    if (!SELLER_ALLOWED_STATUSES.includes(nextStatus)) return;
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        if (isSellerLocked(order)) return order;
        return { ...order, status: nextStatus, updatedBy: "seller" };
      })
    );
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Orders
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {orders.length}
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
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

        <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary lg:w-[260px]">
          <Search
            className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order, customer, product..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Orders Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5">Customer</th>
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
                    colSpan={8}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const firstItem = order.items[0];
                  const extraCount = order.items.length - 1;
                  const locked = isSellerLocked(order);

                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      <td className="px-5 py-4 font-semibold text-primary tabular-nums">
                        {order.id}
                      </td>
                      <td className="px-5 py-4">
                        <p className="max-w-[230px] truncate font-medium text-on-surface">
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
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[order.status]}`}
                        >
                          {locked && (
                            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>{order.status}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderModal(order.id)}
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
          <div className="flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden border border-border bg-surface shadow-card-hover">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                {showInvoice && (
                  <button
                    type="button"
                    onClick={() => setShowInvoice(false)}
                    aria-label="Back to order details"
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
                /* =============== PRINTABLE INVOICE =============== */
                <div
                  id="printable-invoice"
                  className="flex flex-col gap-6 border border-border bg-surface p-6"
                >
                  {/* Invoice Top */}
                  <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                    <div>
                      <p className="text-[20px] font-semibold tracking-[-0.02em] text-primary">
                        Kinun
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        Nordic Audio Official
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

                  {/* Billing / Delivery */}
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

                  {/* Invoice Items Table */}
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

                  {/* Invoice Totals */}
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
                          Voucher{" "}
                          {selectedOrder.voucherCode
                            ? `(${selectedOrder.voucherCode})`
                            : ""}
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
                /* =============== ORDER DETAILS VIEW =============== */
                <div className="flex flex-col gap-5">
                  {/* Customer & Delivery */}
                  <div className="grid grid-cols-1 gap-4 border border-border bg-background p-4 text-[13px] sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        Customer
                      </span>
                      <p className="font-semibold text-primary">
                        {selectedOrder.customerName}
                      </p>
                      <p className="text-on-surface tabular-nums">
                        {selectedOrder.customerPhone}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        Delivery Address
                      </span>
                      <p className="text-on-surface">
                        {selectedOrder.deliveryAddress}
                      </p>
                      <p className="text-on-surface-muted">
                        {selectedOrder.deliveryArea} &middot;{" "}
                        {selectedOrder.paymentMethod}
                      </p>
                    </div>
                  </div>

                  {/* Ordered Items */}
                  <div className="overflow-hidden border border-border">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        <tr>
                          <th className="px-4 py-2.5">Product</th>
                          <th className="px-3 py-2.5 text-center">Qty</th>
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
                            <td className="px-4 py-3 text-right font-semibold text-primary">
                              {formatTaka(item.qty * item.unitPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals */}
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

                  {/* Seller Status Controls */}
                  <div className="flex flex-col gap-2.5 border-t border-border pt-4">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
                      Update Status
                    </span>

                    {isSellerLocked(selectedOrder) ? (
                      <div className="flex items-center gap-2 border border-border bg-surface-subtle px-3.5 py-2.5 text-[13px] font-medium text-on-surface-muted">
                        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {selectedOrder.status === "Completed"
                            ? "Completed orders cannot be changed."
                            : "Updated by admin — status is locked."}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {SELLER_ALLOWED_STATUSES.map((statusOption) => {
                          const isActive = selectedOrder.status === statusOption;
                          return (
                            <button
                              key={statusOption}
                              type="button"
                              onClick={() =>
                                handleSellerStatusUpdate(
                                  selectedOrder.id,
                                  statusOption
                                )
                              }
                              aria-pressed={isActive}
                              className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 border px-3 text-[12px] font-semibold transition-colors ${
                                isActive
                                  ? statusOption === "Cancelled"
                                    ? "border-error bg-error text-on-primary"
                                    : "border-primary bg-primary text-on-primary"
                                  : "border-border-strong bg-surface text-primary hover:border-primary"
                              }`}
                            >
                              {isActive && (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{statusOption}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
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
                    onClick={handlePrint}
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
    </div>
  );
}
