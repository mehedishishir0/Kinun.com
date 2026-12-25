"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronRight,
  Heart,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  formatTaka,
  useCart,
  type CartItem,
} from "@/components/cart/CartContext";
import { PRODUCTS_CATALOG } from "@/data/products";
import type { ProductDetail } from "@/types/marketplace";

type DeliveryZone = "dhaka" | "outside";

interface PromoRule {
  code: string;
  label: string;
  discountType: "percent" | "fixed" | "freeship";
  value: number;
  maxDiscount?: number;
  minSubtotal?: number;
}

const PROMO_CODES: Record<string, PromoRule> = {
  VELOCE10: {
    code: "VELOCE10",
    label: "10% off (up to ৳5,000)",
    discountType: "percent",
    value: 10,
    maxDiscount: 5000,
    minSubtotal: 2000,
  },
  SAVE500: {
    code: "SAVE500",
    label: "৳500 instant discount",
    discountType: "fixed",
    value: 500,
    minSubtotal: 3000,
  },
  FREESHIP: {
    code: "FREESHIP",
    label: "Free delivery nationwide",
    discountType: "freeship",
    value: 0,
  },
};

const SHIPPING_FEE_DHAKA = 70;
const SHIPPING_FEE_OUTSIDE = 150;

interface ToastState {
  id: number;
  tone: "success" | "accent" | "error";
  message: string;
}

