"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Heart,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { PRODUCTS_CATALOG } from "@/data/products";
import type { ProductDetail } from "@/types/marketplace";

interface ToastState {
  id: number;
  message: string;
}

function getDefaultVariants(product: ProductDetail): Record<string, string> {
  return Object.fromEntries(
    product.variants.map((group) => [
      group.name,
      group.options[0]?.displayLabel ?? group.options[0]?.label ?? "",
    ])
  );
}

export function WishlistPageClient() {
  const { savedSlugs, addItem, removeFromWishlist, clearWishlist } = useCart();
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const wishlistProducts = useMemo(() => {
    const productMap = new Map(PRODUCTS_CATALOG.map((p) => [p.slug, p]));
    return savedSlugs
      .map((slug) => productMap.get(slug))
      .filter((product): product is ProductDetail => Boolean(product));
  }, [savedSlugs]);

  const handleMoveToCart = (product: ProductDetail) => {
    addItem({
      product,
      variants: getDefaultVariants(product),
      quantity: 1,
    });
    removeFromWishlist(product.slug);
    showToast(`${product.shortTitle} moved to cart.`);
  };

  const handleRemove = (product: ProductDetail) => {
    removeFromWishlist(product.slug);
    showToast(`${product.shortTitle} removed from wishlist.`);
  };

  const handleAddAllToCart = () => {
    for (const product of wishlistProducts) {
      addItem({
        product,
        variants: getDefaultVariants(product),
        quantity: 1,
      });
    }
    clearWishlist();
    showToast(
      `${wishlistProducts.length} ${
        wishlistProducts.length === 1 ? "item" : "items"
      } moved to cart.`
    );
  };

  const handleClearAll = () => {
    clearWishlist();
    showToast("Wishlist cleared.");
  };

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[13px] leading-[18px] text-on-surface-muted"
      >
        <Link
          href="/"
          className="transition-colors duration-150 ease-out hover:text-primary"
        >
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="font-medium text-on-surface">Wishlist</span>
      </nav>

      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px] sm:leading-9">
            Wishlist
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold leading-4 text-on-surface-muted tabular-nums">
            {wishlistProducts.length}{" "}
            {wishlistProducts.length === 1 ? "item" : "items"}
          </span>
        </div>

        {wishlistProducts.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClearAll}
              className="cursor-pointer text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-error"
            >
              Clear All
            </button>

            <button
              type="button"
              onClick={handleAddAllToCart}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Move All to Cart</span>
            </button>
          </div>
        )}
      </div>

      {/* Wishlist Grid or Empty State */}
      {wishlistProducts.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-16 w-16 items-center justify-center bg-surface-subtle text-primary">
            <Heart className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
            Your Wishlist is Empty
          </h2>
          <Link
            href="/"
            className="mt-1 inline-flex h-10 items-center justify-center gap-2 bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Continue Shopping</span>
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {wishlistProducts.map((product) => (
            <article
              key={product.slug}
              className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-surface-subtle">
                <Link
                  href={`/products/${product.slug}`}
                  className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Image
                    src={product.images[0].src}
                    alt={product.shortTitle}
                    fill
                    sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                    className="object-cover transition-transform duration-200 ease-enter group-hover:scale-[1.03]"
                  />
                </Link>

                <button
                  type="button"
                  onClick={() => handleRemove(product)}
                  aria-label={`Remove ${product.shortTitle} from wishlist`}
                  className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface/95 text-on-surface-muted transition-colors duration-150 ease-out hover:border-error/40 hover:text-error focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Trash2
                    className="h-4 w-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <span className="mt-2.5 text-[11px] font-semibold leading-[14px] tracking-[0.25px] text-on-surface-muted">
                {product.seller.name}
              </span>
              <h2 className="mt-0.5 text-[14px] font-medium leading-5 text-on-surface">
                <Link
                  href={`/products/${product.slug}`}
                  className="hover:text-primary"
                >
                  {product.shortTitle}
                </Link>
              </h2>

              <div className="mt-auto flex flex-col gap-2.5 pt-2.5">
                <span className="text-[16px] font-semibold leading-6 text-primary tabular-nums">
                  {product.price}
                </span>

                <button
                  type="button"
                  onClick={() => handleMoveToCart(product)}
                  className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 bg-primary-container px-3 text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:bg-primary hover:text-on-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Move to Cart</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border border-success/20 bg-success-container px-4 py-3 text-[13px] font-medium leading-5 text-success-text shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm"
        >
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="shrink-0 cursor-pointer opacity-70 transition-opacity hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
