export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden border border-border bg-surface shadow-card"
    >
      <div className="aspect-[4/3] w-full animate-pulse bg-surface-subtle" />
      <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:p-3">
        <div className="h-3 w-20 animate-pulse bg-surface-subtle" />
        <div className="h-3.5 w-4/5 animate-pulse bg-surface-subtle" />
        <div className="mt-1 flex items-center justify-between gap-2 pt-0.5">
          <div className="h-4 w-16 animate-pulse bg-surface-subtle" />
          <div className="h-3 w-12 animate-pulse bg-surface-subtle" />
        </div>
        <div className="mt-1.5 h-8 w-full animate-pulse bg-surface-subtle" />
      </div>
    </div>
  );
}
