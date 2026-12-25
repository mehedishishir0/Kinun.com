"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { formatTaka } from "@/components/cart/CartContext";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

interface MonthlyDatum {
  month: string;
  spending: number;
  orders: number;
}

const SIX_MONTH_DATA: MonthlyDatum[] = [
  { month: "Jul", spending: 6800, orders: 2 },
  { month: "Aug", spending: 11200, orders: 3 },
  { month: "Sep", spending: 8400, orders: 2 },
  { month: "Oct", spending: 14900, orders: 4 },
  { month: "Nov", spending: 9800, orders: 3 },
  { month: "Dec", spending: 13400, orders: 4 },
];

const ONE_YEAR_DATA: MonthlyDatum[] = [
  { month: "Jan", spending: 4200, orders: 1 },
  { month: "Feb", spending: 5900, orders: 2 },
  { month: "Mar", spending: 3800, orders: 1 },
  { month: "Apr", spending: 7400, orders: 2 },
  { month: "May", spending: 6100, orders: 2 },
  { month: "Jun", spending: 8500, orders: 2 },
  ...SIX_MONTH_DATA,
];

const chartConfig = {
  spending: {
    label: "Spent",
    color: "var(--color-primary)",
  },
} satisfies ChartConfig;

type RangeKey = "6m" | "1y";

export function SpendingChart() {
  const [range, setRange] = useState<RangeKey>("6m");

  const data = range === "6m" ? SIX_MONTH_DATA : ONE_YEAR_DATA;
  const totalAmount = data.reduce((sum, item) => sum + item.spending, 0);

  return (
    <section
      aria-label="Spending overview"
      className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-[16px] font-semibold leading-6 text-primary">
            Spending Overview
          </h2>
          <p className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary tabular-nums">
            {formatTaka(totalAmount)}
          </p>
        </div>

        <div className="inline-flex border border-border bg-surface-subtle p-0.5">
          <button
            type="button"
            onClick={() => setRange("6m")}
            aria-pressed={range === "6m"}
            className={`cursor-pointer px-3.5 py-1 text-[12px] font-semibold transition-colors duration-150 ${
              range === "6m"
                ? "bg-primary text-on-primary"
                : "text-on-surface-muted hover:text-primary"
            }`}
          >
            6M
          </button>
          <button
            type="button"
            onClick={() => setRange("1y")}
            aria-pressed={range === "1y"}
            className={`cursor-pointer px-3.5 py-1 text-[12px] font-semibold transition-colors duration-150 ${
              range === "1y"
                ? "bg-primary text-on-primary"
                : "text-on-surface-muted hover:text-primary"
            }`}
          >
            1Y
          </button>
        </div>
      </div>

      <ChartContainer config={chartConfig} className="h-[280px] w-full">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: -6, bottom: 0 }}
        >
          <defs>
            <linearGradient id="veloceSpendingFill" x1="0" y1="0" x2="0" y2="1">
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
            width={52}
            tickFormatter={(value: number) =>
              value === 0 ? "৳0" : `৳${Math.round(value / 1000)}k`
            }
          />
          <ChartTooltip
            cursor={{ stroke: "var(--color-accent)", strokeWidth: 1.5 }}
            content={
              <ChartTooltipContent
                valueFormatter={(value) => formatTaka(Number(value))}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="spending"
            stroke="var(--color-primary)"
            strokeWidth={2.25}
            fill="url(#veloceSpendingFill)"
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
  );
}
