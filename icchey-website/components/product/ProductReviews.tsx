"use client";

import { useState } from "react";
import Image from "next/image";
import { Star, ThumbsUp, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { ProductReview } from "@/types/marketplace";

interface ProductReviewsProps {
  rating: string;
  reviewCount: number;
  ratingBreakdown: { stars: number; percentage: number }[];
  reviews: ProductReview[];
}

export function ProductReviews({
  rating,
  reviewCount,
  ratingBreakdown,
  reviews,
}: ProductReviewsProps) {
  const [helpfulIds, setHelpfulIds] = useState<string[]>([]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const toggleHelpful = (id: string) => {
    const already = helpfulIds.includes(id);
    setHelpfulIds((prev) =>
      already ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (!already) {
      void apiRequest(`/reviews/${id}/helpful`, { method: "POST" }).catch(
        () => undefined
      );
    }
  };

  return (
    <section
      id="reviews"
      className="border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="grid grid-cols-1 gap-6 border-b border-border pb-5 md:grid-cols-[180px_1fr] md:items-center">
        <div className="flex flex-col gap-1">
          <span className="text-[40px] font-semibold leading-[44px] tracking-[-0.03em] text-primary tabular-nums">
            {rating}
          </span>
          <span className="text-[13px] text-on-surface-muted tabular-nums">
            {reviewCount} verified reviews
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {ratingBreakdown.map((row) => (
            <div key={row.stars} className="flex items-center gap-3 text-[13px]">
              <span className="w-12 shrink-0 text-on-surface tabular-nums">
                {row.stars} star
              </span>
              <div className="h-2 flex-1 overflow-hidden bg-surface-subtle">
                <div
                  className="h-full bg-accent"
                  style={{ width: `${row.percentage}%` }}
                />
              </div>
              <span className="w-10 shrink-0 text-right text-on-surface-muted tabular-nums">
                {row.percentage}%
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        {reviews.length === 0 ? (
          <p className="border border-dashed border-border bg-background px-4 py-8 text-center text-[13px] text-on-surface-muted md:col-span-2">
            No customer reviews yet for this product.
          </p>
        ) : (
          reviews.map((review) => {
            const isHelpful = helpfulIds.includes(review.id);
            const count = review.helpfulCount + (isHelpful ? 1 : 0);

            return (
              <article
                key={review.id}
                className="flex flex-col gap-2.5 border border-border bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center text-[12px] font-semibold text-primary ${
                        review.avatarTone === "primary"
                          ? "bg-primary-container"
                          : "bg-accent-container"
                      }`}
                    >
                      {review.initials}
                    </span>
                    <div className="flex flex-col">
                      <span className="text-[14px] font-semibold leading-5 text-primary">
                        {review.author}
                      </span>
                      <span className="text-[12px] leading-4 text-on-surface-muted">
                        {review.date} &middot; Verified Purchase
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="h-3.5 w-3.5 fill-accent text-accent"
                        strokeWidth={1.5}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-[14px] leading-5 text-on-surface">
                  {review.comment}
                </p>

                {review.images && review.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {review.images.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setLightboxUrl(url)}
                        aria-label="View review photo"
                        className="relative h-16 w-16 cursor-pointer overflow-hidden border border-border bg-surface-subtle transition-opacity hover:opacity-90"
                      >
                        <Image
                          src={url}
                          alt={`Customer review photo ${idx + 1}`}
                          fill
                          unoptimized
                          sizes="64px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
                  <button
                    type="button"
                    onClick={() => toggleHelpful(review.id)}
                    aria-pressed={isHelpful}
                    className={`inline-flex cursor-pointer items-center gap-1 font-medium transition-colors duration-150 ease-out ${
                      isHelpful
                        ? "text-primary"
                        : "text-on-surface-muted hover:text-primary"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tabular-nums">Helpful ({count})</span>
                  </button>

                  {review.sellerReply && (
                    <span className="font-medium text-primary">
                      Seller replied: &ldquo;{review.sellerReply}&rdquo;
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Review Photo Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Review photo preview"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-2xl overflow-hidden border border-border bg-surface p-2"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="relative aspect-square w-full bg-surface-subtle sm:aspect-[4/3]">
              <Image
                src={lightboxUrl}
                alt="Full customer review photo"
                fill
                unoptimized
                sizes="672px"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
