"use client";

import {
  BadgeCheck,
  Crown,
  ShoppingCart,
  Store,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  ADMIN_GMV_SERIES,
  ADMIN_PENDING_APPROVALS,
  ADMIN_RECENT_ORDERS,
} from "@/data/admin";
import { formatTaka } from "@/lib/format";
import type { AdminOrderStatus } from "@/types/admin";

const chartConfig = {
  gmv: {
    label: "Sales",
    color: "var(--color-primary)",
  },
} satisfies ChartConfig;

const STATUS_CLASSES: Record<AdminOrderStatus, string> = {
  Pending: "bg-surface-subtle text-on-surface-muted border border-border",
  Processing: "bg-primary-container text-primary",
  "Handed to Delivery": "bg-accent-container text-on-accent-container",
  Completed: "bg-success-container text-success-text",
  Cancelled: "bg-error-container text-error-text",
};

const STATS = [
  { label: "Total Sales", value: formatTaka(3810000), icon: Wallet, iconClass: "bg-surface-subtle text-primary" },
  { label: "Platform Revenue", value: formatTaka(190500), icon: TrendingUp, iconClass: "bg-success-container text-success-text" },
  { label: "Orders", value: "1,349", icon: ShoppingCart, iconClass: "bg-surface-subtle text-primary" },
  { label: "Cancelled", value: "42", icon: XCircle, iconClass: "bg-error-container text-error-text" },
  { label: "Total Subscriptions", value: "38", icon: Crown, iconClass: "bg-accent-container text-on-accent-container" },
  { label: "Active Sellers", value: "64", icon: Store, iconClass: "bg-surface-subtle text-primary" },
  { label: "Customers", value: "4,820", icon: Users, iconClass: "bg-surface-subtle text-primary" },
  { label: "Completed", value: "1,260", icon: BadgeCheck, iconClass: "bg-success-container text-success-text" },
];

export function AdminOverviewClient() {
  return (
    <div className="flex w-full flex-col gap-5">
      <div>
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Dashboard
        </h1>
        <p className="text-[14px] text-on-surface-muted">
          Marketplace overview
        </p>
      </div>

      {/* KPI Row */}
      <section
        aria-label="Platform metrics"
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
                <span
                  className={`flex h-9 w-9 items-center justify-center ${stat.iconClass}`}
                >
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

      {/* Chart + Pending Approvals */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <section
          aria-label="Marketplace sales overview"
          className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <h2 className="text-[16px] font-semibold text-primary">
            Sales Overview (6M)
          </h2>

          <ChartContainer config={chartConfig} className="h-[280px] w-full">
            <AreaChart
              data={ADMIN_GMV_SERIES}
              margin={{ top: 10, right: 12, left: -2, bottom: 0 }}
            >
              <defs>
                <linearGradient id="iccheyAdminFill" x1="0" y1="0" x2="0" y2="1">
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
                width={58}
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
                dataKey="gmv"
                stroke="var(--color-primary)"
                strokeWidth={2.25}
                fill="url(#iccheyAdminFill)"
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

        <section
          aria-label="Pending approvals"
          className="flex flex-col overflow-hidden border border-border bg-surface shadow-card"
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[16px] font-semibold text-primary">
              Pending Approvals
            </h2>
            <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold text-on-accent-container tabular-nums">
              {ADMIN_PENDING_APPROVALS.length}
            </span>
          </div>

          <ul className="divide-y divide-border">
            {ADMIN_PENDING_APPROVALS.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 px-5 py-4">
                <span className="w-fit bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {item.type}
                </span>
                <p className="text-[13px] font-medium text-on-surface">
                  {item.title}
                </p>
                <span className="text-[12px] text-on-surface-muted tabular-nums">
                  {item.time}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Recent Orders */}
      <section className="overflow-hidden border border-border bg-surface shadow-card">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-[16px] font-semibold text-primary">
            Recent Orders
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5 sm:px-6">Order</th>
                <th className="px-5 py-3.5 sm:px-6">Customer</th>
                <th className="px-5 py-3.5 sm:px-6">Seller</th>
                <th className="px-5 py-3.5 sm:px-6">Date</th>
                <th className="px-5 py-3.5 sm:px-6">Total</th>
                <th className="px-5 py-3.5 text-right sm:px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ADMIN_RECENT_ORDERS.map((order) => (
                <tr key={order.id} className="hover:bg-surface-subtle/40">
                  <td className="px-5 py-4 font-semibold text-primary tabular-nums sm:px-6">
                    {order.id}
                  </td>
                  <td className="px-5 py-4 text-on-surface sm:px-6">
                    {order.customer}
                  </td>
                  <td className="px-5 py-4 text-on-surface-muted sm:px-6">
                    {order.seller}
                  </td>
                  <td className="px-5 py-4 text-on-surface-muted tabular-nums sm:px-6">
                    {order.date}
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
