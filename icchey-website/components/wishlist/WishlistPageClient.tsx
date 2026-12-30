"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Heart,
  Lock,
  Package,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import {
  formatTaka,
  useCart,
  type WishlistProductItem,
} from "@/components/cart/CartContext";

interface ToastState {
  id: number;
  message: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function WishlistPageClient() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const {
    wishlistItems,
    isWishlistLoading,
    addItem,
    removeFromWishlist,
    clearWishlist,
  } = useCart();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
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

  const toCartPayload = (item: WishlistProductItem) => ({
    product: {
      slug: item.slug,
      title: item.title,
      shortTitle: item.title,
      category: "",
      categoryHref: "/products",
      price: formatTaka(item.price),
      originalPrice: formatTaka(
        item.originalPrice > 0 ? item.originalPrice : item.price
      ),
      savings: "",
      discountBadge: "",
      rating: "0.0",
      reviewCount: 0,
      soldCount: "",
      stockCount: item.totalStock,
      images: item.image ? [{ src: item.image, alt: item.title }] : [],
      videoUrl: "",
      videoPoster: "",
      variants: [],
      description: "",
      highlights: [],
      specifications: [],
      ratingBreakdown: [],
      reviews: [],
      seller: {
        name: item.sellerName,
        initials: getInitials(item.sellerName),
        rating: "0.0",
        productCount: 1,
        responseRate: "98%",
        replyTime: "within 1 hr",
        verified: item.sellerVerified,
      },
    },
    productId: item.productId,
    variants: {},
    quantity: 1,
  });

  const handleMoveToCart = async (item: WishlistProductItem) => {
    if (item.totalStock <= 0) return;
    setBusyId(item.id);
    try {
      const ok = await addItem(toCartPayload(item));
      if (!ok) return;
      await removeFromWishlist(item.slug);
      showToast(`${item.title} moved to cart.`);
    } catch {
      showToast("Could not move item to cart.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (item: WishlistProductItem) => {
    setBusyId(item.id);
    try {
      await removeFromWishlist(item.slug);
      showToast(`${item.title} removed from wishlist.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveAllToCart = async () => {
    const inStock = wishlistItems.filter((item) => item.totalStock > 0);
    if (inStock.length === 0) return;
    setBusyId("ALL");
    try {
      let moved = 0;
      for (const item of inStock) {
        const ok = await addItem(toCartPayload(item));
        if (ok) {
          await removeFromWishlist(item.slug);
          moved += 1;
        }
      }
      showToast(
        `${moved} ${moved === 1 ? "item" : "items"} moved to cart.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    setBusyId("ALL");
    try {
      await clearWishlist();
      showToast("Wishlist cleared.");
    } finally {
      setBusyId(null);
    }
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
          {user && (
            <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold leading-4 text-on-surface-muted tabular-nums">
              {wishlistItems.length}{" "}
              {wishlistItems.length === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        {user && wishlistItems.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busyId === "ALL"}
              onClick={() => void handleClearAll()}
              className="cursor-pointer text-[13px] font-medium text-on-surface-muted transition-colors hover:text-error disabled:opacity-50"
            >
              Clear All
            </button>

            <button
              type="button"
              disabled={
                busyId === "ALL" ||
                !wishlistItems.some((item) => item.totalStock > 0)
              }
              onClick={() => void handleMoveAllToCart()}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Move All to Cart</span>
            </button>
          </div>
        )}
      </div>

      {/* Loading / Auth / Empty / Grid */}
      {isAuthLoading || (user && isWishlistLoading) ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={`wl-sk-${i}`}
              className="h-72 animate-pulse border border-border bg-surface-subtle"
            />
          ))}
        </div>
      ) : !user ? (
        <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-16 w-16 items-center justify-center bg-surface-subtle text-primary">
            <Lock className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex max-w-[420px] flex-col gap-1.5">
            <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
              Sign in to view your wishlist
            </h2>
            <p className="text-[14px] leading-5 text-on-surface-muted">
              Save your favorite products and access them across all your
              devices anytime.
            </p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?next=/wishlist"
              className="inline-flex h-11 items-center justify-center bg-primary px-6 text-[14px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex h-11 items-center justify-center border border-border-strong bg-surface px-6 text-[14px] font-medium text-primary hover:border-primary"
            >
              Create Account
            </Link>
          </div>
        </section>
      ) : wishlistItems.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-16 w-16 items-center justify-center bg-surface-subtle text-primary">
            <Heart className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
            Your Wishlist is Empty
          </h2>
          <Link
            href="/products"
            className="mt-1 inline-flex h-10 items-center justify-center gap-2 bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Browse Products</span>
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {wishlistItems.map((item) => {
            const hasDiscount = item.originalPrice > item.price && item.price > 0;
            const isOutOfStock = item.totalStock <= 0;
            const isBusy = busyId === item.id || busyId === "ALL";

            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
              >
                <div className="relative aspect-square w-full overflow-hidden bg-surface-subtle">
                  <Link
                    href={`/products/${item.slug}`}
                    className="flex h-full w-full items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                        className="object-cover transition-transform duration-200 ease-enter group-hover:scale-[1.03]"
                      />
                    ) : (
                      <Package
                        className="h-8 w-8 text-on-surface-muted"
                        strokeWidth={1.5}
                      />
                    )}
                  </Link>

                  {item.isFlashDeal && (
                    <span className="absolute left-2 top-2 bg-accent-container px-2 py-0.5 text-[10px] font-semibold uppercase text-on-accent-container">
                      Flash Deal
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRemove(item)}
                    aria-label={`Remove ${item.title} from wishlist`}
                    className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface/95 text-on-surface-muted transition-colors hover:border-error/40 hover:text-error disabled:opacity-50"
                  >
                    <Trash2
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-semibold leading-[14px] tracking-[0.25px] text-on-surface-muted">
                    {item.sellerName}
                  </span>
                  <span
                    className={`shrink-0 text-[10px] font-medium tabular-nums ${
                      isOutOfStock ? "text-error-text" : "text-success-text"
                    }`}
                  >
                    {isOutOfStock ? "Out of stock" : `${item.totalStock} left`}
                  </span>
                </div>

                <h2 className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-5 text-on-surface">
                  <Link
                    href={`/products/${item.slug}`}
                    className="hover:text-primary"
                  >
                    {item.title}
                  </Link>
                </h2>

                <div className="mt-auto flex flex-col gap-2.5 pt-2.5">
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="text-[16px] font-semibold leading-6 text-primary">
                      {formatTaka(item.price)}
                    </span>
                    {hasDiscount && (
                      <span className="text-[12px] text-on-surface-muted line-through">
                        {formatTaka(item.originalPrice)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isOutOfStock || isBusy}
                    onClick={() => void handleMoveToCart(item)}
                    className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 bg-primary-container px-3 text-[13px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isOutOfStock ? "Out of Stock" : "Move to Cart"}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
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
