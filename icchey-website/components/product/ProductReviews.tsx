"use client";

import { useState } from "react";
import { Star, ThumbsUp } from "lucide-react";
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

  const toggleHelpful = (id: string) => {
    setHelpfulIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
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

              <p className="text-[14px] leading-5 text-on-surface-muted">
                {review.comment}
              </p>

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
    </section>
  );
}
