import type { ProductSpecRow } from "@/types/marketplace";

interface ProductSpecificationsProps {
  description: string;
  highlights: string[];
  specifications: ProductSpecRow[];
}

export function ProductSpecifications({
  description,
  highlights,
  specifications,
}: ProductSpecificationsProps) {
  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-card sm:p-6">
      <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[22px]">
        Product Description &amp; Specifications
      </h2>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <p className="text-[15px] leading-[1.65] text-on-surface-muted">
            {description}
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-[14px] leading-6 text-on-surface">
            {highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <dl className="overflow-hidden rounded-lg border border-border bg-background">
          {specifications.map((spec, index) => (
            <div
              key={spec.label}
              className={`flex items-center justify-between gap-4 px-4 py-2.5 text-[13px] leading-5 ${
                index > 0 ? "border-t border-border" : ""
              }`}
            >
              <dt className="text-on-surface-muted">{spec.label}</dt>
              <dd className="text-right font-medium text-primary tabular-nums">
                {spec.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
