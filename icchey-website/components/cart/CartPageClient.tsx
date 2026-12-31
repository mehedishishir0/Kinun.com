"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronRight,
  Heart,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import {
  formatTaka,
  useCart,
  type CartItem,
} from "@/components/cart/CartContext";
import { apiRequest } from "@/lib/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

type DeliveryZone = "dhaka" | "outside";

interface SavedCartAddress {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  district: string;
  upazila: string;
  street: string;
  isDefault: boolean;
  deliveryZone: DeliveryZone;
  deliveryFee: number;
  deliveryEta: string;
}

interface ApiRecommendedProduct {
  id: string;
  slug: string;
  title: string;
  seller: string;
  categoryName: string;
  categorySlug: string;
  images: string[];
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  soldCount: number;
  totalStock: number;
}

interface AppliedPromo {
  valid: boolean;
  code: string;
  discountType: "PERCENT" | "FIXED" | "FREESHIP";
  discountAmount: number;
  freeShipping: boolean;
  eligibleProductIds: string[];
}

const SHIPPING_FEE_DHAKA = 70;
const SHIPPING_FEE_OUTSIDE = 150;

interface ToastState {
  id: number;
  tone: "success" | "accent" | "error";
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

export function CartPageClient() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const {
    items,
    isCartLoading,
    cartError,
    addItem,
    updateQuantity,
    removeItem,
    removeSelected,
    toggleSelect,
    toggleSelectSeller,
    toggleSelectAll,
    saveForLater,
  } = useCart();

