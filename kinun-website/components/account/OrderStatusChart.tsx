"use client";

import { Cell, Label, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const ORDER_STATUS_DATA = [
  { status: "delivered", label: "Delivered", count: 14, fill: "var(--color-success)" },
  { status: "shipped", label: "Shipped", count: 2, fill: "var(--color-accent)" },
  { status: "processing", label: "Processing", count: 1, fill: "var(--color-primary)" },
  { status: "cancelled", label: "Cancelled", count: 1, fill: "var(--color-error)" },
];

const TOTAL_ORDERS = ORDER_STATUS_DATA.reduce((sum, item) => sum + item.count, 0);

const chartConfig = {
  count: { label: "Orders" },
  delivered: { label: "Delivered", color: "var(--color-success)" },
  shipped: { label: "Shipped", color: "var(--color-accent)" },
  processing: { label: "Processing", color: "var(--color-primary)" },
  cancelled: { label: "Cancelled", color: "var(--color-error)" },
} satisfies ChartConfig;

export function OrderStatusChart() {
  return (
    <section
      aria-label="Order status summary"
      className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <h2 className="text-[16px] font-semibold leading-6 text-primary">
        Order Status
      </h2>

      <div className="flex flex-1 flex-col items-center justify-center gap-5">
        <ChartContainer config={chartConfig} className="h-[200px] w-full max-w-[240px]">
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  valueFormatter={(value) => `${value} orders`}
                />
              }
            />
            <Pie
              data={ORDER_STATUS_DATA}
              dataKey="count"
              nameKey="status"
              innerRadius={58}
              outerRadius={84}
              strokeWidth={2}
              stroke="var(--color-surface)"
            >
              {ORDER_STATUS_DATA.map((entry) => (
                <Cell key={entry.status} fill={entry.fill} />
              ))}
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan
                          x={viewBox.cx}
                          y={viewBox.cy}
                          className="fill-primary text-[26px] font-semibold tabular-nums"
                        >
                          {TOTAL_ORDERS}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy || 0) + 22}
                          className="fill-on-surface-muted text-[11px] font-medium uppercase tracking-[0.04em]"
                        >
                          Orders
                        </tspan>
                      </text>
                    );
                  }
                  return null;
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>

        <div className="grid w-full grid-cols-2 gap-2.5 border-t border-border pt-4">
          {ORDER_STATUS_DATA.map((item) => (
            <div
              key={item.status}
              className="flex items-center justify-between gap-2 text-[13px] tabular-nums"
            >
              <span className="inline-flex items-center gap-2 text-on-surface-muted">
                <span
                  className="h-2.5 w-2.5 shrink-0"
                  style={{ backgroundColor: item.fill }}
                />
                <span>{item.label}</span>
              </span>
              <span className="font-semibold text-primary">{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
