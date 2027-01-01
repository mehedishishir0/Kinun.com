"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Check, ShoppingCart } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { ProductImageCycler } from "@/components/ui/ProductImageCycler";
import type { CollectionProduct } from "@/types/marketplace";

interface ProductCardProps {
  product: CollectionProduct;
  index?: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const hasDiscount = Boolean(
    product.originalPrice &&
      product.originalPrice !== product.price &&
      (product.originalPriceNum === undefined ||
        product.priceNum === undefined ||
        product.originalPriceNum > product.priceNum)
  );
  const isOutOfStock =
    typeof product.totalStock === "number" && product.totalStock <= 0;

  const handleAddToCart = async () => {
    if (isOutOfStock) return;
    const slug = product.href.replace(/^\/products\//, "") || product.id;
    const stockCount =
      typeof product.totalStock === "number" && product.totalStock > 0
        ? product.totalStock
        : 99;

    try {
      const ok = await addItem({
        product: {
          slug,
          title: product.title,
          shortTitle: product.title,
          category: "",
          categoryHref: "/products",
          price: product.price,
          originalPrice: product.originalPrice ?? product.price,
          savings: "",
          discountBadge: product.discountLabel ?? "",
          rating: "0.0",
          reviewCount: 0,
          soldCount: product.soldCount,
          stockCount,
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
            name: product.seller,
            initials: getInitials(product.seller),
            rating: "0.0",
            productCount: 1,
            responseRate: "98%",
            replyTime: "within 1 hr",
            verified: true,
          },
        },
        productId: product.id,
        variants: {},
        quantity: 1,
      });
      if (!ok) return;
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1500);
    } catch {
      // error handled in cart context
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
        {hasDiscount && product.discountLabel && (
          <span className="pointer-events-none absolute left-2 top-2 bg-error-container px-1.5 py-0.5 text-[11px] font-semibold leading-4 tracking-[0.2px] text-error-text tabular-nums">
            {product.discountLabel}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1 text-[11px] font-medium leading-4 tracking-[0.2px] text-on-surface-muted">
            <span className="truncate">{product.seller}</span>
            {product.isOfficial && (
              <BadgeCheck
                className="h-3 w-3 shrink-0 text-accent"
                aria-label="Icchey Official Store"
              />
            )}
          </span>
          {typeof product.totalStock === "number" && (
            <span
              className={`shrink-0 text-[10px] font-medium tabular-nums ${
                isOutOfStock ? "text-error-text" : "text-success-text"
              }`}
            >
              {isOutOfStock ? "Out of stock" : `${product.totalStock} in stock`}
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 min-h-[36px] text-[13px] font-semibold leading-[18px] text-on-surface">
          <Link href={product.href} className="hover:text-primary">
            {product.title}
          </Link>
        </h3>

        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 pt-1 tabular-nums">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-semibold leading-5 text-primary">
              {product.price}
            </span>
            {hasDiscount && product.originalPrice && (
              <span className="text-[12px] font-normal leading-4 text-on-surface-muted line-through">
                {product.originalPrice}
              </span>
            )}
          </div>
          <span className="text-[11px] font-normal leading-4 text-on-surface-muted">
            {product.soldCount}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleAddToCart()}
          disabled={isOutOfStock}
          className="mt-1.5 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 bg-primary px-2 text-[12px] font-semibold leading-4 tracking-[0.2px] text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isOutOfStock ? (
            <span>Out of Stock</span>
          ) : justAdded ? (
            <>
              <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Added to Cart</span>
            </>
          ) : (
            <>
              <ShoppingCart
                className="h-4 w-4"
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
