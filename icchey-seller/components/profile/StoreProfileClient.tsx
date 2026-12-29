"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  Camera,
  Check,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  Star,
  X,
} from "lucide-react";
import { useSellerAuth } from "@/components/auth/SellerAuthContext";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type { SellerProduct, SellerStore, StoreStatus } from "@/types/seller";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const STORE_STATUS_META: Record<
  StoreStatus,
  { label: string; className: string; verified: boolean }
> = {
  APPROVED: {
    label: "Verified Seller",
    className: "bg-success-container text-success-text",
    verified: true,
  },
  PENDING: {
    label: "Pending Verification",
    className: "bg-accent-container text-on-accent-container",
    verified: false,
  },
  SUSPENDED: {
    label: "Suspended",
    className: "bg-error-container text-error-text",
    verified: false,
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-error-container text-error-text",
    verified: false,
  },
};

interface StoreFormState {
  name: string;
  tagline: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  businessHours: string;
}

function getTotalStock(product: SellerProduct): number {
  return product.variants.reduce((sum, v) => sum + v.stock, 0);
}

function getPriceRangeLabel(product: SellerProduct): string {
  const prices = product.variants
    .map((v) => (v.salePrice && v.salePrice > 0 ? v.salePrice : v.price))
    .filter((p) => p > 0);
  if (prices.length === 0) return formatTaka(0);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatTaka(min) : `${formatTaka(min)} – ${formatTaka(max)}`;
}

function toFormState(store: SellerStore): StoreFormState {
  return {
    name: store.name ?? "",
    tagline: store.tagline ?? "",
    address: store.address ?? "",
    city: store.city ?? "",
    phone: store.phone ?? "",
    email: store.email ?? "",
    businessHours: store.businessHours ?? "",
  };
}

