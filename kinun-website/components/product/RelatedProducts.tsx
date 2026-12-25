import Image from "next/image";
import Link from "next/link";
import type { ProductDetail } from "@/types/marketplace";

interface RelatedProductsProps {
  sellerName: string;
  products: ProductDetail[];
}

export function RelatedProducts({ sellerName, products }: RelatedProductsProps) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[22px]">
        More From {sellerName} &amp; Similar Items
      </h2>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        {products.map((item) => (
          <article
            key={item.slug}
            className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
          >
            <Link
              href={`/products/${item.slug}`}
              className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Image
                src={item.images[0].src}
                alt={item.shortTitle}
                fill
                sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                className="object-cover transition-transform duration-200 ease-enter group-hover:scale-[1.03]"
              />
            </Link>

            <h3 className="mt-2.5 text-[14px] font-medium leading-5 text-on-surface">
              <Link href={`/products/${item.slug}`} className="hover:text-primary">
                {item.shortTitle}
              </Link>
            </h3>
            <span className="mt-1 text-[16px] font-semibold leading-6 text-primary tabular-nums">
              {item.price}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
