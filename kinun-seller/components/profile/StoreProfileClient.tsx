"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Camera,
  Check,
  Clock,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  Star,
  X,
} from "lucide-react";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { formatTaka } from "@/lib/format";
import type { SellerProduct } from "@/types/seller";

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

export function StoreProfileClient() {
  const { products } = useSellerProducts();
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const [storeName, setStoreName] = useState("Nordic Audio Official");
  const [tagline, setTagline] = useState(
    "Studio-grade wireless audio, mechanical keyboards & creator gear."
  );
  const [address, setAddress] = useState("House 18, Road 11, Banani");
  const [city, setCity] = useState("Dhaka, Bangladesh");
  const [phone, setPhone] = useState("01711223344");
  const [email, setEmail] = useState("support@nordicaudio.com");
  const [hours, setHours] = useState("Sat – Thu, 10:00 AM – 8:00 PM");

  const [isEditing, setIsEditing] = useState(false);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 2800);
  };

  const handleImagePick = (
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
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        if (target === "cover") {
          setCoverUrl(reader.result);
          notify("success", "Cover photo updated.");
        } else {
          setLogoUrl(reader.result);
          notify("success", "Store logo updated.");
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveInfo = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!storeName.trim()) {
      notify("error", "Store name is required.");
      return;
    }
    setIsEditing(false);
    notify("success", "Store profile updated.");
  };

  const initials = storeName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Store Cover & Identity Card */}
      <section className="overflow-hidden border border-border bg-surface shadow-card">
        {/* Hidden File Inputs */}
        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => handleImagePick(e, "cover")}
          className="sr-only"
        />
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => handleImagePick(e, "logo")}
          className="sr-only"
        />

        {/* Cover Photo */}
        <div className="relative h-[180px] w-full overflow-hidden bg-primary sm:h-[220px]">
          {coverUrl ? (
            <Image
              src={coverUrl}
              alt={`${storeName} cover`}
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
                onClick={() => {
                  setCoverUrl(null);
                  notify("success", "Cover photo removed.");
                }}
                className="inline-flex h-9 cursor-pointer items-center border border-border bg-surface/95 px-3 text-[12px] font-semibold text-on-surface-muted transition-colors hover:border-error/40 hover:text-error"
              >
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border bg-surface/95 px-3.5 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-surface"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Change Cover</span>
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
                  alt={`${storeName} logo`}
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
                onClick={() => logoInputRef.current?.click()}
                aria-label="Change store logo"
                className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center border-l border-t border-border bg-surface text-primary transition-colors hover:bg-accent hover:text-on-accent"
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5 pb-0.5 pt-3.5 sm:pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[26px]">
                  {storeName}
                </h1>
                <span className="inline-flex items-center gap-1 bg-success-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-success-text">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verified Seller</span>
                </span>
              </div>
              <p className="text-[13px] leading-5 text-on-surface-muted">
                {tagline}
              </p>
            </div>
          </div>

          {/* Store Stats */}
          <div className="flex items-center gap-6 border-t border-border pt-4 tabular-nums lg:border-t-0 lg:pt-4">
            <div className="flex flex-col">
              <span className="inline-flex items-center gap-1 text-[18px] font-semibold leading-6 text-primary">
                <span>4.9</span>
                <Star className="h-4 w-4 fill-accent text-accent" aria-hidden="true" />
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
              onClick={() => setIsEditing(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>

        {isEditing ? (
          <form onSubmit={handleSaveInfo} className="mt-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Store Name
                </label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-[13px] font-medium text-primary">
                  Tagline
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Street Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  City / Country
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Business Hours
                </label>
                <input
                  type="text"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-primary">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Save Changes</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="inline-flex h-10 cursor-pointer items-center border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
              >
                Cancel
              </button>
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
                <p className="mt-0.5 font-medium text-primary">{address}</p>
                <p className="text-on-surface-muted">{city}</p>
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
                  {phone}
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
                <p className="mt-0.5 font-medium text-primary">{email}</p>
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
                <p className="mt-0.5 font-medium text-primary">{hours}</p>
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
                    <Package className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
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
                      {totalStock === 0 ? "Out of Stock" : `${totalStock} in stock`}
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
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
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
