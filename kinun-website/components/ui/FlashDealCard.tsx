import Link from "next/link";
import { ShoppingCart, Star } from "lucide-react";
import { ProductImageCycler } from "@/components/ui/ProductImageCycler";
import type { FlashDealProduct } from "@/types/marketplace";

interface FlashDealCardProps {
  product: FlashDealProduct;
  index?: number;
}

export function FlashDealCard({ product, index = 0 }: FlashDealCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover">
      <Link
        href={product.href}
        className="relative aspect-square w-full overflow-hidden bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <ProductImageCycler
          images={product.images}
          alt={product.title}
          staggerIndex={index}
        />
        <span className="pointer-events-none absolute left-3 top-3 rounded-lg bg-error-container px-2 py-1 text-[12px] font-semibold leading-4 tracking-[0.25px] text-error-text tabular-nums">
          {product.discountLabel}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <h3 className="text-[14px] font-semibold leading-5 text-on-surface">
          <Link href={product.href} className="hover:text-primary">
            {product.title}
          </Link>
        </h3>

        <div className="flex items-center gap-1">
          <Star
            className="h-3.5 w-3.5 fill-accent text-accent"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="text-[12px] font-semibold leading-4 text-on-surface tabular-nums">
            {product.rating}
          </span>
          <span className="text-[13px] font-normal leading-[18px] text-on-surface-muted tabular-nums">
            ({product.reviewCount})
          </span>
        </div>

        <p className="flex items-baseline gap-2 tabular-nums">
          <span className="text-[17px] font-semibold leading-6 text-primary">
            {product.price}
          </span>
          <span className="text-[13px] font-normal leading-[18px] text-on-surface-muted line-through">
            {product.originalPrice}
          </span>
        </p>

        <button
          type="button"
          className="mt-auto inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-[12px] font-semibold leading-4 tracking-[0.25px] text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          <ShoppingCart className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Add to Cart</span>
        </button>
      </div>
    </article>
  );
}
