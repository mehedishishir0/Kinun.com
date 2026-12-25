"use client";

import Link from "next/link";
import { ArrowRight, Heart, Package, ShoppingBag, Wallet } from "lucide-react";
import { OrderStatusChart } from "@/components/account/OrderStatusChart";
import { SpendingChart } from "@/components/account/SpendingChart";
import { formatTaka, useCart } from "@/components/cart/CartContext";

type OrderStatus = "Delivered" | "Shipped" | "Processing" | "Cancelled";

const RECENT_ORDERS: {
  id: string;
  date: string;
  items: number;
  total: number;
  status: OrderStatus;
}[] = [
  {
    id: "#VM-2048",
    date: "Dec 21, 2026",
    items: 2,
    total: 17900,
    status: "Shipped",
  },
  {
    id: "#VM-2039",
    date: "Dec 14, 2026",
    items: 1,
    total: 13800,
    status: "Processing",
  },
  {
    id: "#VM-2017",
    date: "Nov 29, 2026",
    items: 3,
    total: 24500,
    status: "Delivered",
  },
  {
    id: "#VM-1994",
    date: "Nov 12, 2026",
    items: 1,
    total: 6800,
    status: "Delivered",
  },
];

const STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  Delivered: "bg-success-container text-success-text",
  Shipped: "bg-accent-container text-on-accent-container",
  Processing: "bg-primary-container text-primary",
  Cancelled: "bg-error-container text-error-text",
};

export function DashboardClient() {
  const { savedSlugs } = useCart();

  const stats = [
    {
      label: "Total Orders",
      value: "18",
      icon: ShoppingBag,
    },
    {
      label: "Active Orders",
      value: "3",
      icon: Package,
    },
    {
      label: "Total Spent",
      value: formatTaka(64500),
      icon: Wallet,
    },
    {
      label: "Wishlist",
      value: String(savedSlugs.length),
      icon: Heart,
    },
  ];

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px] sm:leading-9">
            Dashboard
          </h1>
          <p className="text-[14px] text-on-surface-muted">
            Welcome back, Arif.
          </p>
        </div>

        <Link
          href="/products"
          className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-primary transition-colors duration-150 hover:text-accent"
        >
          <span>Shop Products</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      {/* Stat Cards */}
      <section
        aria-label="Account statistics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  {stat.label}
                </span>
                <span className="flex h-9 w-9 items-center justify-center bg-surface-subtle text-primary">
                  <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
              </div>
              <span className="text-[28px] font-semibold leading-8 tracking-[-0.02em] text-primary tabular-nums">
                {stat.value}
              </span>
            </div>
          );
        })}
      </section>

      {/* shadcn Charts Row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <SpendingChart />
        <OrderStatusChart />
      </div>

      {/* Recent Orders */}
      <section
        aria-label="Recent orders"
        className="w-full overflow-hidden border border-border bg-surface shadow-card"
      >
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-[16px] font-semibold leading-6 text-primary">
            Recent Orders
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5 sm:px-6">Order</th>
                <th className="px-5 py-3.5 sm:px-6">Date</th>
                <th className="px-5 py-3.5 sm:px-6">Items</th>
                <th className="px-5 py-3.5 sm:px-6">Total</th>
                <th className="px-5 py-3.5 text-right sm:px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {RECENT_ORDERS.map((order) => (
                <tr
                  key={order.id}
                  className="transition-colors duration-150 hover:bg-surface-subtle/40"
                >
                  <td className="px-5 py-4 font-semibold text-primary tabular-nums sm:px-6">
                    {order.id}
                  </td>
                  <td className="px-5 py-4 text-on-surface-muted tabular-nums sm:px-6">
                    {order.date}
                  </td>
                  <td className="px-5 py-4 text-on-surface tabular-nums sm:px-6">
                    {order.items}
                  </td>
                  <td className="px-5 py-4 font-semibold text-primary tabular-nums sm:px-6">
                    {formatTaka(order.total)}
                  </td>
                  <td className="px-5 py-4 text-right sm:px-6">
                    <span
                      className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[order.status]}`}
                    >
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