export function CartPageClient() {
  const {
    items,
    totalCount,
    addItem,
    updateQuantity,
    removeItem,
    removeSelected,
    toggleSelect,
    toggleSelectSeller,
    toggleSelectAll,
    saveForLater,
  } = useCart();

  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>("dhaka");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoRule | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [recentlyAddedSlug, setRecentlyAddedSlug] = useState<string | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (tone: ToastState["tone"], message: string) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = Date.now();
      setToast({ id, tone, message });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
        toastTimerRef.current = null;
      }, 3200);
    },
    []
  );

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

  const groupedBySeller = useMemo(() => {
    const groups = new Map<
      string,
      {
        sellerName: string;
        sellerInitials: string;
        sellerVerified: boolean;
        items: CartItem[];
      }
    >();
    for (const item of items) {
      const existing = groups.get(item.sellerName);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(item.sellerName, {
          sellerName: item.sellerName,
          sellerInitials: item.sellerInitials,
          sellerVerified: item.sellerVerified,
          items: [item],
        });
      }
    }
    return Array.from(groups.values());
  }, [items]);

  const selectedItems = useMemo(
    () => items.filter((item) => item.selected),
    [items]
  );

  const selectedQuantity = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedItems]
  );

  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const subtotal = useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      ),
    [selectedItems]
  );

  const couponDiscount = useMemo(() => {
    if (!appliedPromo || subtotal === 0) return 0;
    if (appliedPromo.minSubtotal && subtotal < appliedPromo.minSubtotal) {
      return 0;
    }
    if (appliedPromo.discountType === "percent") {
      const raw = (subtotal * appliedPromo.value) / 100;
      return appliedPromo.maxDiscount
        ? Math.min(raw, appliedPromo.maxDiscount)
        : raw;
    }
    if (appliedPromo.discountType === "fixed") {
      return Math.min(appliedPromo.value, subtotal);
    }
    return 0;
  }, [appliedPromo, subtotal]);

  const baseShippingFee =
    deliveryZone === "dhaka" ? SHIPPING_FEE_DHAKA : SHIPPING_FEE_OUTSIDE;

  const hasFreeShippingPromo =
    selectedItems.length > 0 && appliedPromo?.discountType === "freeship";

  const shippingFee =
    selectedItems.length === 0 ? 0 : hasFreeShippingPromo ? 0 : baseShippingFee;

  const totalPayable = Math.max(0, subtotal - couponDiscount + shippingFee);

  const recommendedProducts = useMemo(() => {
    const slugsInCart = new Set(items.map((item) => item.slug));
    const filtered = PRODUCTS_CATALOG.filter((p) => !slugsInCart.has(p.slug));
    return (filtered.length >= 4 ? filtered : PRODUCTS_CATALOG).slice(0, 4);
  }, [items]);

  const handlePromoSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = promoInput.trim().toUpperCase();
    setPromoError(null);
    if (!normalized) {
      setPromoError("Enter a promo code to apply.");
      return;
    }
    const rule = PROMO_CODES[normalized];
    if (!rule) {
      setPromoError(`"${normalized}" is not a valid promo code.`);
      return;
    }
    if (rule.minSubtotal && subtotal < rule.minSubtotal) {
      setPromoError(
        `Add ${formatTaka(rule.minSubtotal - subtotal)} more in selected items to use ${rule.code}.`
      );
      return;
    }
    setAppliedPromo(rule);
    setPromoInput(rule.code);
    showToast("success", `Promo code ${rule.code} applied — ${rule.label}.`);
  };

  const handleQuickAdd = (product: ProductDetail) => {
    const defaultVariants = Object.fromEntries(
      product.variants.map((group) => [
        group.name,
        group.options[0]?.displayLabel ?? group.options[0]?.label ?? "",
      ])
    );
    addItem({
      product,
      variants: defaultVariants,
      quantity: 1,
    });
    setRecentlyAddedSlug(product.slug);
    showToast("success", `${product.shortTitle} added to your cart.`);
    window.setTimeout(() => {
      setRecentlyAddedSlug((current) =>
        current === product.slug ? null : current
      );
    }, 1600);
  };

  const handleProceedToCheckout = () => {
    if (selectedItems.length === 0) {
      showToast("error", "Please select at least one item to proceed.");
      return;
    }
    showToast(
      "accent",
      `Ready for checkout: ${selectedQuantity} ${
        selectedQuantity === 1 ? "item" : "items"
      } totaling ${formatTaka(totalPayable)}.`
    );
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
        <span className="font-medium text-on-surface">Cart</span>
      </nav>

      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px] sm:leading-9">
            Shopping Cart
          </h1>
        </div>

        <Link
          href="/"
          className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Continue Shopping</span>
        </Link>
      </div>

      {/* Cart Content or Empty State */}
      {items.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-14 text-center shadow-card">
          <span className="flex h-16 w-16 items-center justify-center bg-surface-subtle text-primary">
            <ShoppingCart
              className="h-7 w-7"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <div className="flex max-w-[420px] flex-col gap-1.5">
            <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
              Your Cart is Empty
            </h2>
            <p className="text-[14px] leading-5 text-on-surface-muted">
              Looks like you have not added any items yet. Explore trending
              products and verified sellers to fill your cart.
            </p>
          </div>
          <Link
            href="/"
            className="mt-1 inline-flex h-11 items-center justify-center gap-2 bg-primary px-6 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Continue Shopping</span>
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* Left Column: Cart Items */}
          <div className="flex flex-col gap-4">
            {/* Select All Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface px-4 py-3 shadow-card">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-[14px] font-medium text-primary">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(event) => toggleSelectAll(event.target.checked)}
                  className="h-4 w-4 cursor-pointer border-border-strong accent-primary"
                />
                <span>
                  Select All{" "}
                  <span className="font-normal text-on-surface-muted tabular-nums">
                    ({selectedItems.length} of {items.length})
                  </span>
                </span>
              </label>

              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => {
                  const count = selectedItems.length;
                  removeSelected();
                  showToast(
                    "success",
                    `Removed ${count} selected ${
                      count === 1 ? "item" : "items"
                    }.`
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-error disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-on-surface-muted"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Remove Selected</span>
              </button>
            </div>

            {/* Seller-Grouped Cart Cards */}
            {groupedBySeller.map((group) => {
              const allSellerSelected = group.items.every(
                (item) => item.selected
              );
              return (
                <section
                  key={group.sellerName}
                  aria-label={`Items from ${group.sellerName}`}
                  className="overflow-hidden border border-border bg-surface shadow-card"
                >
                  {/* Seller Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle/60 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={allSellerSelected}
                        onChange={(event) =>
                          toggleSelectSeller(
                            group.sellerName,
                            event.target.checked
                          )
                        }
                        aria-label={`Select all items from ${group.sellerName}`}
                        className="h-4 w-4 shrink-0 cursor-pointer border-border-strong accent-primary"
                      />
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                        {group.sellerInitials}
                      </span>
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <h2 className="truncate text-[14px] font-semibold leading-5 text-primary">
                          {group.sellerName}
                        </h2>
                        {group.sellerVerified && (
                          <span className="inline-flex items-center gap-1 bg-success-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-success-text">
                            <BadgeCheck
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Verified</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      href="/#popular-brands"
                      className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
                    >
                      <Store
                        className="h-3.5 w-3.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Visit Store</span>
                    </Link>
                  </div>

                  {/* Minimal Items List */}
                  <ul className="divide-y divide-border">
                    {group.items.map((item) => {
                      const lineTotal = item.unitPrice * item.quantity;

                      return (
                        <li key={item.id} className="p-4 sm:p-5">
                          <div className="flex items-center gap-3 sm:gap-4">
                            {/* Item Checkbox */}
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={() => toggleSelect(item.id)}
                              aria-label={`Select ${item.title}`}
                              className="h-4 w-4 shrink-0 cursor-pointer border-border-strong accent-primary"
                            />

                            {/* Product Thumbnail */}
                            <Link
                              href={`/products/${item.slug}`}
                              className="relative h-[76px] w-[76px] shrink-0 overflow-hidden border border-border bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-[88px] sm:w-[88px]"
                            >
                              <Image
                                src={item.image}
                                alt={item.shortTitle}
                                fill
                                sizes="(max-width: 639px) 76px, 88px"
                                className="object-cover transition-transform duration-200 ease-enter hover:scale-[1.03]"
                              />
                            </Link>

                            {/* Details + Minimal Actions */}
                            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                                <Link
                                  href={`/products/${item.slug}`}
                                  className="text-[15px] font-semibold leading-5 text-on-surface transition-colors duration-150 ease-out hover:text-primary"
                                >
                                  {item.title}
                                </Link>

                                {/* Mobile Price */}
                                <span className="text-[16px] font-semibold leading-5 text-primary tabular-nums sm:hidden">
                                  {formatTaka(lineTotal)}
                                </span>

                                {/* Qty + Actions */}
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                  <div className="inline-flex h-[34px] items-center border border-border bg-surface">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQuantity(
                                          item.id,
                                          item.quantity - 1
                                        )
                                      }
                                      disabled={item.quantity <= 1}
                                      aria-label={`Decrease quantity for ${item.shortTitle}`}
                                      className="flex h-full w-8 cursor-pointer items-center justify-center text-on-surface transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <Minus
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                    <span className="w-9 text-center text-[13px] font-semibold text-primary tabular-nums">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQuantity(
                                          item.id,
                                          item.quantity + 1
                                        )
                                      }
                                      disabled={
                                        item.quantity >= item.stockCount
                                      }
                                      aria-label={`Increase quantity for ${item.shortTitle}`}
                                      className="flex h-full w-8 cursor-pointer items-center justify-center text-on-surface transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <Plus
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-3 text-[12px] font-medium">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        saveForLater(item.id);
                                        showToast(
                                          "success",
                                          `${item.shortTitle} moved to your Wishlist.`
                                        );
                                      }}
                                      className="inline-flex cursor-pointer items-center gap-1 text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
                                    >
                                      <Heart
                                        className="h-3.5 w-3.5"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                      <span>
                                        Save
                                        <span className="hidden sm:inline">
                                          {" "}
                                          to Wishlist
                                        </span>
                                      </span>
                                    </button>

                                    <span
                                      className="h-3 w-px bg-border"
                                      aria-hidden="true"
                                    />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        removeItem(item.id);
                                        showToast(
                                          "success",
                                          `${item.shortTitle} removed from your cart.`
                                        );
                                      }}
                                      className="inline-flex cursor-pointer items-center gap-1 text-on-surface-muted transition-colors duration-150 ease-out hover:text-error"
                                    >
                                      <Trash2
                                        className="h-3.5 w-3.5"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                      <span>Remove</span>
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Desktop Line Price */}
                              <div className="hidden shrink-0 flex-col items-end gap-0.5 text-right tabular-nums sm:flex">
                                <span className="text-[17px] font-semibold leading-6 text-primary">
                                  {formatTaka(lineTotal)}
                                </span>
                                {item.quantity > 1 && (
                                  <span className="text-[12px] text-on-surface-muted">
                                    {formatTaka(item.unitPrice)} each
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>

          {/* Right Column: Minimal Sticky Order Summary */}
          <aside aria-label="Order summary">
            <div className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6 lg:sticky lg:top-[96px]">
              <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                Order Summary
              </h2>

              {/* Delivery Zone */}
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-primary">
                  Delivery Area
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryZone("dhaka")}
                    aria-pressed={deliveryZone === "dhaka"}
                    className={`flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      deliveryZone === "dhaka"
                        ? "border-2 border-primary bg-surface text-primary"
                        : "border border-border bg-surface text-on-surface hover:border-primary"
                    }`}
                  >
                    <span className="text-[12px] font-semibold leading-4">
                      Inside Dhaka
                    </span>
                    <span className="text-[12px] text-on-surface-muted tabular-nums">
                      {hasFreeShippingPromo
                        ? "Free"
                        : formatTaka(SHIPPING_FEE_DHAKA)}{" "}
                      &middot; 1-2 days
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryZone("outside")}
                    aria-pressed={deliveryZone === "outside"}
                    className={`flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      deliveryZone === "outside"
                        ? "border-2 border-primary bg-surface text-primary"
                        : "border border-border bg-surface text-on-surface hover:border-primary"
                    }`}
                  >
                    <span className="text-[12px] font-semibold leading-4">
                      Outside Dhaka
                    </span>
                    <span className="text-[12px] text-on-surface-muted tabular-nums">
                      {hasFreeShippingPromo
                        ? "Free"
                        : formatTaka(SHIPPING_FEE_OUTSIDE)}{" "}
                      &middot; 3-5 days
                    </span>
                  </button>
                </div>
              </div>

              {/* Promo Code */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="cart-promo-input"
                  className="text-[13px] font-medium text-primary"
                >
                  Promo Code
                </label>
                <form onSubmit={handlePromoSubmit} className="flex gap-2">
                  <input
                    id="cart-promo-input"
                    type="text"
                    value={promoInput}
                    onChange={(event) => {
                      setPromoInput(event.target.value);
                      if (promoError) setPromoError(null);
                    }}
                    placeholder="Enter promo code"
                    className="h-10 min-w-0 flex-1 border border-border bg-surface-subtle px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <button
                    type="submit"
                    className="h-10 shrink-0 cursor-pointer bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Apply
                  </button>
                </form>

                {promoError && (
                  <p className="bg-error-container px-2.5 py-1.5 text-[12px] font-medium text-error-text">
                    {promoError}
                  </p>
                )}

                {appliedPromo && (
                  <div className="flex items-center justify-between gap-2 bg-success-container px-2.5 py-1.5 text-[12px] font-semibold text-success-text">
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{appliedPromo.code}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoInput("");
                      }}
                      aria-label={`Remove promo code ${appliedPromo.code}`}
                      className="cursor-pointer opacity-80 hover:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {/* Price Breakdown */}
              <dl className="flex flex-col gap-2.5 border-t border-border pt-4 text-[14px] leading-5 tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface-muted">
                    Subtotal ({selectedQuantity}{" "}
                    {selectedQuantity === 1 ? "item" : "items"})
                  </dt>
                  <dd className="font-medium text-on-surface">
                    {formatTaka(subtotal)}
                  </dd>
                </div>

                {couponDiscount > 0 && appliedPromo && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-on-surface-muted">
                      Coupon ({appliedPromo.code})
                    </dt>
                    <dd className="font-medium text-success-text">
                      -{formatTaka(couponDiscount)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface-muted">Delivery Fee</dt>
                  <dd
                    className={`font-medium ${
                      shippingFee === 0 && selectedItems.length > 0
                        ? "text-success-text"
                        : "text-on-surface"
                    }`}
                  >
                    {selectedItems.length === 0
                      ? formatTaka(0)
                      : shippingFee === 0
                        ? "Free"
                        : formatTaka(shippingFee)}
                  </dd>
                </div>

                <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-border pt-3">
                  <dt className="text-[15px] font-semibold text-primary">
                    Total
                  </dt>
                  <dd className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary">
                    {formatTaka(totalPayable)}
                  </dd>
                </div>
              </dl>

              {/* Checkout Actions */}
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleProceedToCheckout}
                  disabled={selectedItems.length === 0}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Proceed to Checkout</span>
                </button>

                <Link
                  href="/"
                  className="inline-flex h-10 w-full items-center justify-center border border-border bg-surface px-4 text-[13px] font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Recommended Products */}
      <section className="flex flex-col gap-4 pt-2">
        <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[22px]">
          You May Also Like
        </h2>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {recommendedProducts.map((product) => {
            const isJustAdded = recentlyAddedSlug === product.slug;
            return (
              <article
                key={product.slug}
                className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
              >
                <Link
                  href={`/products/${product.slug}`}
                  className="relative aspect-square w-full overflow-hidden bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Image
                    src={product.images[0].src}
                    alt={product.shortTitle}
                    fill
                    sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                    className="object-cover transition-transform duration-200 ease-enter group-hover:scale-[1.03]"
                  />
                </Link>

                <span className="mt-2.5 text-[11px] font-semibold leading-[14px] tracking-[0.25px] text-on-surface-muted">
                  {product.seller.name}
                </span>
                <h3 className="mt-0.5 text-[14px] font-medium leading-5 text-on-surface">
                  <Link
                    href={`/products/${product.slug}`}
                    className="hover:text-primary"
                  >
                    {product.shortTitle}
                  </Link>
                </h3>

                <div className="mt-auto flex flex-col gap-2.5 pt-2">
                  <span className="text-[16px] font-semibold leading-6 text-primary tabular-nums">
                    {product.price}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleQuickAdd(product)}
                    className={`inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 px-3 text-[13px] font-semibold transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isJustAdded
                        ? "bg-success-container text-success-text"
                        : "bg-primary-container text-primary hover:bg-primary hover:text-on-primary"
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Added to Cart</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-start justify-between gap-3 border px-4 py-3 text-[13px] font-medium leading-5 shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : toast.tone === "error"
                ? "border-error/20 bg-error-container text-error-text"
                : "border-accent/40 bg-accent-container text-on-accent-container"
          }`}
        >
          <div className="flex items-start gap-2">
            {toast.tone === "success" ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : toast.tone === "accent" ? (
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Tag className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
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
