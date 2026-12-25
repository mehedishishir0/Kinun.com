export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card"
    >
      <div className="aspect-square w-full animate-pulse bg-surface-subtle" />
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <div className="h-3.5 w-24 animate-pulse rounded bg-surface-subtle" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-surface-subtle" />
        <div className="mt-2 flex items-center justify-between gap-2 pt-1">
          <div className="h-5 w-20 animate-pulse rounded bg-surface-subtle" />
          <div className="h-3.5 w-14 animate-pulse rounded bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}
