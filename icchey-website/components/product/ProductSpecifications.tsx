import type { ProductSpecRow } from "@/types/marketplace";

interface ProductSpecificationsProps {
  description: string;
  descriptionHtml?: string;
  highlights: string[];
  specifications: ProductSpecRow[];
}

export function ProductSpecifications({
  description,
  descriptionHtml,
  highlights,
  specifications,
}: ProductSpecificationsProps) {
  const hasSpecs = specifications.length > 0;
  const hasHtml = Boolean(descriptionHtml && descriptionHtml.trim().length > 0);

  return (
    <section className="border border-border bg-surface p-5 shadow-card sm:p-6">
      <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[22px]">
        Product Description &amp; Specifications
      </h2>

      <div
        className={`mt-4 grid grid-cols-1 gap-6 ${
          hasSpecs ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : ""
        }`}
      >
        <div className="flex flex-col gap-3">
          {hasHtml ? (
            <div
              className="text-[15px] leading-[1.7] text-on-surface [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:italic [&_h1]:mt-3 [&_h1]:text-[20px] [&_h1]:font-semibold [&_h1]:text-primary [&_h2]:mt-3 [&_h2]:text-[18px] [&_h2]:font-semibold [&_h2]:text-primary [&_h3]:mt-2 [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:text-primary [&_li]:my-1 [&_mark]:bg-accent-container [&_mark]:px-1 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_p]:mb-2 [&_strong]:font-semibold [&_strong]:text-primary [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: descriptionHtml ?? "" }}
            />
          ) : (
            <p className="text-[15px] leading-[1.65] text-on-surface-muted">
              {description || "No description provided for this product."}
            </p>
          )}

          {highlights.length > 0 && (
            <ul className="list-disc space-y-1.5 pl-5 text-[14px] leading-6 text-on-surface">
              {highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>

        {hasSpecs && (
          <dl className="h-fit overflow-hidden border border-border bg-background">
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
        )}
      </div>
    </section>
  );
}
