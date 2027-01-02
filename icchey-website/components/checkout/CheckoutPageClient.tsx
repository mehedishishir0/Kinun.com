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
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  Check,
  ChevronRight,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { formatTaka, useCart } from "@/components/cart/CartContext";
import { trackInitiateCheckout } from "@/lib/analytics";
import { ApiError, apiRequest } from "@/lib/api";

interface SavedAddress {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  district: string;
  upazila: string;
  street: string;
  isDefault: boolean;
  deliveryZone: "dhaka" | "outside";
  deliveryFee: number;
  deliveryEta: string;
}

interface CheckoutItem {
  id: string;
  productId: string;
  slug: string;
  title: string;
  image: string;
  sellerName: string;
  sellerInitials: string;
  sellerVerified: boolean;
  variants: Record<string, string>;
  unitPrice: number;
  originalPrice: number;
  isFlashDeal: boolean;
  quantity: number;
}

interface CheckoutPromo {
  valid: boolean;
  code: string;
  ownerType: "PLATFORM" | "SELLER";
  discountType: "PERCENT" | "FIXED" | "FREESHIP";
  value: number;
  discountAmount: number;
  freeShipping: boolean;
  eligibleProductIds: string[];
  eligibleSubtotal: number;
}

interface CheckoutPreviewResponse {
  addresses: SavedAddress[];
  selectedAddress: SavedAddress | null;
  items: CheckoutItem[];
  selectedQuantity: number;
  deliveryZone: "dhaka" | "outside";
  deliveryEta: string;
  baseShippingFee: number;
  shippingFee: number;
  freeShipping: boolean;
  subtotal: number;
  promo: CheckoutPromo | null;
  promoError: string | null;
  discountAmount: number;
  totalPayable: number;
  requireCodDeliveryAdvance?: boolean;
  codAdvanceAmount?: number;
  codDueAmount?: number;
  customerRisk?: {
    level: "NEW" | "LOW" | "MEDIUM" | "HIGH";
    label: string;
    codBlocked: boolean;
    requiresCodAdvance: boolean;
    reason: string | null;
  };
}

