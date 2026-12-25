import Link from "next/link";
import { ProductImageCycler } from "@/components/ui/ProductImageCycler";
import type { CollectionProduct } from "@/types/marketplace";

interface ProductCardProps {
  product: CollectionProduct;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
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
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <span className="text-[12px] font-semibold leading-4 tracking-[0.25px] text-on-surface-muted">
          {product.seller}
        </span>
        <h3 className="text-[15px] font-semibold leading-[22px] text-on-surface sm:text-[16px]">
          <Link href={product.href} className="hover:text-primary">
            {product.title}
          </Link>
        </h3>

        <div className="mt-auto flex items-baseline justify-between gap-2 pt-2 tabular-nums">
          <span className="text-[17px] font-semibold leading-6 text-primary">
            {product.price}
          </span>
          <span className="text-[13px] font-normal leading-[18px] text-on-surface-muted">
            {product.soldCount}
          </span>
        </div>
      </div>
    </article>
  );
}
