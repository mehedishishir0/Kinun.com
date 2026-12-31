"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  Check,
  Loader2,
  Lock,
  MessageSquare,
  Package,
  Star,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

interface SellerReviewItem {
  id: string;
  productTitle: string;
  productSlug: string;
  productImage: string;
  orderRef: string;
  customer: string;
  customerAvatarUrl: string | null;
  initials: string;
  rating: number;
  comment: string;
  images: string[];
  helpfulCount: number;
  reply: string | null;
  createdAt: string;
}

type ReplyFilter = "All" | "Needs Reply" | "Replied";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ReviewsClient() {
  const [reviews, setReviews] = useState<SellerReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<ReplyFilter>("All");
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [draftReply, setDraftReply] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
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
        const res = await apiRequest<{ reviews: SellerReviewItem[] }>(
          "/seller/reviews",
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

  const filteredReviews = useMemo(() => {
    if (filter === "Needs Reply") return reviews.filter((r) => !r.reply);
    if (filter === "Replied") return reviews.filter((r) => Boolean(r.reply));
    return reviews;
  }, [reviews, filter]);

  const pendingCount = reviews.filter((r) => !r.reply).length;

  const submitReply = async (id: string) => {
    const text = draftReply.trim();
    if (!text) return;
    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ id: string; reply: string }>(
        `/seller/reviews/${id}/reply`,
        {
          method: "POST",
          body: JSON.stringify({ reply: text }),
        }
      );
      setReviews((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, reply: res.reply } : item
        )
      );
      setReplyingId(null);
      setDraftReply("");
      notify("success", "Reply posted successfully.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not post reply."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Reviews
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
            {reviews.length}
          </span>
          {pendingCount > 0 && (
            <span className="bg-accent-container px-2.5 py-0.5 text-[12px] font-semibold text-on-accent-container tabular-nums">
              {pendingCount} Needs Reply
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(["All", "Needs Reply", "Replied"] as ReplyFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`h-9 cursor-pointer border px-3 text-[12px] font-semibold transition-colors ${
                filter === tab
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading store reviews...</span>
        </div>
      ) : filteredReviews.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface py-16 text-center shadow-card">
          <Star className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
          <p className="text-[14px] text-on-surface-muted">
            No customer reviews found.
          </p>
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredReviews.map((review) => {
            const isReplying = replyingId === review.id;
            return (
              <article
                key={review.id}
                className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card"
              >
                {/* Top Row: Customer + Product */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden bg-primary text-[12px] font-semibold text-on-primary">
                      {review.customerAvatarUrl ? (
                        <Image
                          src={review.customerAvatarUrl}
                          alt={review.customer}
                          fill
                          unoptimized
                          sizes="40px"
                          className="object-cover"
                        />
                      ) : (
                        review.initials
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-primary">
                        {review.customer}
                      </p>
                      <p className="text-[12px] text-on-surface-muted tabular-nums">
                        {review.orderRef} &middot; {formatDate(review.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1" aria-label={`${review.rating} stars`}>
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
                </div>

                {/* Product Strip */}
                <div className="flex items-center gap-3 border border-border bg-background p-2.5">
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                    {review.productImage ? (
                      <Image
                        src={review.productImage}
                        alt={review.productTitle}
                        fill
                        unoptimized
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : (
                      <Package className="h-4 w-4 text-on-surface-muted" />
                    )}
                  </div>
                  <p className="truncate text-[13px] font-medium text-primary">
                    {review.productTitle}
                  </p>
                </div>

                {/* Comment & Photos */}
                <p className="text-[14px] leading-6 text-on-surface">
                  {review.comment}
                </p>

                {review.images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {review.images.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setLightboxUrl(url)}
                        className="relative h-16 w-16 cursor-pointer overflow-hidden border border-border bg-surface-subtle hover:opacity-90"
                      >
                        <Image
                          src={url}
                          alt={`Review photo ${idx + 1}`}
                          fill
                          unoptimized
                          sizes="64px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* One-time Reply Section */}
                {review.reply ? (
                  <div className="border-l-2 border-primary bg-surface-subtle/60 px-4 py-3 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-primary">
                        Your Reply
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-muted">
                        <Lock className="h-3 w-3" />
                        <span>Final</span>
                      </span>
                    </div>
                    <p className="mt-1 leading-5 text-on-surface">
                      {review.reply}
                    </p>
                  </div>
                ) : isReplying ? (
                  <div className="flex flex-col gap-2.5 border-t border-border pt-3">
                    <p className="text-[12px] text-on-surface-muted">
                      You can reply <strong>once</strong> to this review — it
                      cannot be edited afterwards.
                    </p>
                    <textarea
                      rows={3}
                      value={draftReply}
                      onChange={(e) => setDraftReply(e.target.value)}
                      placeholder="Write a polite, helpful reply to your customer..."
                      className="w-full border border-border-strong bg-surface px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSubmitting || !draftReply.trim()}
                        onClick={() => void submitReply(review.id)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        <span>Post Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(null);
                          setDraftReply("");
                        }}
                        className="h-9 cursor-pointer border border-border px-4 text-[12px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingId(review.id);
                        setDraftReply("");
                      }}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary hover:bg-primary hover:text-on-primary"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Reply Once</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/75 p-4"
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
                alt="Review photo preview"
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
