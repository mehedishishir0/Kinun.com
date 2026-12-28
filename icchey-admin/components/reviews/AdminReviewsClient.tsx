"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Search, Star, Trash2, X } from "lucide-react";
import { INITIAL_ADMIN_REVIEWS } from "@/data/reviews";
import type { AdminReview } from "@/types/admin";

const RATING_TABS = ["All", "5", "4", "3", "2", "1"] as const;
type RatingTab = (typeof RATING_TABS)[number];

export function AdminReviewsClient() {
  const [reviews, setReviews] = useState<AdminReview[]>(INITIAL_ADMIN_REVIEWS);
  const [ratingFilter, setRatingFilter] = useState<RatingTab>("All");
  const [sellerFilter, setSellerFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const sellers = useMemo(() => {
    const unique = Array.from(new Set(reviews.map((r) => r.sellerName)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return reviews.filter((review) => {
      if (ratingFilter !== "All" && review.rating !== Number(ratingFilter)) {
        return false;
      }
      if (sellerFilter !== "All" && review.sellerName !== sellerFilter) {
        return false;
      }
      if (needle) {
        const hay =
          `${review.productTitle} ${review.sellerName} ${review.customerName} ${review.comment}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [reviews, ratingFilter, sellerFilter, query]);

  const deleteReview = (id: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== id));
    setToast("Review deleted.");
    window.setTimeout(() => setToast(null), 2600);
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
                        isActive ? "fill-on-primary text-on-primary" : "fill-accent text-accent"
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
              placeholder="Search product, customer..."
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Reviews List */}
      {filteredReviews.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface py-16 text-center shadow-card">
          <Star className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
          <p className="text-[14px] text-on-surface-muted">No reviews found.</p>
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredReviews.map((review) => (
            <article
              key={review.id}
              className="flex flex-col gap-3.5 border border-border bg-surface p-5 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                    {review.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-primary">
                      {review.customerName}
                    </p>
                    <p className="text-[12px] text-on-surface-muted tabular-nums">
                      {review.productTitle} &middot;{" "}
                      <span className="font-medium text-on-surface">
                        {review.sellerName}
                      </span>{" "}
                      &middot; {review.date}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div
                    className="flex items-center gap-0.5"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= review.rating
                            ? "fill-accent text-accent"
                            : "text-border-strong"
                        }`}
                        strokeWidth={1.5}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteReview(review.id)}
                    aria-label={`Delete review by ${review.customerName}`}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border bg-surface px-2.5 text-[12px] font-medium text-on-surface-muted transition-colors hover:border-error/40 hover:bg-error-container hover:text-error-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <p className="text-[14px] leading-6 text-on-surface">
                {review.comment}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border border-success/20 bg-success-container px-4 py-3 text-[13px] font-medium text-success-text shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm"
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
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