export function StoreProfileClient() {
  const { user } = useSellerAuth();
  const { products } = useSellerProducts();
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [store, setStore] = useState<SellerStore | null>(null);
  const [isLoadingStore, setIsLoadingStore] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<StoreFormState>({
    name: "",
    tagline: "",
    address: "",
    city: "",
    phone: "",
    email: "",
    businessHours: "",
  });

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isRemovingCover, setIsRemovingCover] = useState(false);
  const [isRemovingLogo, setIsRemovingLogo] = useState(false);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const fallbackFormFromUser = useCallback((): StoreFormState => {
    const fullName = user
      ? `${user.firstName} ${user.lastName}`.trim()
      : "";
    return {
      name: fullName,
      tagline: "",
      address: "",
      city: "Dhaka, Bangladesh",
      phone: user?.phone ?? "",
      email: user?.email ?? "",
      businessHours: "",
    };
  }, [user]);

  const loadStoreData = useCallback(async () => {
    try {
      const data = await apiRequest<{ store: SellerStore | null }>(
        "/seller/store",
        { method: "GET" }
      );
      return { store: data.store, error: null as string | null };
    } catch (error) {
      return {
        store: null as SellerStore | null,
        error:
          error instanceof ApiError
            ? error.message
            : "Failed to load store profile.",
      };
    }
  }, []);

  const applyStoreResult = useCallback(
    (result: { store: SellerStore | null; error: string | null }) => {
      if (result.error) {
        setLoadError(result.error);
      } else {
        setLoadError(null);
        setStore(result.store);
        if (result.store) {
          setForm(toFormState(result.store));
        } else {
          setForm(fallbackFormFromUser());
          setIsEditing(true);
        }
      }
      setIsLoadingStore(false);
    },
    [fallbackFormFromUser]
  );

  const fetchStore = useCallback(async () => {
    setIsLoadingStore(true);
    setLoadError(null);
    const result = await loadStoreData();
    applyStoreResult(result);
  }, [loadStoreData, applyStoreResult]);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadStoreData();
      if (active) applyStoreResult(result);
    })();
    return () => {
      active = false;
    };
  }, [loadStoreData, applyStoreResult]);

  const handleImagePick = async (
    event: ChangeEvent<HTMLInputElement>,
    target: "cover" | "logo"
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      notify("error", "Image size must be 5 MB or less.");
      return;
    }

    const body = new FormData();
    body.append("file", file);

    if (target === "cover") setIsUploadingCover(true);
    else setIsUploadingLogo(true);

    try {
      const data = await apiRequest<{ store: SellerStore }>(
        target === "cover" ? "/seller/store/cover" : "/seller/store/logo",
        { method: "POST", body }
      );
      setStore(data.store);
      if (!isEditing) {
        setForm(toFormState(data.store));
      }
      notify(
        "success",
        target === "cover" ? "Cover photo updated." : "Store logo updated."
      );
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not upload image. Please try again."
      );
    } finally {
      if (target === "cover") setIsUploadingCover(false);
      else setIsUploadingLogo(false);
    }
  };

  const handleRemoveCover = async () => {
    if (!store?.coverUrl) return;
    setIsRemovingCover(true);
    try {
      const data = await apiRequest<{ store: SellerStore }>(
        "/seller/store/cover",
        { method: "DELETE" }
      );
      setStore(data.store);
      notify("success", "Cover photo removed.");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not remove cover photo."
      );
    } finally {
      setIsRemovingCover(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!store?.logoUrl) return;
    setIsRemovingLogo(true);
    try {
      const data = await apiRequest<{ store: SellerStore }>(
        "/seller/store/logo",
        { method: "DELETE" }
      );
      setStore(data.store);
      notify("success", "Store logo removed.");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not remove store logo."
      );
    } finally {
      setIsRemovingLogo(false);
    }
  };

  const handleSaveInfo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      notify("error", "Store name must be at least 2 characters.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: trimmedName,
        tagline: form.tagline.trim() || undefined,
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        businessHours: form.businessHours.trim() || undefined,
      };

      const data = await apiRequest<{ store: SellerStore }>("/seller/store", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      setStore(data.store);
      setForm(toFormState(data.store));
      setIsEditing(false);
      notify("success", "Store profile saved.");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not save store profile."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setForm(store ? toFormState(store) : fallbackFormFromUser());
    setIsEditing(false);
  };

  const displayName = store?.name || form.name || "Your Store";
  const displayTagline =
    store?.tagline || form.tagline || "Add a short tagline for your store.";
  const coverUrl = store?.coverUrl ?? null;
  const logoUrl = store?.logoUrl ?? null;
  const statusMeta = STORE_STATUS_META[store?.status ?? "PENDING"];

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

  if (isLoadingStore) {
    return (
      <div className="flex w-full flex-col gap-6">
        <div className="overflow-hidden border border-border bg-surface shadow-card">
          <div className="h-[180px] w-full animate-pulse bg-surface-subtle sm:h-[220px]" />
          <div className="flex flex-col gap-4 px-5 pb-6 pt-4 sm:px-6">
            <div className="h-6 w-56 animate-pulse bg-surface-subtle" />
            <div className="h-4 w-80 max-w-full animate-pulse bg-surface-subtle" />
          </div>
        </div>
        <div className="border border-border bg-surface p-6 shadow-card">
          <div className="h-5 w-48 animate-pulse bg-surface-subtle" />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-12 animate-pulse bg-surface-subtle" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3 border border-error/30 bg-error-container p-6 text-error-text">
        <div className="flex items-center gap-2 text-[14px] font-semibold">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
        <button
          type="button"
          onClick={() => void fetchStore()}
          className="inline-flex h-9 cursor-pointer items-center border border-error/40 bg-surface px-4 text-[12px] font-semibold text-primary hover:border-primary"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Store Cover & Identity Card */}
      <section className="overflow-hidden border border-border bg-surface shadow-card">
        {/* Hidden File Inputs */}
        <input
          ref={coverInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => void handleImagePick(e, "cover")}
          className="sr-only"
        />
        <input
          ref={logoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => void handleImagePick(e, "logo")}
          className="sr-only"
        />

        {/* Cover Photo */}
        <div className="relative h-[180px] w-full overflow-hidden bg-primary sm:h-[220px]">
          {coverUrl ? (
            <Image
              src={coverUrl}
              alt={`${displayName} cover`}
              fill
              unoptimized
              sizes="100vw"
              className="object-cover object-center"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary via-primary-hover to-primary">
              <div className="h-[2px] w-16 bg-accent/70" aria-hidden="true" />
            </div>
          )}

          <div className="absolute right-4 top-4 flex items-center gap-2">
            {coverUrl && (
              <button
                type="button"
                disabled={isRemovingCover || isUploadingCover}
                onClick={() => void handleRemoveCover()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border bg-surface/95 px-3 text-[12px] font-semibold text-on-surface-muted transition-colors hover:border-error/40 hover:text-error disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRemovingCover && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Remove</span>
              </button>
            )}
            <button
              type="button"
              disabled={isUploadingCover || isRemovingCover}
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border bg-surface/95 px-3.5 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isUploadingCover ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isUploadingCover ? "Uploading..." : "Change Cover"}</span>
            </button>
          </div>
        </div>

        {/* Logo, Name & Stats Row */}
        <div className="flex flex-col gap-5 px-5 pb-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            {/* Overlapping Store Logo */}
            <div className="relative -mt-12 h-24 w-24 shrink-0 overflow-hidden border-4 border-surface bg-primary shadow-card">
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt={`${displayName} logo`}
                  fill
                  unoptimized
                  sizes="96px"
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[26px] font-semibold text-on-primary">
                  {initials || "ST"}
                </span>
              )}

              <button
                type="button"
                disabled={isUploadingLogo || isRemovingLogo}
                onClick={() => logoInputRef.current?.click()}
                aria-label="Change store logo"
                className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center border-l border-t border-border bg-surface text-primary transition-colors hover:bg-accent hover:text-on-accent disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUploadingLogo ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <Camera
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </button>

              {logoUrl && (
                <button
                  type="button"
                  disabled={isRemovingLogo || isUploadingLogo}
                  onClick={() => void handleRemoveLogo()}
                  aria-label="Remove store logo"
                  className="absolute right-0 top-0 flex h-6 w-6 cursor-pointer items-center justify-center border-b border-l border-border bg-surface/95 text-on-surface-muted transition-colors hover:bg-error-container hover:text-error-text disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isRemovingLogo ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>

            <div className="flex flex-col gap-1.5 pb-0.5 pt-3.5 sm:pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[26px]">
                  {displayName}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${statusMeta.className}`}
                >
                  {statusMeta.verified ? (
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{statusMeta.label}</span>
                </span>
                {store?.isPaused && (
                  <span className="inline-flex items-center bg-accent-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-on-accent-container">
                    Paused
                  </span>
                )}
              </div>
              <p className="text-[13px] leading-5 text-on-surface-muted">
                {displayTagline}
              </p>
            </div>
          </div>

          {/* Store Stats */}
          <div className="flex items-center gap-6 border-t border-border pt-4 tabular-nums lg:border-t-0 lg:pt-4">
            <div className="flex flex-col">
              <span className="inline-flex items-center gap-1 text-[18px] font-semibold leading-6 text-primary">
                <span>
                  {store && store.rating > 0 ? store.rating.toFixed(1) : "—"}
                </span>
                <Star
                  className="h-4 w-4 fill-accent text-accent"
                  aria-hidden="true"
                />
              </span>
              <span className="text-[12px] text-on-surface-muted">Rating</span>
            </div>

            <div className="h-8 w-px bg-border" aria-hidden="true" />

            <div className="flex flex-col">
              <span className="text-[18px] font-semibold leading-6 text-primary">
                {products.length}
              </span>
              <span className="text-[12px] text-on-surface-muted">Products</span>
            </div>
          </div>
        </div>
      </section>

      {/* Store Details & Address */}
      <section className="border border-border bg-surface p-5 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
          <h2 className="text-[16px] font-semibold text-primary">
            Store Details &amp; Address
          </h2>

          {!isEditing && (
            <button
              type="button"
              onClick={() => {
                setForm(store ? toFormState(store) : fallbackFormFromUser());
                setIsEditing(true);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>

        {!store && isEditing && (
          <p className="mt-4 border border-accent/40 bg-accent-container px-4 py-2.5 text-[13px] text-on-accent-container">
            Complete your store details below to submit your store for verification.
          </p>
        )}

        {isEditing ? (
          <form
            onSubmit={(e) => void handleSaveInfo(e)}
            className="mt-5 flex flex-col gap-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Nordic Audio Official"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-[13px] font-medium text-primary">
                  Tagline
                </label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tagline: e.target.value }))
                  }
                  placeholder="Short description of what you sell"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Street Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, address: e.target.value }))
                  }
                  placeholder="House, Road, Area"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  City / Country
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  placeholder="Dhaka, Bangladesh"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Business Hours
                </label>
                <input
                  type="text"
                  value={form.businessHours}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      businessHours: e.target.value,
                    }))
                  }
                  placeholder="Sat – Thu, 10:00 AM – 8:00 PM"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Phone
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="01711223344"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="support@yourstore.com"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isSaving ? "Saving..." : "Save Changes"}</span>
              </button>
              {store && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleCancelEdit}
                  className="inline-flex h-10 cursor-pointer items-center border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-2.5">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Address
                </p>
                <p className="mt-0.5 font-medium text-primary">
                  {store?.address || "Not set"}
                </p>
                {store?.city && (
                  <p className="text-on-surface-muted">{store.city}</p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Phone
                </p>
                <p className="mt-0.5 font-medium text-primary tabular-nums">
                  {store?.phone || "Not set"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Email
                </p>
                <p className="mt-0.5 font-medium text-primary">
                  {store?.email || "Not set"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Business Hours
                </p>
                <p className="mt-0.5 font-medium text-primary">
                  {store?.businessHours || "Not set"}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* All Store Products */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold leading-6 text-primary">
            All Store Products
          </h2>

          <Link
            href="/products/new"
            className="inline-flex h-9 items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Product</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const totalStock = getTotalStock(product);
            const cover = product.images[0];

            return (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden border border-border bg-surface shadow-card transition-shadow hover:shadow-card-hover"
              >
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-surface-subtle text-on-surface-muted">
                  {cover ? (
                    <Image
                      src={cover}
                      alt={product.title}
                      fill
                      unoptimized
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                      className="object-cover"
                    />
                  ) : (
                    <Package
                      className="h-8 w-8"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <h3 className="truncate text-[14px] font-semibold text-primary">
                    {product.title}
                  </h3>
                  <p className="text-[15px] font-semibold text-primary tabular-nums">
                    {getPriceRangeLabel(product)}
                  </p>

                  <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-[12px] tabular-nums">
                    <span
                      className={
                        totalStock === 0
                          ? "font-semibold text-error-text"
                          : totalStock <= 5
                            ? "font-semibold text-on-accent-container"
                            : "text-on-surface-muted"
                      }
                    >
                      {totalStock === 0
                        ? "Out of Stock"
                        : `${totalStock} in stock`}
                    </span>

                    <Link
                      href="/products"
                      className="font-semibold text-primary underline underline-offset-4 hover:text-accent"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : "border-error/20 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.tone === "success" ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
