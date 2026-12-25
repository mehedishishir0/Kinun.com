"use client";

import Link from "next/link";
import { ArrowRight, Package, ShoppingCart, Users, Wallet } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { SELLER_RECENT_ORDERS, SELLER_REVENUE_SERIES } from "@/data/seller";
import { formatTaka } from "@/lib/format";
import type { SellerOrderStatus } from "@/types/seller";

const chartConfig = {
  revenue: {
    label: "Revenue",
    color: "var(--color-primary)",
  },
} satisfies ChartConfig;

const STATUS_CLASSES: Record<SellerOrderStatus, string> = {
  Pending: "bg-accent-container text-on-accent-container",
  Processing: "bg-primary-container text-primary",
  Shipped: "bg-primary-container text-primary",
  Delivered: "bg-success-container text-success-text",
};

const STATS = [
  { label: "Total Revenue", value: formatTaka(743000), icon: Wallet },
  { label: "Orders", value: "284", icon: ShoppingCart },
  { label: "Products", value: "42", icon: Package },
  { label: "Customers", value: "196", icon: Users },
];

export function SellerOverviewClient() {
  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Dashboard
          </h1>
          <p className="text-[14px] text-on-surface-muted">
            Nordic Audio Official
          </p>
        </div>

        <Link
          href="/products"
          className="inline-flex h-10 items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          <span>Manage Products</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* KPI Row */}
      <section
        aria-label="Seller metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {STATS.map((stat) => {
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
              <span className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary tabular-nums sm:text-[28px]">
                {stat.value}
              </span>
            </div>
          );
        })}
      </section>

      {/* Revenue Chart */}
      <section
        aria-label="Revenue overview"
        className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-primary">
            Revenue Overview (6M)
          </h2>
          <Link
            href="/analytics"
            className="text-[13px] font-medium text-primary underline underline-offset-4 hover:text-accent"
          >
            View Analytics
          </Link>
        </div>

        <ChartContainer config={chartConfig} className="h-[280px] w-full">
          <AreaChart
            data={SELLER_REVENUE_SERIES}
            margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
          >
            <defs>
              <linearGradient id="kinunSellerFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-primary)"
                  stopOpacity={0.22}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-primary)"
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={56}
              tickFormatter={(value: number) =>
                value === 0 ? "৳0" : `৳${Math.round(value / 1000)}k`
              }
            />
            <ChartTooltip
              cursor={{ stroke: "var(--color-accent)", strokeWidth: 1.5 }}
              content={
                <ChartTooltipContent
                  valueFormatter={(val) => formatTaka(Number(val))}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="var(--color-primary)"
              strokeWidth={2.25}
              fill="url(#kinunSellerFill)"
              activeDot={{
                r: 5,
                fill: "var(--color-accent)",
                stroke: "var(--color-primary)",
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ChartContainer>
      </section>

      {/* Recent Orders */}
      <section className="overflow-hidden border border-border bg-surface shadow-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-[16px] font-semibold text-primary">
            Recent Orders
          </h2>
          <Link
            href="/orders"
            className="text-[13px] font-medium text-primary underline underline-offset-4 hover:text-accent"
          >
            View All
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5 sm:px-6">Order</th>
                <th className="px-5 py-3.5 sm:px-6">Customer</th>
                <th className="px-5 py-3.5 sm:px-6">Date</th>
                <th className="px-5 py-3.5 sm:px-6">Items</th>
                <th className="px-5 py-3.5 sm:px-6">Total</th>
                <th className="px-5 py-3.5 text-right sm:px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {SELLER_RECENT_ORDERS.map((order) => (
                <tr key={order.id} className="hover:bg-surface-subtle/40">
                  <td className="px-5 py-4 font-semibold text-primary tabular-nums sm:px-6">
                    {order.id}
                  </td>
                  <td className="px-5 py-4 text-on-surface sm:px-6">
                    {order.customer}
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
                      className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_CLASSES[order.status]}`}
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
