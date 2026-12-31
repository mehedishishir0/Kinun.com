"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Eye,
  Loader2,
  Mail,
  Package,
  Phone,
  Search,
  Star,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

interface AdminReviewRow {
  id: string;
  rating: number;
  comment: string;
  images: string[];
  helpfulCount: number;
  sellerReply: string | null;
  createdAt: string;
  orderNumber: string;
  orderDate: string;
  customer: {
    id: string;
    name: string;
    initials: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    isVerified: boolean;
  };
  seller: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    rating: number;
    reviewCount: number;
  };
  product: {
    id: string;
    title: string;
    slug: string;
    brand: string | null;
    image: string;
    rating: number;
    reviewCount: number;
    purchasedPrice: number;
    purchasedQty: number;
    variants: Record<string, string>;
  };
}

const RATING_TABS = ["All", "5", "4", "3", "2", "1"] as const;
type RatingTab = (typeof RATING_TABS)[number];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AdminReviewsClient() {
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ratingFilter, setRatingFilter] = useState<RatingTab>("All");
  const [sellerFilter, setSellerFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [selectedReview, setSelectedReview] = useState<AdminReviewRow | null>(
    null
  );
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ reviews: AdminReviewRow[] }>(
          "/admin/reviews",
          { method: "GET" }
        );
        if (!active) return;
        setReviews(res.reviews ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError ? err.message : "Could not load reviews."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const sellers = useMemo(() => {
    const unique = Array.from(new Set(reviews.map((r) => r.seller.name)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return reviews.filter((review) => {
      if (ratingFilter !== "All" && review.rating !== Number(ratingFilter)) {
        return false;
      }
      if (sellerFilter !== "All" && review.seller.name !== sellerFilter) {
        return false;
      }
      if (needle) {
        const hay =
          `${review.product.title} ${review.seller.name} ${review.customer.name} ${review.customer.email} ${review.orderNumber} ${review.comment}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [reviews, ratingFilter, sellerFilter, query]);

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/admin/reviews/${id}`, { method: "DELETE" });
      setReviews((prev) => prev.filter((r) => r.id !== id));
      if (selectedReview?.id === id) setSelectedReview(null);
      notify("success", "Review deleted and ratings updated.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete review."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Reviews
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {reviews.length}
        </span>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {RATING_TABS.map((tab) => {
            const isActive = ratingFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setRatingFilter(tab)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1 border px-3 text-[12px] font-semibold transition-colors tabular-nums ${
                  isActive
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                }`}
              >
                {tab === "All" ? (
                  <span>All</span>
                ) : (
                  <>
                    <span>{tab}</span>
                    <Star
                      className={`h-3 w-3 ${
                        isActive
                          ? "fill-on-primary text-on-primary"
                          : "fill-accent text-accent"
                      }`}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              aria-label="Filter by seller"
              className="h-9 w-full cursor-pointer appearance-none border border-border-strong bg-surface-subtle pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none sm:w-[190px]"
            >
              <option value="All">All Sellers</option>
              {sellers.map((seller) => (
                <option key={seller} value={seller}>
                  {seller}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
              aria-hidden="true"
            />
          </div>

          <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary sm:w-[240px]">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product, client..."
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Reviews List */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading all reviews...</span>
        </div>
      ) : filteredReviews.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface py-16 text-center shadow-card">
          <Star className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
          <p className="text-[14px] text-on-surface-muted">
            No reviews found.
          </p>
        </section>
      ) : (
        <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[13px]">
              <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                <tr>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Product &amp; Store</th>
                  <th className="px-5 py-3.5">Rating</th>
                  <th className="px-5 py-3.5">Review</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredReviews.map((review) => (
                  <tr
                    key={review.id}
                    className="transition-colors hover:bg-surface-subtle/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden bg-primary text-[11px] font-semibold text-on-primary">
                          {review.customer.avatarUrl ? (
                            <Image
                              src={review.customer.avatarUrl}
                              alt={review.customer.name}
                              fill
                              unoptimized
                              sizes="36px"
                              className="object-cover"
                            />
                          ) : (
                            review.customer.initials
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-primary">
                            {review.customer.name}
                          </p>
                          <p className="truncate text-[12px] text-on-surface-muted">
                            {review.orderNumber}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                          {review.product.image ? (
                            <Image
                              src={review.product.image}
                              alt={review.product.title}
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <Package className="h-4 w-4 text-on-surface-muted" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-[220px] truncate font-medium text-primary">
                            {review.product.title}
                          </p>
                          <p className="truncate text-[12px] text-on-surface-muted">
                            {review.seller.name}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="inline-flex items-center gap-1 font-semibold text-primary tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                        <span>{review.rating}.0</span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <p className="max-w-[280px] truncate text-on-surface">
                        {review.comment}
                      </p>
                      {review.images.length > 0 && (
                        <span className="mt-1 inline-block text-[11px] font-medium text-on-surface-muted tabular-nums">
                          {review.images.length}{" "}
                          {review.images.length === 1 ? "photo" : "photos"}
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedReview(review)}
                          aria-label="View review details"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === review.id}
                          onClick={() => void handleDelete(review.id)}
                          aria-label="Delete review"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Full Review Details Modal (Client Profile + Product Info + Review + Photos) */}
      {selectedReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Review details"
        >
          <div className="flex max-h-[90vh] w-full max-w-[740px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
              <div>
                <h2 className="text-[18px] font-semibold text-primary">
                  Review Details
                </h2>
                <p className="text-[12px] text-on-surface-muted tabular-nums">
                  Order {selectedReview.orderNumber} &middot; Reviewed{" "}
                  {formatDateTime(selectedReview.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6 text-[13px]">
              {/* Customer Profile + Product Info */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Customer Card */}
                <div className="border border-border bg-background p-4">
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Customer Profile
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden bg-primary text-[14px] font-semibold text-on-primary">
                      {selectedReview.customer.avatarUrl ? (
                        <Image
                          src={selectedReview.customer.avatarUrl}
                          alt={selectedReview.customer.name}
                          fill
                          unoptimized
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : (
                        selectedReview.customer.initials
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-semibold text-primary">
                          {selectedReview.customer.name}
                        </p>
                        {selectedReview.customer.isVerified && (
                          <BadgeCheck className="h-4 w-4 shrink-0 text-success" />
                        )}
                      </div>
                      <p className="mt-0.5 inline-flex items-center gap-1 truncate text-[12px] text-on-surface-muted">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {selectedReview.customer.email}
                        </span>
                      </p>
                      {selectedReview.customer.phone && (
                        <p className="inline-flex items-center gap-1 text-[12px] text-on-surface-muted tabular-nums">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span>{selectedReview.customer.phone}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Product Card */}
                <div className="border border-border bg-background p-4">
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Product &amp; Store Info
                  </p>
                  <div className="flex items-start gap-3">
                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                      {selectedReview.product.image ? (
                        <Image
                          src={selectedReview.product.image}
                          alt={selectedReview.product.title}
                          fill
                          unoptimized
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <Package className="h-5 w-5 text-on-surface-muted" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-5 text-primary">
                        {selectedReview.product.title}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-on-surface-muted">
                        <Store className="h-3 w-3 shrink-0" />
                        <span>{selectedReview.seller.name}</span>
                      </p>
                      <p className="mt-1 text-[12px] text-on-surface tabular-nums">
                        Paid: {formatTaka(selectedReview.product.purchasedPrice)}{" "}
                        &times; {selectedReview.product.purchasedQty} &middot;
                        Avg ★ {selectedReview.product.rating} (
                        {selectedReview.product.reviewCount})
                      </p>
                      {Object.keys(selectedReview.product.variants).length >
                        0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {Object.entries(selectedReview.product.variants).map(
                            ([k, v]) => (
                              <span
                                key={k}
                                className="border border-border bg-surface px-1.5 py-0.5 text-[10px] text-on-surface-muted"
                              >
                                {k}: <strong className="text-primary">{v}</strong>
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Review Body */}
              <div className="flex flex-col gap-3 border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= selectedReview.rating
                            ? "fill-accent text-accent"
                            : "text-border-strong"
                        }`}
                        strokeWidth={1.5}
                      />
                    ))}
                  </div>
                  <span className="text-[12px] text-on-surface-muted tabular-nums">
                    Helpful: {selectedReview.helpfulCount}
                  </span>
                </div>

                <p className="text-[14px] leading-6 text-on-surface">
                  {selectedReview.comment}
                </p>

                {selectedReview.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedReview.images.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setLightboxUrl(url)}
                        className="relative h-20 w-20 cursor-pointer overflow-hidden border border-border bg-surface-subtle hover:opacity-90"
                      >
                        <Image
                          src={url}
                          alt={`Review photo ${idx + 1}`}
                          fill
                          unoptimized
                          sizes="80px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {selectedReview.sellerReply && (
                  <div className="mt-1 border-l-2 border-primary bg-surface-subtle/60 px-4 py-3 text-[13px]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-primary">
                      Seller Reply
                    </p>
                    <p className="mt-1 leading-5 text-on-surface">
                      {selectedReview.sellerReply}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <button
                type="button"
                disabled={busyId === selectedReview.id}
                onClick={() => void handleDelete(selectedReview.id)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-error/40 bg-surface px-4 text-[12px] font-semibold text-error-text hover:bg-error-container disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Review</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-primary/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-2xl border border-border bg-surface p-2"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="relative aspect-square w-full bg-surface-subtle sm:aspect-[4/3]">
              <Image
                src={lightboxUrl}
                alt="Full review photo"
                fill
                unoptimized
                sizes="672px"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      )}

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
            <Check className="h-4 w-4 shrink-0" />
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
