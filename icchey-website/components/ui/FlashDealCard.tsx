"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, Star } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { ProductImageCycler } from "@/components/ui/ProductImageCycler";
import type { FlashDealProduct } from "@/types/marketplace";

interface FlashDealCardProps {
  product: FlashDealProduct;
  index?: number;
}

export function FlashDealCard({ product, index = 0 }: FlashDealCardProps) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const handleAddToCart = async () => {
    const slug = product.href.replace(/^\/products\//, "") || product.id;
    try {
      const ok = await addItem({
        product: {
          slug,
          title: product.title,
          shortTitle: product.title,
          category: "",
          categoryHref: "/products",
          price: product.price,
          originalPrice: product.originalPrice,
          savings: "",
          discountBadge: product.discountLabel,
          rating: product.rating,
          reviewCount: product.reviewCount,
          soldCount: "",
          stockCount: 99,
          images: product.images.map((src) => ({ src, alt: product.title })),
          videoUrl: "",
          videoPoster: "",
          variants: [],
          description: "",
          highlights: [],
          specifications: [],
          ratingBreakdown: [],
          reviews: [],
          seller: {
            name: "Icchey Store",
            initials: "IC",
            rating: "0.0",
            productCount: 1,
            responseRate: "98%",
            replyTime: "within 1 hr",
            verified: true,
          },
        },
        variants: {},
        quantity: 1,
      });
      if (!ok) return;
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1500);
    } catch {
      // handled cleanly by cart context
    }
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden border border-border bg-surface shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover">
      <Link
        href={product.href}
        className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <ProductImageCycler
          images={product.images}
          alt={product.title}
          staggerIndex={index}
        />
        <span className="pointer-events-none absolute left-1.5 top-1.5 bg-error-container px-1 py-0.5 text-[10px] font-semibold leading-3 tracking-[0.2px] text-error-text tabular-nums">
          {product.discountLabel}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-2">
        <h3 className="line-clamp-1 text-[12px] font-semibold leading-4 text-on-surface">
          <Link href={product.href} className="hover:text-primary">
            {product.title}
          </Link>
        </h3>

        <div className="flex items-center gap-1">
          <Star
            className="h-3 w-3 fill-accent text-accent"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="text-[11px] font-semibold leading-4 text-on-surface tabular-nums">
            {product.rating}
          </span>
          <span className="text-[10px] font-normal leading-4 text-on-surface-muted tabular-nums">
            ({product.reviewCount})
          </span>
        </div>

        <p className="flex items-baseline gap-1.5 tabular-nums">
          <span className="text-[14px] font-semibold leading-4 text-primary">
            {product.price}
          </span>
          <span className="text-[11px] font-normal leading-4 text-on-surface-muted line-through">
            {product.originalPrice}
          </span>
        </p>

        <button
          type="button"
          onClick={() => void handleAddToCart()}
          className="mt-auto inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 bg-primary px-2 text-[11px] font-semibold leading-4 tracking-[0.2px] text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          {justAdded ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Added</span>
            </>
          ) : (
            <>
              <ShoppingCart
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Add to Cart</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
