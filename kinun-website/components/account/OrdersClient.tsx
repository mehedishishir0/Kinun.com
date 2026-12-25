"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";
import {
  ACCOUNT_ORDERS,
  type AccountOrder,
  type AccountOrderStatus,
} from "@/data/account";

const STATUS_TABS: ("All" | AccountOrderStatus)[] = [
  "All",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const STATUS_BADGE_CLASSES: Record<AccountOrderStatus, string> = {
  Delivered: "bg-success-container text-success-text",
  Shipped: "bg-accent-container text-on-accent-container",
  Processing: "bg-primary-container text-primary",
  Cancelled: "bg-error-container text-error-text",
};

export function OrdersClient() {
  const [activeTab, setActiveTab] = useState<"All" | AccountOrderStatus>("All");
  const [selectedOrder, setSelectedOrder] = useState<AccountOrder | null>(null);

  const filteredOrders = useMemo(() => {
    if (activeTab === "All") return ACCOUNT_ORDERS;
    return ACCOUNT_ORDERS.filter((order) => order.status === activeTab);
  }, [activeTab]);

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
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-[14px] text-on-surface-muted"
                  >
                    No orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors duration-150 hover:bg-surface-subtle/40"
                  >
                    <td className="px-5 py-4 font-semibold text-primary tabular-nums">
                      {order.id}
                    </td>
                    <td className="px-5 py-4 text-on-surface-muted tabular-nums">
                      {order.date}
                    </td>
                    <td className="px-5 py-4 text-on-surface">{order.seller}</td>
                    <td className="px-5 py-4 font-semibold text-primary tabular-nums">
                      {formatTaka(order.total)}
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

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.id} details`}
        >
          <button
            type="button"
            aria-label="Close order details"
            onClick={() => setSelectedOrder(null)}
            className="flex-1 bg-primary/40"
          />
          <div className="flex h-full w-full max-w-[440px] flex-col border-l border-border bg-surface shadow-card-hover">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <h2 className="text-[16px] font-semibold text-primary tabular-nums">
                  {selectedOrder.id}
                </h2>
                <span
                  className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[selectedOrder.status]}`}
                >
                  {selectedOrder.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
              {/* Items */}
              <div className="flex flex-col gap-3">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Items
                </span>
                <ul className="divide-y divide-border border border-border">
                  {selectedOrder.items.map((item) => (
                    <li key={item.title} className="flex items-center gap-3 p-3">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden bg-surface-subtle">
                        <Image
                          src={item.image}
                          alt={item.title}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-primary">
                          {item.title}
                        </p>
                        <p className="text-[12px] text-on-surface-muted tabular-nums">
                          Qty {item.qty}
                        </p>
                      </div>
                      <span className="shrink-0 text-[13px] font-semibold text-primary tabular-nums">
                        {formatTaka(item.price)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Meta */}
              <dl className="divide-y divide-border border border-border text-[13px]">
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-on-surface-muted">Date</dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selectedOrder.date}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-on-surface-muted">Seller</dt>
                  <dd className="font-medium text-primary">
                    {selectedOrder.seller}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-on-surface-muted">Payment</dt>
                  <dd className="font-medium text-primary">
                    {selectedOrder.payment}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-on-surface-muted">Address</dt>
                  <dd className="max-w-[240px] text-right font-medium text-primary">
                    {selectedOrder.address}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 bg-surface-subtle/60 px-4 py-3">
                  <dt className="font-semibold text-primary">Total</dt>
                  <dd className="font-semibold text-primary tabular-nums">
                    {formatTaka(selectedOrder.total)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
