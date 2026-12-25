"use client";

import * as React from "react";
import * as RechartsPrimitive from "recharts";

const THEMES = { light: "" } as const;

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    icon?: React.ComponentType;
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  );
};

interface ChartContextProps {
  config: ChartConfig;
}

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />");
  }
  return context;
}

export function ChartContainer({
  id,
  className,
  children,
  config,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig;
  children: React.ComponentProps<
    typeof RechartsPrimitive.ResponsiveContainer
  >["children"];
}) {
  const uniqueId = React.useId();
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`;

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        className={`flex aspect-auto w-full justify-center text-[12px] [&_.recharts-cartesian-axis-tick_text]:fill-on-surface-muted [&_.recharts-cartesian-grid_line]:stroke-border [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border-strong [&_.recharts-surface]:outline-none ${className ?? ""}`}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const colorConfig = Object.entries(config).filter(
    ([, itemConfig]) => itemConfig.theme || itemConfig.color
  );

  if (!colorConfig.length) {
    return null;
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const color =
      itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ||
      itemConfig.color;
    return color ? `  --color-${key}: ${color};` : null;
  })
  .filter(Boolean)
  .join("\n")}
}
`
          )
          .join("\n"),
      }}
    />
  );
}

export const ChartTooltip = RechartsPrimitive.Tooltip;

interface TooltipPayloadItem {
  name?: string | number;
  dataKey?: string | number;
  value?: string | number;
  color?: string;
  payload?: Record<string, unknown>;
}

interface ChartTooltipContentProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  hideLabel?: boolean;
  valueFormatter?: (value: number | string, name: string) => string;
  labelFormatter?: (label: string | number) => React.ReactNode;
}

export function ChartTooltipContent({
  active,
  payload,
  label,
  hideLabel = false,
  valueFormatter,
  labelFormatter,
}: ChartTooltipContentProps) {
  const { config } = useChart();

  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="min-w-[140px] border border-border bg-surface px-3 py-2 text-[12px] shadow-card-hover">
      {!hideLabel && label !== undefined && (
        <div className="mb-1.5 border-b border-border pb-1 font-semibold text-primary">
          {labelFormatter ? labelFormatter(label) : label}
        </div>
      )}

      <div className="flex flex-col gap-1">
        {payload.map((item, index) => {
          const key = String(item.dataKey ?? item.name ?? index);
          const itemConfig = config[key] ?? config[String(item.name ?? "")];
          const displayLabel = itemConfig?.label ?? item.name ?? key;
          const swatchColor =
            (item.payload?.fill as string | undefined) ??
            item.color ??
            `var(--color-${key})`;
          const formattedValue =
            valueFormatter && item.value !== undefined
              ? valueFormatter(item.value, String(displayLabel))
              : String(item.value ?? "");

          return (
            <div
              key={`${key}-${index}`}
              className="flex items-center justify-between gap-4 tabular-nums"
            >
              <span className="inline-flex items-center gap-2 text-on-surface-muted">
                <span
                  className="h-2.5 w-2.5 shrink-0"
                  style={{ backgroundColor: swatchColor }}
                />
                <span>{displayLabel}</span>
              </span>
              <span className="font-semibold text-primary">{formattedValue}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
