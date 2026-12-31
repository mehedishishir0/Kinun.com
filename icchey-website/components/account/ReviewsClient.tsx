"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

interface ReviewImageItem {
  url: string;
  publicId?: string;
}

interface PendingReviewItem {
  orderItemId: string;
  orderNumber: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  productImage: string;
  sellerName: string;
  deliveredAt: string;
}

interface SubmittedReviewItem {
  id: string;
  orderItemId: string;
  orderNumber: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  productImage: string;
  sellerName: string;
  rating: number;
  comment: string;
  images: ReviewImageItem[];
  sellerReply: string | null;
  createdAt: string;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ReviewsClient() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"pending" | "submitted">("pending");
  const [pending, setPending] = useState<PendingReviewItem[]>([]);
  const [reviews, setReviews] = useState<SubmittedReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Active write or edit target
  const [writingOrderItemId, setWritingOrderItemId] = useState<string | null>(
    null
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftRating, setDraftRating] = useState(5);
  const [draftComment, setDraftComment] = useState("");
  const [draftImages, setDraftImages] = useState<ReviewImageItem[]>([]);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          pending: PendingReviewItem[];
          reviews: SubmittedReviewItem[];
        }>("/account/reviews", { method: "GET" });
        if (!active) return;
        const p = res.pending ?? [];
        const r = res.reviews ?? [];
        setPending(p);
        setReviews(r);
        if (p.length === 0 && r.length > 0) setTab("submitted");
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

  const resetDraft = () => {
    setWritingOrderItemId(null);
    setEditingId(null);
    setDraftRating(5);
    setDraftComment("");
    setDraftImages([]);
  };

  const startWrite = (orderItemId: string) => {
    setEditingId(null);
    setWritingOrderItemId(orderItemId);
    setDraftRating(5);
    setDraftComment("");
    setDraftImages([]);
  };

  const startEdit = (review: SubmittedReviewItem) => {
    setWritingOrderItemId(null);
    setEditingId(review.id);
    setDraftRating(review.rating);
    setDraftComment(review.comment);
    setDraftImages(review.images ?? []);
  };

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const remaining = 4 - draftImages.length;
    if (remaining <= 0) {
      notify("error", "You can upload up to 4 photos per review.");
      return;
    }

    setIsUploading(true);
    try {
      const toUpload = files.slice(0, remaining);
      const uploadedList: ReviewImageItem[] = [];
      for (const file of toUpload) {
        if (!file.type.startsWith("image/")) continue;
        const formData = new FormData();
        formData.append("file", file);
        const res = await apiRequest<{ url: string; publicId: string }>(
          "/upload/image?folder=reviews",
          {
            method: "POST",
            body: formData,
          }
        );
        uploadedList.push({ url: res.url, publicId: res.publicId });
      }
      setDraftImages((prev) => [...prev, ...uploadedList].slice(0, 4));
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not upload photo."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const submitNewReview = async (orderItemId: string) => {
    if (!draftComment.trim()) {
      notify("error", "Please write a short review comment.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await apiRequest<{ review: SubmittedReviewItem }>(
        "/account/reviews",
        {
          method: "POST",
          body: JSON.stringify({
            orderItemId,
            rating: draftRating,
            comment: draftComment.trim(),
            images: draftImages,
          }),
        }
      );
      setPending((prev) =>
        prev.filter((item) => item.orderItemId !== orderItemId)
      );
      setReviews((prev) => [res.review, ...prev]);
      resetDraft();
      setTab("submitted");
      notify("success", "Thank you! Your verified review is now live.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not submit review."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const saveEdit = async (reviewId: string) => {
    if (!draftComment.trim()) {
      notify("error", "Review comment cannot be empty.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await apiRequest<{
        review: {
          id: string;
          rating: number;
          comment: string;
          images: ReviewImageItem[];
        };
      }>(`/account/reviews/${reviewId}`, {
        method: "PATCH",
        body: JSON.stringify({
          rating: draftRating,
          comment: draftComment.trim(),
          images: draftImages,
        }),
      });
      setReviews((prev) =>
        prev.map((item) =>
          item.id === reviewId
            ? {
                ...item,
                rating: res.review.rating,
                comment: res.review.comment,
                images: res.review.images,
              }
            : item
        )
      );
      resetDraft();
      notify("success", "Review updated.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update review."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const removeReview = async (id: string) => {
    try {
      await apiRequest(`/account/reviews/${id}`, { method: "DELETE" });
      setReviews((prev) => prev.filter((item) => item.id !== id));
      notify("success", "Review deleted.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete review."
      );
    }
  };

  const renderDraftEditor = (onSubmit: () => void, submitLabel: string) => (
    <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
      {/* Star Picker */}
      <div className="flex items-center gap-1.5">
        <span className="mr-1 text-[12px] font-medium text-on-surface-muted">
          Rating:
        </span>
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

      {/* Comment */}
      <textarea
        rows={3}
        value={draftComment}
        onChange={(event) => setDraftComment(event.target.value)}
        placeholder="Share your experience with the product quality, fit, and delivery..."
        className="w-full border border-border-strong bg-surface px-3 py-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
      />

      {/* Photo Uploads */}
      <div className="flex flex-col gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => void handlePhotoUpload(e)}
          className="sr-only"
        />
        <div className="flex flex-wrap items-center gap-2.5">
          {draftImages.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className="relative h-16 w-16 overflow-hidden border border-border bg-surface-subtle"
            >
              <Image
                src={img.url}
                alt={`Review photo ${idx + 1}`}
                fill
                unoptimized
                sizes="64px"
                className="object-cover"
              />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() =>
                  setDraftImages((prev) => prev.filter((_, i) => i !== idx))
                }
                className="absolute right-0.5 top-0.5 flex h-5 w-5 cursor-pointer items-center justify-center bg-primary/80 text-on-primary"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          {draftImages.length < 4 && (
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-border-strong bg-surface-subtle text-[10px] font-medium text-on-surface-muted hover:border-primary hover:text-primary disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <ImagePlus className="h-4 w-4" />
                  <span>Add Photo</span>
                </>
              )}
            </button>
          )}
        </div>
        <p className="text-[11px] text-on-surface-muted">
          Optional: upload up to 4 real product photos.
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={isSaving || isUploading}
          onClick={onSubmit}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{submitLabel}</span>
        </button>
        <button
          type="button"
          onClick={resetDraft}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          My Reviews
        </h1>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTab("pending");
              resetDraft();
            }}
            className={`cursor-pointer border px-3 py-1.5 text-[12px] font-semibold tabular-nums transition-colors ${
              tab === "pending"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
            }`}
          >
            To Review ({pending.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("submitted");
              resetDraft();
            }}
            className={`cursor-pointer border px-3 py-1.5 text-[12px] font-semibold tabular-nums transition-colors ${
              tab === "submitted"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
            }`}
          >
            My Reviews ({reviews.length})
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading your reviews...</span>
        </div>
      ) : tab === "pending" ? (
        pending.length === 0 ? (
          <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface px-6 py-16 text-center shadow-card">
            <Star className="h-7 w-7 text-on-surface-muted" strokeWidth={1.75} />
            <p className="text-[15px] font-medium text-primary">
              No delivered products waiting for review
            </p>
            <p className="text-[13px] text-on-surface-muted">
              Once an order is marked delivered, it will appear here so you can
              share your feedback and photos.
            </p>
          </section>
        ) : (
          <div className="flex flex-col gap-3">
            {pending.map((item) => {
              const isWriting = writingOrderItemId === item.orderItemId;
              return (
                <article
                  key={item.orderItemId}
                  className="flex flex-col border border-border bg-surface p-5 shadow-card"
                >
                  <div className="flex items-start gap-4">
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle"
                    >
                      {item.productImage ? (
                        <Image
                          src={item.productImage}
                          alt={item.productTitle}
                          fill
                          unoptimized
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : (
                        <Package className="h-5 w-5 text-on-surface-muted" />
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.productSlug}`}
                            className="text-[15px] font-semibold text-primary hover:text-accent"
                          >
                            {item.productTitle}
                          </Link>
                          <p className="text-[12px] text-on-surface-muted tabular-nums">
                            {item.sellerName} &middot; {item.orderNumber}{" "}
                            &middot; Delivered {formatDate(item.deliveredAt)}
                          </p>
                        </div>

                        {!isWriting && (
                          <button
                            type="button"
                            onClick={() => startWrite(item.orderItemId)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
                          >
                            <Star className="h-3.5 w-3.5" />
                            <span>Write Review</span>
                          </button>
                        )}
                      </div>

                      {isWriting &&
                        renderDraftEditor(
                          () => void submitNewReview(item.orderItemId),
                          "Submit Review"
                        )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : reviews.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface px-6 py-16 text-center shadow-card">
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
                    className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle"
                  >
                    {review.productImage ? (
                      <Image
                        src={review.productImage}
                        alt={review.productTitle}
                        fill
                        unoptimized
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <Package className="h-5 w-5 text-on-surface-muted" />
                    )}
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
                          {review.sellerName} &middot;{" "}
                          {formatDate(review.createdAt)}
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
                            onClick={() => void removeReview(review.id)}
                            aria-label="Delete review"
                            className="inline-flex h-8 cursor-pointer items-center justify-center border border-border px-2 text-on-surface-muted hover:border-error/40 hover:text-error"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      renderDraftEditor(
                        () => void saveEdit(review.id),
                        "Save Changes"
                      )
                    ) : (
                      <>
                        <div
                          className="mt-2 flex items-center gap-0.5"
                          aria-label={`${review.rating} out of 5 stars`}
                        >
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
                        {review.images && review.images.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {review.images.map((img, idx) => (
                              <a
                                key={`${img.url}-${idx}`}
                                href={img.url}
                                target="_blank"
                                rel="noreferrer"
                                className="relative h-16 w-16 overflow-hidden border border-border bg-surface-subtle"
                              >
                                <Image
                                  src={img.url}
                                  alt={`Review photo ${idx + 1}`}
                                  fill
                                  unoptimized
                                  sizes="64px"
                                  className="object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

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