export function CheckoutPageClient() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const { refreshCart } = useCart();
  const searchParams = useSearchParams();
  const initialAddressId = searchParams.get("addressId") ?? "";
  const initialPromo = searchParams.get("promo") ?? "";

  const [selectedAddressId, setSelectedAddressId] = useState(initialAddressId);
  const [appliedPromoCode, setAppliedPromoCode] = useState(initialPromo);
  const [promoInput, setPromoInput] = useState(initialPromo);
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "BKASH">("COD");
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CheckoutPreviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isAddressPickerOpen, setIsAddressPickerOpen] = useState(false);
  const checkoutSessionKeyRef = useRef<string>("");
  const checkoutTrackedRef = useRef(false);

  useEffect(() => {
    if (!preview || preview.items.length === 0 || checkoutTrackedRef.current) {
      return;
    }
    checkoutTrackedRef.current = true;
    trackInitiateCheckout({
      value: preview.totalPayable,
      numItems: preview.selectedQuantity,
      items: preview.items.map((item) => ({
        id: item.productId,
        name: item.title,
        price: item.unitPrice,
        quantity: item.quantity,
      })),
    });
  }, [preview]);

  const getCheckoutSessionKey = useCallback((): string => {
    if (checkoutSessionKeyRef.current) return checkoutSessionKeyRef.current;
    try {
      const stored = window.sessionStorage.getItem("icchey_checkout_session_key");
      if (stored && stored.length >= 8) {
        checkoutSessionKeyRef.current = stored;
        return stored;
      }
      const generated =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `chk-${crypto.randomUUID()}`
          : `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem("icchey_checkout_session_key", generated);
      checkoutSessionKeyRef.current = generated;
      return generated;
    } catch {
      const fallback = `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      checkoutSessionKeyRef.current = fallback;
      return fallback;
    }
  }, []);

  // Silent debounced incomplete-checkout capture for drop-off recovery
  useEffect(() => {
    if (!user || !preview || preview.items.length === 0) return;
    const addr = preview.selectedAddress;
    const timer = window.setTimeout(() => {
      const sessionKey = getCheckoutSessionKey();
      void apiRequest("/checkout/incomplete", {
        method: "POST",
        body: JSON.stringify({
          sessionKey,
          customerName: addr?.recipient || `${user.firstName} ${user.lastName}`.trim(),
          phone: addr?.phone || user.phone || undefined,
          email: user.email,
          district: addr?.district || undefined,
          upazila: addr?.upazila || undefined,
          street: addr?.street || undefined,
          paymentMethod,
          promoCode: preview.promo?.valid ? preview.promo.code : undefined,
          subtotal: preview.subtotal,
          deliveryFee: preview.shippingFee,
          totalAmount: preview.totalPayable,
          items: preview.items.slice(0, 20).map((item) => ({
            productId: item.productId,
            slug: item.slug,
            title: item.title,
            image: item.image,
            qty: item.quantity,
            unitPrice: item.unitPrice,
          })),
        }),
      }).catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [getCheckoutSessionKey, paymentMethod, preview, user]);

  const loadPreview = useCallback(
    async (addressId: string, promoCode: string, quiet = false) => {
      if (quiet) setIsUpdating(true);
      else setIsLoading(true);
      try {
        const res = await apiRequest<CheckoutPreviewResponse>(
          "/checkout/preview",
          {
            method: "POST",
            body: JSON.stringify({
              addressId: addressId || undefined,
              promoCode: promoCode || undefined,
            }),
          }
        );
        setPreview(res);
        setPromoError(res.promoError);
        setLoadError(null);
        if (res.selectedAddress && res.selectedAddress.id !== addressId) {
          setSelectedAddressId(res.selectedAddress.id);
        }
        if (res.customerRisk?.codBlocked) {
          setPaymentMethod("BKASH");
        }
        return res;
      } catch (err) {
        setLoadError(
          err instanceof ApiError
            ? err.message
            : "Could not load checkout summary."
        );
        return null;
      } finally {
        setIsLoading(false);
        setIsUpdating(false);
      }
    },
    []
  );

  useEffect(() => {
    if (isAuthLoading || !user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<CheckoutPreviewResponse>(
          "/checkout/preview",
          {
            method: "POST",
            body: JSON.stringify({
              addressId: initialAddressId || undefined,
              promoCode: initialPromo || undefined,
            }),
          }
        );
        if (!active) return;
        setPreview(res);
        setPromoError(res.promoError);
        setLoadError(null);
        if (res.selectedAddress && res.selectedAddress.id !== initialAddressId) {
          setSelectedAddressId(res.selectedAddress.id);
        }
        if (res.customerRisk?.codBlocked) {
          setPaymentMethod("BKASH");
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof ApiError
            ? err.message
            : "Could not load checkout summary."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialAddressId, initialPromo, isAuthLoading, user]);

  const groupedBySeller = useMemo(() => {
    const items = preview?.items ?? [];
    const groups = new Map<
      string,
      {
        sellerName: string;
        sellerInitials: string;
        sellerVerified: boolean;
        items: CheckoutItem[];
      }
    >();
    for (const item of items) {
      const existing = groups.get(item.sellerName);
      if (existing) existing.items.push(item);
      else
        groups.set(item.sellerName, {
          sellerName: item.sellerName,
          sellerInitials: item.sellerInitials,
          sellerVerified: item.sellerVerified,
          items: [item],
        });
    }
    return Array.from(groups.values());
  }, [preview?.items]);

  const eligiblePromoProductIds = useMemo(
    () => new Set(preview?.promo?.eligibleProductIds ?? []),
    [preview?.promo?.eligibleProductIds]
  );

  const handleSelectAddress = async (addressId: string) => {
    setSelectedAddressId(addressId);
    setIsAddressPickerOpen(false);
    await loadPreview(addressId, appliedPromoCode, true);
  };

  const handleApplyPromo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setPromoError("Enter a promo code to apply.");
      return;
    }
    const res = await loadPreview(selectedAddressId, clean, true);
    if (res?.promo?.valid) {
      setAppliedPromoCode(res.promo.code);
      setPromoInput(res.promo.code);
    }
  };

  const handleRemovePromo = async () => {
    setAppliedPromoCode("");
    setPromoInput("");
    setPromoError(null);
    await loadPreview(selectedAddressId, "", true);
  };

  const handlePlaceOrder = async () => {
    if (!preview?.selectedAddress) {
      setPlaceError("Please add and select a delivery address first.");
      return;
    }
    if (isPlacingOrder) return;
    setPlaceError(null);
    setIsPlacingOrder(true);
    try {
      const res = await apiRequest<{
        outcome: "success" | "redirect";
        groupCode: string;
        bkashURL?: string;
      }>("/orders/place", {
        method: "POST",
        body: JSON.stringify({
          addressId: preview.selectedAddress.id,
          paymentMethod,
          promoCode: preview.promo?.valid ? preview.promo.code : undefined,
          incompleteSessionKey: getCheckoutSessionKey(),
        }),
      });

      if (res.outcome === "redirect" && res.bkashURL) {
        window.location.href = res.bkashURL;
        return;
      }

      try {
        window.sessionStorage.removeItem("icchey_checkout_session_key");
        checkoutSessionKeyRef.current = "";
      } catch {
        // ignore storage errors
      }
      await refreshCart();
      router.push(`/checkout/success?order=${encodeURIComponent(res.groupCode)}`);
    } catch (err) {
      setPlaceError(
        err instanceof ApiError
          ? err.message
          : "Could not place your order. Please try again."
      );
      setIsPlacingOrder(false);
    }
  };

  if (isAuthLoading || (user && isLoading)) {
    return (
      <div className="flex h-72 items-center justify-center gap-2 border border-border bg-surface text-[13px] text-on-surface-muted shadow-card">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Preparing your checkout summary...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-14 text-center shadow-card">
        <span className="flex h-16 w-16 items-center justify-center bg-surface-subtle text-primary">
          <Lock className="h-7 w-7" strokeWidth={1.75} />
        </span>
        <h1 className="text-[20px] font-semibold text-primary">
          Sign in to continue to checkout
        </h1>
        <Link
          href="/login?next=/checkout"
          className="inline-flex h-11 items-center bg-primary px-6 text-[14px] font-semibold text-on-primary hover:bg-primary-hover"
        >
          Sign In
        </Link>
      </section>
    );
  }

  if (!preview || preview.items.length === 0) {
    return (
      <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-14 text-center shadow-card">
        <Package className="h-10 w-10 text-on-surface-muted" strokeWidth={1.5} />
        <div className="flex flex-col gap-1">
          <h1 className="text-[20px] font-semibold text-primary">
            No items selected for checkout
          </h1>
          <p className="text-[13px] text-on-surface-muted">
            Select products in your cart first to review your checkout summary.
          </p>
        </div>
        <Link
          href="/cart"
          className="inline-flex h-10 items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Cart</span>
        </Link>
      </section>
    );
  }

  const selectedAddress = preview.selectedAddress;

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[13px] text-on-surface-muted"
      >
        <Link href="/" className="hover:text-primary">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/cart" className="hover:text-primary">
          Cart
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-on-surface">Checkout</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Checkout Summary
        </h1>
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface-muted hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Cart</span>
        </Link>
      </div>

      {loadError && (
        <div className="border border-error/25 bg-error-container px-4 py-3 text-[13px] font-medium text-error-text">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: Delivery Address + Order Items */}
        <div className="flex flex-col gap-5">
          {/* Delivery Address Card */}
          <section className="border border-border border-t-2 border-t-primary bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-accent" />
                <h2 className="text-[15px] font-semibold text-primary">
                  Delivery Address
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[12px] font-semibold">
                {preview.addresses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsAddressPickerOpen(true)}
                    className="cursor-pointer text-primary underline underline-offset-4 hover:text-accent"
                  >
                    Change Address
                  </button>
                )}
                <Link
                  href="/account/addresses"
                  className="inline-flex items-center gap-1 text-on-surface-muted hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Manage</span>
                </Link>
              </div>
            </div>

            {selectedAddress ? (
              <div className="mt-4 flex flex-col gap-1.5 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-primary">
                    {selectedAddress.recipient}
                  </span>
                  <span className="text-on-surface-muted tabular-nums">
                    {selectedAddress.phone}
                  </span>
                  <span className="bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-on-surface-muted">
                    {selectedAddress.label}
                  </span>
                  {selectedAddress.isDefault && (
                    <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold text-on-accent-container">
                      Default
                    </span>
                  )}
                </div>
                <p className="leading-5 text-on-surface">
                  {selectedAddress.street}
                </p>
                <p className="text-on-surface-muted">
                  {selectedAddress.upazila}, {selectedAddress.district}
                </p>
                <p className="mt-1 inline-flex w-fit items-center gap-1.5 bg-primary-container px-2.5 py-1 text-[11px] font-semibold text-primary tabular-nums">
                  <Truck className="h-3.5 w-3.5" />
                  <span>
                    {selectedAddress.deliveryZone === "dhaka"
                      ? "Inside Dhaka"
                      : "Outside Dhaka"}{" "}
                    · Delivery ৳{selectedAddress.deliveryFee} ({selectedAddress.deliveryEta})
                  </span>
                </p>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-accent-container p-4 text-[13px] text-on-accent-container">
                <span>
                  No delivery address saved yet. Add your district and upazila
                  address to calculate exact delivery charge.
                </span>
                <Link
                  href="/account/addresses"
                  className="inline-flex h-9 shrink-0 items-center bg-primary px-4 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
                >
                  Add Address
                </Link>
              </div>
            )}
          </section>

          {/* Items Grouped by Seller */}
          {groupedBySeller.map((group) => (
            <section
              key={group.sellerName}
              className="overflow-hidden border border-border bg-surface shadow-card"
            >
              <div className="flex items-center gap-2.5 border-b border-border bg-surface-subtle/60 px-5 py-3">
                <span className="flex h-7 w-7 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                  {group.sellerInitials}
                </span>
                <span className="text-[14px] font-semibold text-primary">
                  {group.sellerName}
                </span>
                {group.sellerVerified && (
                  <span className="inline-flex items-center gap-1 bg-success-container px-2 py-0.5 text-[11px] font-semibold text-success-text">
                    <BadgeCheck className="h-3 w-3" />
                    <span>Verified</span>
                  </span>
                )}
              </div>

              <ul className="divide-y divide-border">
                {group.items.map((item) => {
                  const variantEntries = Object.entries(item.variants ?? {});
                  const promoMatched = eligiblePromoProductIds.has(
                    item.productId
                  );
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-4 p-4 sm:p-5"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-border bg-surface-subtle sm:h-20 sm:w-20">
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.title}
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        ) : (
                          <Package className="m-auto h-5 w-5 text-on-surface-muted" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-on-surface">
                          {item.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {variantEntries.map(([k, v]) => (
                            <span
                              key={k}
                              className="border border-border bg-surface-subtle px-2 py-0.5 text-[11px] text-on-surface-muted"
                            >
                              {k}: <strong className="text-primary">{v}</strong>
                            </span>
                          ))}
                          {item.isFlashDeal && (
                            <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold text-on-accent-container">
                              Flash Deal
                            </span>
                          )}
                          {promoMatched && preview.promo && (
                            <span className="inline-flex items-center gap-1 bg-success-container px-2 py-0.5 text-[11px] font-semibold text-success-text">
                              <Tag className="h-3 w-3" />
                              <span>{preview.promo.code}</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[12px] text-on-surface-muted tabular-nums">
                          {formatTaka(item.unitPrice)} &times; {item.quantity}
                        </p>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-[15px] font-semibold text-primary">
                          {formatTaka(item.unitPrice * item.quantity)}
                        </p>
                        {item.originalPrice > item.unitPrice && (
                          <p className="text-[12px] text-on-surface-muted line-through">
                            {formatTaka(item.originalPrice * item.quantity)}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        {/* Right: Order Summary */}
        <aside>
          <div className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6 lg:sticky lg:top-[96px]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-semibold text-primary">
                Order Summary
              </h2>
              {isUpdating && (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              )}
            </div>

            {/* Promo Code */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="checkout-promo-input"
                className="text-[13px] font-medium text-primary"
              >
                Promo Code
              </label>
              <form onSubmit={(e) => void handleApplyPromo(e)} className="flex gap-2">
                <input
                  id="checkout-promo-input"
                  type="text"
                  value={promoInput}
                  onChange={(e) => {
                    setPromoInput(e.target.value);
                    if (promoError) setPromoError(null);
                  }}
                  placeholder="Enter promo code"
                  className="h-10 min-w-0 flex-1 border border-border-strong bg-surface-subtle px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="h-10 shrink-0 cursor-pointer bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
                >
                  Apply
                </button>
              </form>

              {promoError && (
                <p className="bg-error-container px-2.5 py-1.5 text-[12px] font-medium text-error-text">
                  {promoError}
                </p>
              )}

              {preview.promo?.valid && (
                <div className="flex items-center justify-between gap-2 bg-success-container px-2.5 py-1.5 text-[12px] font-semibold text-success-text">
                  <span className="inline-flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" />
                    <span>
                      {preview.promo.code}
                      {preview.promo.freeShipping
                        ? " (Free Shipping)"
                        : ` (-${formatTaka(preview.promo.discountAmount)})`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRemovePromo()}
                    aria-label="Remove promo code"
                    className="cursor-pointer opacity-80 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <dl className="flex flex-col gap-2.5 border-t border-border pt-4 text-[14px] tabular-nums">
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-muted">
                  Subtotal ({preview.selectedQuantity}{" "}
                  {preview.selectedQuantity === 1 ? "item" : "items"})
                </dt>
                <dd className="font-medium text-on-surface">
                  {formatTaka(preview.subtotal)}
                </dd>
              </div>

              {preview.discountAmount > 0 && preview.promo && (
                <div className="flex justify-between gap-2">
                  <dt className="text-on-surface-muted">
                    Promo ({preview.promo.code})
                  </dt>
                  <dd className="font-medium text-success-text">
                    -{formatTaka(preview.discountAmount)}
                  </dd>
                </div>
              )}

              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-muted">
                  Delivery Fee (
                  {preview.deliveryZone === "dhaka"
                    ? "Inside Dhaka"
                    : "Outside Dhaka"}
                  )
                </dt>
                <dd
                  className={`font-medium ${
                    preview.shippingFee === 0
                      ? "text-success-text"
                      : "text-on-surface"
                  }`}
                >
                  {preview.shippingFee === 0
                    ? "Free"
                    : formatTaka(preview.shippingFee)}
                </dd>
              </div>

              <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-border pt-3">
                <dt className="text-[15px] font-semibold text-primary">
                  Total Payable
                </dt>
                <dd className="text-[22px] font-semibold tracking-[-0.02em] text-primary">
                  {formatTaka(preview.totalPayable)}
                </dd>
              </div>
            </dl>

            {/* Payment Method Selector */}
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <span className="text-[13px] font-medium text-primary">
                Payment Method
              </span>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={Boolean(preview.customerRisk?.codBlocked)}
                  onClick={() => setPaymentMethod("COD")}
                  aria-pressed={paymentMethod === "COD"}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                    paymentMethod === "COD"
                      ? "cursor-pointer border-2 border-primary bg-surface"
                      : "cursor-pointer border border-border bg-surface hover:border-primary"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Banknote className="h-4 w-4 shrink-0 text-primary" />
                    <span className="flex flex-col">
                      <span className="text-[13px] font-semibold text-primary">
                        {preview.customerRisk?.codBlocked
                          ? "Cash on Delivery (Unavailable)"
                          : preview.requireCodDeliveryAdvance &&
                              preview.shippingFee > 0
                            ? "Cash on Delivery (Delivery Charge Advance)"
                            : "Cash on Delivery"}
                      </span>
                      <span className="text-[11px] text-on-surface-muted">
                        {preview.customerRisk?.codBlocked
                          ? "Full advance payment via bKash is required for this order."
                          : preview.requireCodDeliveryAdvance &&
                              preview.shippingFee > 0
                            ? `Pay delivery charge (${formatTaka(preview.shippingFee)}) via bKash now, rest (${formatTaka(preview.codDueAmount ?? preview.totalPayable - preview.shippingFee)}) on delivery`
                            : "Pay when you receive your order"}
                      </span>
                    </span>
                  </span>
                  {paymentMethod === "COD" && !preview.customerRisk?.codBlocked && (
                    <Check className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("BKASH")}
                  aria-pressed={paymentMethod === "BKASH"}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors ${
                    paymentMethod === "BKASH"
                      ? "border-2 border-primary bg-surface"
                      : "border border-border bg-surface hover:border-primary"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <CreditCard className="h-4 w-4 shrink-0 text-primary" />
                    <span className="flex flex-col">
                      <span className="text-[13px] font-semibold text-primary">
                        bKash Payment
                      </span>
                      <span className="text-[11px] text-on-surface-muted">
                        Pay securely with bKash Checkout
                      </span>
                    </span>
                  </span>
                  {paymentMethod === "BKASH" && (
                    <Check className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              </div>
            </div>

            {preview.customerRisk?.codBlocked && preview.customerRisk.reason && (
              <div className="border border-error/40 bg-error-container px-3 py-2.5 text-[12px] font-medium text-error-text">
                {preview.customerRisk.reason}
              </div>
            )}

            {!preview.customerRisk?.codBlocked &&
              preview.customerRisk?.requiresCodAdvance &&
              preview.customerRisk.reason &&
              preview.shippingFee > 0 && (
                <div className="border border-accent/50 bg-accent-container px-3 py-2 text-[12px] font-medium text-primary">
                  {preview.customerRisk.reason}
                </div>
              )}

            {paymentMethod === "COD" &&
              preview.requireCodDeliveryAdvance &&
              preview.shippingFee > 0 && (
                <div className="flex flex-col gap-1.5 border border-accent/50 bg-accent-container p-3 text-[12px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-primary">
                      Pay now (Delivery via bKash)
                    </span>
                    <span className="font-semibold text-primary">
                      {formatTaka(preview.codAdvanceAmount ?? preview.shippingFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-accent/30 pt-1.5">
                    <span className="text-on-surface-muted">
                      Remaining Cash on Delivery
                    </span>
                    <span className="font-semibold text-primary">
                      {formatTaka(
                        preview.codDueAmount ??
                          Math.max(0, preview.totalPayable - preview.shippingFee)
                      )}
                    </span>
                  </div>
                </div>
              )}

            {placeError && (
              <p className="border border-error/25 bg-error-container px-3 py-2 text-[12px] font-medium text-error-text">
                {placeError}
              </p>
            )}

            <div className="flex items-start gap-2 border border-border bg-background p-3 text-[12px] text-on-surface-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Estimated delivery:{" "}
                <strong className="text-primary">{preview.deliveryEta}</strong>.
              </span>
            </div>

            <button
              type="button"
              disabled={isPlacingOrder || !selectedAddress}
              onClick={() => void handlePlaceOrder()}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPlacingOrder ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>
                {isPlacingOrder
                  ? paymentMethod === "BKASH" ||
                    (preview.requireCodDeliveryAdvance && preview.shippingFee > 0)
                    ? "Redirecting to bKash..."
                    : "Placing Order..."
                  : paymentMethod === "BKASH"
                    ? `Pay ${formatTaka(preview.totalPayable)} with bKash`
                    : preview.requireCodDeliveryAdvance && preview.shippingFee > 0
                      ? `Pay Delivery Charge (${formatTaka(preview.codAdvanceAmount ?? preview.shippingFee)}) with bKash`
                      : `Place Order (${formatTaka(preview.totalPayable)})`}
              </span>
            </button>
          </div>
        </aside>
      </div>

      {/* Address Switcher Modal */}
      {isAddressPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose delivery address"
        >
          <div className="flex max-h-[85vh] w-full max-w-[560px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-[16px] font-semibold text-primary">
                Select Delivery Address
              </h2>
              <button
                type="button"
                onClick={() => setIsAddressPickerOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="flex-1 divide-y divide-border overflow-y-auto">
              {preview.addresses.map((addr) => {
                const isSelected = addr.id === selectedAddress?.id;
                return (
                  <li key={addr.id}>
                    <button
                      type="button"
                      onClick={() => void handleSelectAddress(addr.id)}
                      className={`flex w-full cursor-pointer items-start justify-between gap-3 p-4 text-left transition-colors ${
                        isSelected
                          ? "bg-primary-container/60"
                          : "hover:bg-surface-subtle/50"
                      }`}
                    >
                      <div className="flex flex-col gap-1 text-[13px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-primary">
                            {addr.recipient}
                          </span>
                          <span className="text-on-surface-muted tabular-nums">
                            {addr.phone}
                          </span>
                          <span className="bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-on-surface-muted">
                            {addr.label}
                          </span>
                        </div>
                        <p className="text-on-surface">{addr.street}</p>
                        <p className="text-[12px] text-on-surface-muted tabular-nums">
                          {addr.upazila}, {addr.district} · Delivery ৳
                          {addr.deliveryFee}
                        </p>
                      </div>
                      {isSelected && (
                        <Check className="mt-1 h-4 w-4 shrink-0 text-primary" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center justify-between border-t border-border bg-surface-subtle/50 px-5 py-3.5">
              <Link
                href="/account/addresses"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:text-accent"
              >
                <Plus className="h-4 w-4" />
                <span>Add New Address</span>
              </Link>
              <button
                type="button"
                onClick={() => setIsAddressPickerOpen(false)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