  const [addresses, setAddresses] = useState<SavedCartAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [fallbackZone, setFallbackZone] = useState<DeliveryZone>("dhaka");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isCheckingPromo, setIsCheckingPromo] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [recommended, setRecommended] = useState<ApiRecommendedProduct[]>([]);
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

  // Load customer saved addresses for auto delivery charge calculation
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ addresses: SavedCartAddress[] }>(
          "/account/addresses",
          { method: "GET" }
        );
        if (!active) return;
        const list = res.addresses ?? [];
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0] ?? null;
        if (def) setSelectedAddressId(def.id);
      } catch {
        // leave empty if unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  // Load real recommended products from API
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/products/feed?tab=trending&page=1&limit=4`,
          { method: "GET", signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items?: ApiRecommendedProduct[] };
        if (!controller.signal.aborted) {
          setRecommended(data.items ?? []);
        }
      } catch {
        // ignore recommendation load errors
      }
    })();
    return () => controller.abort();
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

  const selectedAddress = useMemo(
    () =>
      addresses.find((a) => a.id === selectedAddressId) ??
      addresses.find((a) => a.isDefault) ??
      addresses[0] ??
      null,
    [addresses, selectedAddressId]
  );

  const deliveryZone: DeliveryZone = selectedAddress
    ? selectedAddress.deliveryZone
    : fallbackZone;

  const subtotal = useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      ),
    [selectedItems]
  );

  const couponDiscount =
    appliedPromo && subtotal > 0 ? appliedPromo.discountAmount : 0;

  const baseShippingFee =
    deliveryZone === "dhaka" ? SHIPPING_FEE_DHAKA : SHIPPING_FEE_OUTSIDE;

  const hasFreeShippingPromo =
    selectedItems.length > 0 && Boolean(appliedPromo?.freeShipping);

  const shippingFee =
    selectedItems.length === 0 ? 0 : hasFreeShippingPromo ? 0 : baseShippingFee;

  const totalPayable = Math.max(0, subtotal - couponDiscount + shippingFee);

  const recommendedProducts = useMemo(() => {
    const slugsInCart = new Set(items.map((item) => item.slug));
    return recommended.filter((p) => !slugsInCart.has(p.slug)).slice(0, 4);
  }, [items, recommended]);

  const handlePromoSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = promoInput.trim().toUpperCase();
    setPromoError(null);
    if (!normalized) {
      setPromoError("Enter a promo code to apply.");
      return;
    }
    if (selectedItems.length === 0) {
      setPromoError("Select at least one item before applying a promo code.");
      return;
    }
    setIsCheckingPromo(true);
    try {
      const res = await apiRequest<{
        promo: AppliedPromo | null;
        promoError: string | null;
      }>("/checkout/preview", {
        method: "POST",
        body: JSON.stringify({
          addressId: selectedAddress?.id || undefined,
          fallbackZone,
          promoCode: normalized,
        }),
      });
      if (res.promo?.valid) {
        setAppliedPromo(res.promo);
        setPromoInput(res.promo.code);
        showToast(
          "success",
          res.promo.freeShipping
            ? `Promo ${res.promo.code} applied — Free Delivery!`
            : `Promo ${res.promo.code} applied — saved ${formatTaka(res.promo.discountAmount)}.`
        );
      } else {
        setAppliedPromo(null);
        setPromoError(res.promoError || "Promo code is not valid for these items.");
      }
    } catch (err) {
      setPromoError(
        err instanceof Error ? err.message : "Could not validate promo code."
      );
    } finally {
      setIsCheckingPromo(false);
    }
  };

  const handleQuickAdd = async (prod: ApiRecommendedProduct) => {
    if (prod.totalStock <= 0) return;
    try {
      const ok = await addItem({
        product: {
          slug: prod.slug,
          title: prod.title,
          shortTitle: prod.title,
          category: prod.categoryName,
          categoryHref: `/products?category=${encodeURIComponent(prod.categorySlug)}`,
          price: formatTaka(prod.price),
          originalPrice: formatTaka(
            prod.originalPrice > 0 ? prod.originalPrice : prod.price
          ),
          savings: "",
          discountBadge: "",
          rating: Number(prod.rating || 0).toFixed(1),
          reviewCount: prod.reviewCount,
          soldCount: `${prod.soldCount} sold`,
          stockCount: prod.totalStock,
          images: prod.images.map((src) => ({ src, alt: prod.title })),
          videoUrl: "",
          videoPoster: "",
          variants: [],
          description: "",
          highlights: [],
          specifications: [],
          ratingBreakdown: [],
          reviews: [],
          seller: {
            name: prod.seller,
            initials: getInitials(prod.seller),
            rating: "0.0",
            productCount: 1,
            responseRate: "98%",
            replyTime: "within 1 hr",
            verified: true,
          },
        },
        productId: prod.id,
        variants: {},
        quantity: 1,
      });
      if (!ok) return;
      setRecentlyAddedId(prod.id);
      showToast("success", `${prod.title} added to your cart.`);
      window.setTimeout(() => {
        setRecentlyAddedId((current) =>
          current === prod.id ? null : current
        );
      }, 1600);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Could not add item."
      );
    }
  };

  const handleProceedToCheckout = () => {
    if (selectedItems.length === 0) {
      showToast("error", "Please select at least one item to proceed.");
      return;
    }
    const params = new URLSearchParams();
    if (selectedAddress?.id) params.set("addressId", selectedAddress.id);
    if (appliedPromo?.code) params.set("promo", appliedPromo.code);
    const qs = params.toString();
    router.push(qs ? `/checkout?${qs}` : "/checkout");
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
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px] sm:leading-9">
          Shopping Cart
        </h1>

        <Link
          href="/"
          className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Continue Shopping</span>
        </Link>
      </div>

      {cartError && (
        <div className="border border-error/25 bg-error-container px-4 py-3 text-[13px] font-medium text-error-text">
          {cartError}
        </div>
      )}

      {/* Auth Loading or Cart Loading */}
      {isAuthLoading || (user && isCartLoading) ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="h-64 animate-pulse border border-border bg-surface-subtle" />
          <div className="h-80 animate-pulse border border-border bg-surface-subtle" />
        </div>
      ) : !user ? (
        /* Sign In Required State */
        <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-14 text-center shadow-card">
          <span className="flex h-16 w-16 items-center justify-center bg-surface-subtle text-primary">
            <Lock className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex max-w-[440px] flex-col gap-1.5">
            <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
              Sign in to view your cart
            </h2>
            <p className="text-[14px] leading-5 text-on-surface-muted">
              Please sign in to your account to add products and keep your
              shopping cart synced across devices.
            </p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?next=/cart"
              className="inline-flex h-11 items-center justify-center gap-2 bg-primary px-6 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span>Sign In</span>
            </Link>
            <Link
              href="/register"
              className="inline-flex h-11 items-center justify-center border border-border-strong bg-surface px-6 text-[14px] font-medium text-primary transition-colors hover:border-primary"
            >
              <span>Create Account</span>
            </Link>
          </div>
        </section>
      ) : items.length === 0 ? (
        /* Empty Cart State */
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
            href="/products"
            className="mt-1 inline-flex h-11 items-center justify-center gap-2 bg-primary px-6 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Browse Products</span>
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
                  onChange={(event) =>
                    void toggleSelectAll(event.target.checked)
                  }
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
                  void removeSelected();
                  showToast(
                    "success",
                    `Removed ${count} selected ${
                      count === 1 ? "item" : "items"
                    }.`
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-error disabled:cursor-not-allowed disabled:opacity-40"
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
                          void toggleSelectSeller(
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
                      href="/products"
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

                  {/* Items List */}
                  <ul className="divide-y divide-border">
                    {group.items.map((item) => {
                      const lineTotal = item.unitPrice * item.quantity;
                      const variantEntries = Object.entries(item.variants ?? {});
                      const hasDiscount = item.originalPrice > item.unitPrice;

                      return (
                        <li key={item.id} className="p-4 sm:p-5">
                          <div className="flex items-center gap-3 sm:gap-4">
                            {/* Item Checkbox */}
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={() => void toggleSelect(item.id)}
                              aria-label={`Select ${item.title}`}
                              className="h-4 w-4 shrink-0 cursor-pointer border-border-strong accent-primary"
                            />

                            {/* Product Thumbnail */}
                            <Link
                              href={`/products/${item.slug}`}
                              className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-[88px] sm:w-[88px]"
                            >
                              {item.image ? (
                                <Image
                                  src={item.image}
                                  alt={item.shortTitle}
                                  fill
                                  sizes="(max-width: 639px) 76px, 88px"
                                  className="object-cover transition-transform duration-200 ease-enter hover:scale-[1.03]"
                                />
                              ) : (
                                <Package
                                  className="h-6 w-6 text-on-surface-muted"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              )}
                            </Link>

                            {/* Details + Actions */}
                            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <Link
                                  href={`/products/${item.slug}`}
                                  className="text-[15px] font-semibold leading-5 text-on-surface transition-colors duration-150 ease-out hover:text-primary"
                                >
                                  {item.title}
                                </Link>

                                {(variantEntries.length > 0 ||
                                  item.isFlashDeal) && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {variantEntries.map(([key, val]) => (
                                      <span
                                        key={key}
                                        className="border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-on-surface-muted"
                                      >
                                        {key}:{" "}
                                        <strong className="font-semibold text-primary">
                                          {val}
                                        </strong>
                                      </span>
                                    ))}
                                    {item.isFlashDeal && (
                                      <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold text-on-accent-container">
                                        Flash Deal
                                      </span>
                                    )}
                                  </div>
                                )}

                                {/* Mobile Price */}
                                <div className="flex items-baseline gap-2 tabular-nums sm:hidden">
                                  <span className="text-[16px] font-semibold leading-5 text-primary">
                                    {formatTaka(lineTotal)}
                                  </span>
                                  {hasDiscount && (
                                    <span className="text-[12px] text-on-surface-muted line-through">
                                      {formatTaka(
                                        item.originalPrice * item.quantity
                                      )}
                                    </span>
                                  )}
                                </div>

                                {/* Qty + Actions */}
                                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                                  <div className="inline-flex h-[34px] items-center border border-border bg-surface">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void updateQuantity(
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
                                        void updateQuantity(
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
                                        void saveForLater(item.id);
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
                                        void removeItem(item.id);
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
                                {hasDiscount && (
                                  <span className="text-[12px] text-on-surface-muted line-through">
                                    {formatTaka(
                                      item.originalPrice * item.quantity
                                    )}
                                  </span>
                                )}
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

          {/* Right Column: Order Summary */}
          <aside aria-label="Order summary">
            <div className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6 lg:sticky lg:top-[96px]">
              <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                Order Summary
              </h2>

              {/* Delivery Address Selector (auto-calculates Dhaka vs Outside fee) */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary">
                    <MapPin className="h-3.5 w-3.5 text-accent" />
                    <span>Delivery Address</span>
                  </span>
                  <Link
                    href="/account/addresses"
                    className="text-[12px] font-semibold text-primary underline underline-offset-4 hover:text-accent"
                  >
                    {addresses.length > 0 ? "Manage" : "Add Address"}
                  </Link>
                </div>

                {addresses.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <select
                      aria-label="Select delivery address"
                      value={selectedAddress?.id ?? ""}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className="h-10 w-full cursor-pointer border border-border-strong bg-surface-subtle px-3 text-[13px] text-primary focus:border-primary focus:outline-none"
                    >
                      {addresses.map((addr) => (
                        <option key={addr.id} value={addr.id}>
                          {addr.label} — {addr.upazila}, {addr.district} (৳
                          {addr.deliveryFee})
                        </option>
                      ))}
                    </select>
                    {selectedAddress && (
                      <div className="border border-border bg-background px-3 py-2 text-[12px] leading-4 text-on-surface-muted">
                        <p className="font-semibold text-primary">
                          {selectedAddress.recipient} · {selectedAddress.phone}
                        </p>
                        <p className="mt-0.5 line-clamp-2">
                          {selectedAddress.street}, {selectedAddress.upazila},{" "}
                          {selectedAddress.district}
                        </p>
                        <p className="mt-1 font-medium text-primary tabular-nums">
                          {selectedAddress.deliveryZone === "dhaka"
                            ? "Inside Dhaka"
                            : "Outside Dhaka"}{" "}
                          ·{" "}
                          {hasFreeShippingPromo
                            ? "Free"
                            : formatTaka(selectedAddress.deliveryFee)}{" "}
                          ({selectedAddress.deliveryEta})
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFallbackZone("dhaka")}
                        aria-pressed={fallbackZone === "dhaka"}
                        className={`flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors ${
                          fallbackZone === "dhaka"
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
                        onClick={() => setFallbackZone("outside")}
                        aria-pressed={fallbackZone === "outside"}
                        className={`flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors ${
                          fallbackZone === "outside"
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
                    <p className="text-[11px] text-on-surface-muted">
                      Save your district &amp; upazila address for automatic
                      delivery calculation.
                    </p>
                  </div>
                )}
              </div>

              {/* Promo Code */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="cart-promo-input"
                  className="text-[13px] font-medium text-primary"
                >
                  Promo Code
                </label>
                <form
                  onSubmit={(e) => void handlePromoSubmit(e)}
                  className="flex gap-2"
                >
                  <input
                    id="cart-promo-input"
                    type="text"
                    value={promoInput}
                    onChange={(event) => {
                      setPromoInput(event.target.value);
                      if (promoError) setPromoError(null);
                    }}
                    placeholder="Enter promo code"
                    className="h-10 min-w-0 flex-1 border border-border bg-surface-subtle px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isCheckingPromo}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
                  >
                    {isCheckingPromo && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Apply</span>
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
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Proceed to Checkout</span>
                </button>

                <Link
                  href="/products"
                  className="inline-flex h-10 w-full items-center justify-center border border-border bg-surface px-4 text-[13px] font-medium text-primary transition-colors hover:border-primary"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Recommended Products (Real API) */}
      {recommendedProducts.length > 0 && (
        <section className="flex flex-col gap-4 pt-2">
          <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[22px]">
            You May Also Like
          </h2>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {recommendedProducts.map((product) => {
              const isJustAdded = recentlyAddedId === product.id;
              const hasDiscount =
                product.originalPrice > product.price && product.price > 0;
              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
                >
                  <Link
                    href={`/products/${product.slug}`}
                    className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {product.images[0] ? (
                      <Image
                        src={product.images[0]}
                        alt={product.title}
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

                  <span className="mt-2.5 text-[11px] font-semibold leading-[14px] tracking-[0.25px] text-on-surface-muted">
                    {product.seller}
                  </span>
                  <h3 className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-5 text-on-surface">
                    <Link
                      href={`/products/${product.slug}`}
                      className="hover:text-primary"
                    >
                      {product.title}
                    </Link>
                  </h3>

                  <div className="mt-auto flex flex-col gap-2.5 pt-2">
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-[16px] font-semibold leading-6 text-primary">
                        {formatTaka(product.price)}
                      </span>
                      {hasDiscount && (
                        <span className="text-[12px] text-on-surface-muted line-through">
                          {formatTaka(product.originalPrice)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={product.totalStock <= 0}
                      onClick={() => void handleQuickAdd(product)}
                      className={`inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 px-3 text-[13px] font-semibold transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-50 ${
                        isJustAdded
                          ? "bg-success-container text-success-text"
                          : "bg-primary-container text-primary hover:bg-primary hover:text-on-primary"
                      }`}
                    >
                      {product.totalStock <= 0 ? (
                        <span>Out of Stock</span>
                      ) : isJustAdded ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Added to Cart</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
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
      )}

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
