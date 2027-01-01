import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";

export interface RelatedProductItem {
  id: string;
  slug: string;
  title: string;
  seller: string;
  isOfficial?: boolean;
  categoryName: string;
  categorySlug: string;
  image: string;
  price: number;
  originalPrice: number;
  isFlashDeal?: boolean;
  rating: number;
  reviewCount: number;
  soldCount: number;
  totalStock: number;
}

interface RelatedProductsProps {
  products: RelatedProductItem[];
}

export function RelatedProducts({ products }: RelatedProductsProps) {
  if (products.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[22px]">
            Related Products
          </h2>
          <p className="text-[13px] text-on-surface-muted">
            Similar items matched by category, brand, and product type
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        {products.map((item) => {
          const hasDiscount =
            item.originalPrice > 0 && item.originalPrice > item.price;
          const discountPercent = hasDiscount
            ? Math.round(
                ((item.originalPrice - item.price) / item.originalPrice) * 100
              )
            : 0;

          return (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
            >
              <Link
                href={`/products/${item.slug}`}
                className="relative aspect-square w-full overflow-hidden bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {item.image ? (
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                    className="object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                  />
                ) : null}
                {(item.isFlashDeal || discountPercent > 0) && (
                  <span className="absolute left-2 top-2 bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-on-primary tabular-nums">
                    {discountPercent > 0 ? `-${discountPercent}%` : "Flash"}
                  </span>
                )}
              </Link>

              <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2">
                <div>
                  <h3 className="line-clamp-2 text-[13px] font-medium leading-5 text-on-surface sm:text-[14px]">
                    <Link
                      href={`/products/${item.slug}`}
                      className="hover:text-primary"
                    >
                      {item.title}
                    </Link>
                  </h3>

                  {item.reviewCount > 0 && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-on-surface-muted tabular-nums">
                      <Star
                        className="h-3 w-3 fill-accent text-accent"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-primary">
                        {item.rating.toFixed(1)}
                      </span>
                      <span>({item.reviewCount})</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
                  <span className="text-[15px] font-semibold leading-6 text-primary sm:text-[16px]">
                    {formatTaka(item.price)}
                  </span>
                  {hasDiscount && (
                    <span className="text-[12px] text-on-surface-muted line-through">
                      {formatTaka(item.originalPrice)}
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
