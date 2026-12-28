"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Pencil, Star, Trash2, X } from "lucide-react";
import { INITIAL_REVIEWS, type AccountReview } from "@/data/account";

export function ReviewsClient() {
  const [reviews, setReviews] = useState<AccountReview[]>(INITIAL_REVIEWS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftComment, setDraftComment] = useState("");
  const [draftRating, setDraftRating] = useState(5);

  const startEdit = (review: AccountReview) => {
    setEditingId(review.id);
    setDraftComment(review.comment);
    setDraftRating(review.rating);
  };

  const saveEdit = (id: string) => {
    if (!draftComment.trim()) return;
    setReviews((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, comment: draftComment.trim(), rating: draftRating }
          : item
      )
    );
    setEditingId(null);
  };

  const removeReview = (id: string) => {
    setReviews((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        My Reviews
      </h1>

      {reviews.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-3 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <Star className="h-7 w-7 text-on-surface-muted" strokeWidth={1.75} />
          <p className="text-[15px] font-medium text-primary">No reviews yet</p>
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {reviews.map((review) => {
            const isEditing = editingId === review.id;
            return (
              <article
                key={review.id}
                className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex items-start gap-4">
                  <Link
                    href={`/products/${review.productSlug}`}
                    className="relative h-16 w-16 shrink-0 overflow-hidden bg-surface-subtle"
                  >
                    <Image
                      src={review.productImage}
                      alt={review.productTitle}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${review.productSlug}`}
                          className="truncate text-[15px] font-semibold text-primary hover:text-accent"
                        >
                          {review.productTitle}
                        </Link>
                        <p className="text-[12px] text-on-surface-muted tabular-nums">
                          {review.seller} &middot; {review.date}
                        </p>
                      </div>

                      {!isEditing && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(review)}
                            aria-label="Edit review"
                            className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-2.5 text-[12px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeReview(review.id)}
                            aria-label="Delete review"
                            className="inline-flex h-8 cursor-pointer items-center justify-center border border-border px-2 text-on-surface-muted hover:border-error/40 hover:text-error"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="mt-3 flex flex-col gap-3">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setDraftRating(star)}
                              aria-label={`Rate ${star} stars`}
                              className="cursor-pointer"
                            >
                              <Star
                                className={`h-5 w-5 ${
                                  star <= draftRating
                                    ? "fill-accent text-accent"
                                    : "text-border-strong"
                                }`}
                                strokeWidth={1.5}
                              />
                            </button>
                          ))}
                        </div>

                        <textarea
                          rows={3}
                          value={draftComment}
                          onChange={(event) => setDraftComment(event.target.value)}
                          className="w-full border border-border-strong bg-surface px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                        />

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(review.id)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mt-2 flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-3.5 w-3.5 ${
                                star <= review.rating
                                  ? "fill-accent text-accent"
                                  : "text-border-strong"
                              }`}
                              strokeWidth={1.5}
                            />
                          ))}
                        </div>
                        <p className="mt-2 text-[14px] leading-6 text-on-surface">
                          {review.comment}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
