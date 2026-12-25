"use client";

import { useMemo, useState } from "react";
import { Check, MessageSquare, Pencil, Star, X } from "lucide-react";

interface SellerReviewItem {
  id: string;
  productTitle: string;
  orderRef: string;
  customer: string;
  initials: string;
  rating: number;
  date: string;
  comment: string;
  reply?: string;
  replyDate?: string;
}

const INITIAL_REVIEWS: SellerReviewItem[] = [
  {
    id: "sr-1",
    productTitle: "Studio Wireless ANC Headphones",
    orderRef: "#KS-4091",
    customer: "Arif Rahman",
    initials: "AR",
    rating: 5,
    date: "Dec 22, 2026",
    comment: "Clean neutral sound and strong ANC. Delivery arrived the same evening.",
  },
  {
    id: "sr-2",
    productTitle: "Merino Wool-Blend Overshirt",
    orderRef: "#KS-4084",
    customer: "Sadia Karim",
    initials: "SK",
    rating: 4,
    date: "Dec 19, 2026",
    comment: "Fabric feels great and true to size. Packaging was neat.",
  },
  {
    id: "sr-3",
    productTitle: "Wireless Keychron Pro Keyboard",
    orderRef: "#KS-4072",
    customer: "Tanvir Hasan",
    initials: "TH",
    rating: 5,
    date: "Dec 14, 2026",
    comment: "Tactile brown switches feel crisp and wireless switching works smoothly.",
    reply: "Thank you for your feedback, Tanvir. Enjoy your keyboard!",
    replyDate: "Dec 15, 2026",
  },
  {
    id: "sr-4",
    productTitle: "Opal Sphere LED Desk Lamp",
    orderRef: "#KS-4061",
    customer: "Nusrat Jahan",
    initials: "NJ",
    rating: 3,
    date: "Dec 10, 2026",
    comment: "Warm light is nice, though the outer box arrived slightly dented.",
  },
];

type ReplyFilter = "All" | "Needs Reply" | "Replied";

export function ReviewsClient() {
  const [reviews, setReviews] = useState<SellerReviewItem[]>(INITIAL_REVIEWS);
  const [filter, setFilter] = useState<ReplyFilter>("All");
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [draftReply, setDraftReply] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const filteredReviews = useMemo(() => {
    if (filter === "Needs Reply") return reviews.filter((r) => !r.reply);
    if (filter === "Replied") return reviews.filter((r) => Boolean(r.reply));
    return reviews;
  }, [reviews, filter]);

  const pendingCount = reviews.filter((r) => !r.reply).length;

  const openReply = (review: SellerReviewItem) => {
    setReplyingId(review.id);
    setDraftReply(review.reply ?? "");
  };

  const submitReply = (id: string) => {
    const text = draftReply.trim();
    if (!text) return;

    const today = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    setReviews((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, reply: text, replyDate: today } : item
      )
    );
    setReplyingId(null);
    setDraftReply("");
    showToast("Reply saved.");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Reviews
          </h1>
          {pendingCount > 0 && (
            <span className="bg-accent-container px-2.5 py-0.5 text-[12px] font-semibold text-on-accent-container tabular-nums">
              {pendingCount} pending
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(["All", "Needs Reply", "Replied"] as ReplyFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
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

      {/* Reviews List */}
      {filteredReviews.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface py-16 text-center shadow-card">
          <Star className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
          <p className="text-[14px] text-on-surface-muted">No reviews found.</p>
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
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                      {review.initials}
                    </span>
                    <div>
                      <p className="text-[14px] font-semibold text-primary">
                        {review.customer}
                      </p>
                      <p className="text-[12px] text-on-surface-muted tabular-nums">
                        {review.productTitle} &middot; {review.orderRef} &middot;{" "}
                        {review.date}
                      </p>
                    </div>
                  </div>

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
                </div>

                <p className="text-[14px] leading-6 text-on-surface">
                  {review.comment}
                </p>

                {/* Existing Reply */}
                {review.reply && !isReplying && (
                  <div className="flex items-start justify-between gap-3 border-l-2 border-primary bg-surface-subtle/60 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-primary tabular-nums">
                        Your Reply &middot; {review.replyDate}
                      </p>
                      <p className="mt-1 text-[13px] leading-5 text-on-surface">
                        {review.reply}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openReply(review)}
                      aria-label="Edit reply"
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 border border-border bg-surface px-2.5 text-[12px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  </div>
                )}

                {/* Reply Composer */}
                {isReplying && (
                  <div className="flex flex-col gap-2.5 border-t border-border pt-3">
                    <textarea
                      rows={3}
                      value={draftReply}
                      onChange={(e) => setDraftReply(e.target.value)}
                      placeholder="Write your feedback to the customer..."
                      className="w-full border border-border-strong bg-surface px-3 py-2.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => submitReply(review.id)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(null);
                          setDraftReply("");
                        }}
                        className="inline-flex h-9 cursor-pointer items-center gap-1 border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Reply Trigger Button */}
                {!review.reply && !isReplying && (
                  <div>
                    <button
                      type="button"
                      onClick={() => openReply(review)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reply</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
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
