"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Check,
  Crown,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

type HeroAdStatus = "PENDING" | "LIVE" | "PAUSED" | "REJECTED";

interface ActiveSubscription {
  id: string;
  planName: string;
  dailyAds: number;
  durationDays: number;
  postedToday: number;
  daysRemaining: number;
}

interface HeroAdItem {
  id: string;
  imageUrl: string;
  publicId?: string | null;
  targetUrl: string;
  status: HeroAdStatus;
  rejectionReason: string | null;
  preferredStartDate: string | null;
  startsAt: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  views: number;
  clicks: number;
  planName: string;
  subscriptionStatus: string;
  refundTrxId: string | null;
  refundedAmount: number | null;
  refundedAt: string | null;
  createdAt: string;
}

function getTodayInputValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const STATUS_BADGE: Record<HeroAdStatus, { label: string; className: string }> =
  {
    PENDING: {
      label: "Pending Review",
      className: "bg-primary-container text-primary",
    },
    LIVE: {
      label: "Live",
      className: "bg-success-container text-success-text",
    },
    PAUSED: {
      label: "Paused",
      className: "bg-accent-container text-on-accent-container",
    },
    REJECTED: {
      label: "Rejected",
      className: "bg-error-container text-error-text",
    },
  };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function HeroAdsClient() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSub, setActiveSub] = useState<ActiveSubscription | null>(null);
  const [isOfficial, setIsOfficial] = useState(false);
  const [ads, setAds] = useState<HeroAdItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [targetUrl, setTargetUrl] = useState("");
  const [preferredStartDate, setPreferredStartDate] = useState<string>(() =>
    getTodayInputValue()
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [publicId, setPublicId] = useState<string | null>(null);
  const [editingAd, setEditingAd] = useState<HeroAdItem | null>(null);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          isOfficial?: boolean;
          activeSubscription: ActiveSubscription | null;
          ads: HeroAdItem[];
        }>("/seller/hero-ads", { method: "GET" });
        if (!active) return;
        setIsOfficial(Boolean(res.isOfficial));
        setActiveSub(res.activeSubscription);
        setAds(res.ads ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError ? err.message : "Could not load hero ads."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const quotaFull =
    !activeSub || activeSub.postedToday >= activeSub.dailyAds;
  const activeCount = ads.filter((ad) => ad.status === "LIVE").length;

  const handleImageSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await apiRequest<{ url: string; publicId: string }>(
        "/upload/image?folder=hero-ads",
        {
          method: "POST",
          body: formData,
        }
      );
      setImageUrl(uploaded.url);
      setPublicId(uploaded.publicId);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not upload banner."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const startEditRejected = (ad: HeroAdItem) => {
    setEditingAd(ad);
    setImageUrl(ad.imageUrl);
    setPublicId(ad.publicId ?? null);
    setTargetUrl(ad.targetUrl);
    setPreferredStartDate(
      ad.preferredStartDate
        ? ad.preferredStartDate.slice(0, 10)
        : getTodayInputValue()
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingAd(null);
    setImageUrl(null);
    setPublicId(null);
    setTargetUrl("");
    setPreferredStartDate(getTodayInputValue());
  };

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAd) {
      if (!activeSub) {
        notify("error", "Please purchase a subscription first.");
        return;
      }
      if (activeSub.postedToday >= activeSub.dailyAds) {
        notify("error", "Daily quota reached. Upgrade your plan to post more.");
        return;
      }
    }
    if (!imageUrl) {
      notify("error", "Please upload a banner image.");
      return;
    }
    if (!targetUrl.trim()) {
      notify("error", "Please enter a target link URL.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingAd) {
        const res = await apiRequest<{ ad: HeroAdItem }>(
          `/seller/hero-ads/${editingAd.id}/resubmit`,
          {
            method: "PATCH",
            body: JSON.stringify({
              imageUrl,
              publicId: publicId ?? undefined,
              targetUrl: targetUrl.trim(),
              preferredStartDate: preferredStartDate || undefined,
            }),
          }
        );
        setAds((prev) =>
          prev.map((item) => (item.id === editingAd.id ? res.ad : item))
        );
        cancelEdit();
        notify("success", "Banner updated and resubmitted for admin review.");
      } else {
        const res = await apiRequest<{ ad: HeroAdItem }>("/seller/hero-ads", {
          method: "POST",
          body: JSON.stringify({
            imageUrl,
            publicId: publicId ?? undefined,
            targetUrl: targetUrl.trim(),
            preferredStartDate: preferredStartDate || undefined,
          }),
        });
        setAds((prev) => [res.ad, ...prev]);
        setActiveSub((prev) =>
          prev ? { ...prev, postedToday: prev.postedToday + 1 } : prev
        );
        setTargetUrl("");
        setPreferredStartDate(getTodayInputValue());
        setImageUrl(null);
        setPublicId(null);
        notify(
          "success",
          isOfficial
            ? "Hero banner is now live on the homepage!"
            : "Banner submitted for admin review."
        );
      }
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not submit banner."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const togglePause = async (ad: HeroAdItem) => {
    setBusyId(ad.id);
    try {
      const res = await apiRequest<{ status: HeroAdStatus }>(
        `/seller/hero-ads/${ad.id}/toggle`,
        { method: "PATCH" }
      );
      setAds((prev) =>
        prev.map((item) =>
          item.id === ad.id ? { ...item, status: res.status } : item
        )
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const deleteAd = async (id: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/seller/hero-ads/${id}`, { method: "DELETE" });
      setAds((prev) => prev.filter((ad) => ad.id !== id));
      notify("success", "Hero banner removed.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete banner."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Hero Ads
      </h1>

      {/* Plan Strip */}
      <section
        aria-label="Active subscription plan"
        className="flex flex-wrap items-center justify-between gap-4 border border-border bg-surface p-4 shadow-card sm:px-5"
      >
        {isLoading ? (
          <span className="inline-flex items-center gap-2 text-[13px] text-on-surface-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking subscription...
          </span>
        ) : isOfficial ? (
          <div className="flex items-center gap-2.5 text-[13px] font-medium text-primary">
            <Crown className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>
              <strong>Icchey Official Store</strong> — Free unlimited Hero Ads
              (go live immediately, no bKash payment needed).
            </span>
          </div>
        ) : activeSub ? (
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="bg-success-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-success-text">
                Active Plan
              </span>
              <span className="text-[14px] font-semibold text-primary tabular-nums">
                {activeSub.planName} ({activeSub.dailyAds} Ads / Day)
              </span>
            </div>
            <p className="text-[13px] text-on-surface-muted tabular-nums">
              Today: {activeSub.postedToday} of {activeSub.dailyAds} posted
              &middot; Expires in {activeSub.daysRemaining} days
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <Crown className="h-4 w-4 text-accent" />
            <p className="text-[13px] font-medium text-primary">
              No active subscription. Purchase a plan with bKash first to upload
              Hero Banners.
            </p>
          </div>
        )}

        <Link
          href="/subscription"
          className="inline-flex h-9 items-center border border-border-strong bg-surface px-4 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-surface-subtle"
        >
          {activeSub ? "Manage Plan" : "Buy Subscription"}
        </Link>
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:items-start">
        <form
          onSubmit={(e) => void handlePublish(e)}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-[15px] font-semibold text-primary">
              {editingAd ? "Fix & Resubmit Banner" : "Submit Hero Banner"}
            </h2>
            {editingAd && (
              <button
                type="button"
                onClick={cancelEdit}
                className="cursor-pointer text-[12px] font-semibold text-on-surface-muted hover:text-primary"
              >
                Cancel
              </button>
            )}
          </div>

          {editingAd?.rejectionReason && (
            <div className="border border-error/25 bg-error-container px-3.5 py-2.5 text-[12px] leading-5 text-error-text">
              <strong className="font-semibold">Admin note:</strong>{" "}
              {editingAd.rejectionReason}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-primary">
              Banner Image (1280&times;480)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleImageSelect(e)}
              className="sr-only"
            />
            <div className="flex flex-col gap-2.5 border border-dashed border-border-strong bg-surface-subtle/50 p-3">
              {imageUrl ? (
                <div className="relative aspect-[16/6] w-full overflow-hidden border border-border bg-surface">
                  <Image
                    src={imageUrl}
                    alt="Hero banner preview"
                    fill
                    unoptimized
                    sizes="400px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-1.5 bg-surface text-on-surface-muted">
                  {isUploading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-[12px]">Uploading image...</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus
                        className="h-5 w-5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="text-[12px]">
                        1280 &times; 480 recommended
                      </span>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isUploading || (!activeSub && !editingAd)}
                onClick={() => fileInputRef.current?.click()}
                className="mx-auto inline-flex h-8 cursor-pointer items-center border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-50"
              >
                {isUploading
                  ? "Uploading..."
                  : imageUrl
                    ? "Change Banner"
                    : "Upload Banner"}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="hero-ad-link"
              className="text-[13px] font-medium text-primary"
            >
              Link URL
            </label>
            <div className="flex h-11 items-center border border-border-strong bg-surface px-3.5 focus-within:border-primary">
              <Link2
                className="h-4 w-4 shrink-0 text-on-surface-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="hero-ad-link"
                type="text"
                disabled={!activeSub && !editingAd}
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/products/your-product-slug"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="hero-ad-start-date"
              className="text-[13px] font-medium text-primary"
            >
              Preferred Start Date
            </label>
            <div className="flex h-11 items-center border border-border-strong bg-surface px-3.5 focus-within:border-primary">
              <Calendar
                className="h-4 w-4 shrink-0 text-on-surface-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="hero-ad-start-date"
                type="date"
                min={getTodayInputValue()}
                disabled={!activeSub && !editingAd}
                value={preferredStartDate}
                onChange={(e) => setPreferredStartDate(e.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[13px] text-on-surface tabular-nums focus:outline-none disabled:opacity-50"
              />
            </div>
            <p className="text-[11px] text-on-surface-muted">
              Your{" "}
              {activeSub
                ? `${activeSub.durationDays}-day `
                : "subscription "}
              countdown starts when admin approves (or on your chosen date if
              later).
            </p>
          </div>

          <button
            type="submit"
            disabled={(!editingAd && quotaFull) || isSubmitting || isUploading}
            className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {editingAd
                ? "Resubmit for Review"
                : !activeSub
                  ? "Subscription Required"
                  : quotaFull
                    ? "Daily Quota Reached"
                    : "Submit for Review"}
            </span>
          </button>
        </form>

        {/* Submitted Ads List */}
        <section className="overflow-hidden border border-border bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-primary">
              Your Hero Ads
            </h2>
            <span className="text-[12px] font-semibold text-on-surface-muted tabular-nums">
              {activeCount} Live
            </span>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-on-surface-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your ads...</span>
            </div>
          ) : ads.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <ImagePlus
                className="h-6 w-6 text-on-surface-muted"
                strokeWidth={1.75}
              />
              <p className="text-[14px] text-on-surface-muted">
                No hero banners submitted yet.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {ads.map((ad) => {
                const isScheduled =
                  ad.status === "LIVE" &&
                  ad.startsAt !== null &&
                  new Date(ad.startsAt).getTime() > new Date().getTime();
                const badge = isScheduled
                  ? {
                      label: `Scheduled (${formatDate(ad.startsAt as string)})`,
                      className: "bg-accent-container text-on-accent-container",
                    }
                  : STATUS_BADGE[ad.status];
                return (
                  <li
                    key={ad.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="relative flex aspect-[16/6] w-32 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle sm:w-40">
                        <Image
                          src={ad.imageUrl}
                          alt={ad.targetUrl}
                          fill
                          unoptimized
                          sizes="160px"
                          className="object-cover"
                        />
                      </div>

                      <div className="flex min-w-0 flex-col gap-1">
                        <span
                          className={`w-fit px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <p className="inline-flex items-center gap-1.5 truncate text-[13px] font-semibold text-primary">
                          <ExternalLink
                            className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
                            aria-hidden="true"
                          />
                          <span className="truncate">{ad.targetUrl}</span>
                        </p>
                        <p className="truncate text-[12px] text-on-surface-muted tabular-nums">
                          {ad.clicks.toLocaleString("en-IN")} clicks &middot;{" "}
                          {ad.planName} &middot; {formatDate(ad.createdAt)}
                        </p>
                        {ad.startsAt && ad.expiresAt ? (
                          <p className="inline-flex items-center gap-1 text-[12px] font-medium text-primary tabular-nums">
                            <Calendar className="h-3 w-3 shrink-0 text-on-surface-muted" />
                            <span>
                              Runs: {formatDate(ad.startsAt)} &ndash;{" "}
                              {formatDate(ad.expiresAt)}
                            </span>
                          </p>
                        ) : ad.preferredStartDate ? (
                          <p className="inline-flex items-center gap-1 text-[12px] text-on-surface-muted tabular-nums">
                            <Calendar className="h-3 w-3 shrink-0" />
                            <span>
                              Requested start:{" "}
                              {formatDate(ad.preferredStartDate)}
                            </span>
                          </p>
                        ) : null}
                        {ad.status === "REJECTED" && ad.rejectionReason && (
                          <p className="text-[12px] text-error-text">
                            Reason: {ad.rejectionReason}
                          </p>
                        )}
                        {ad.refundTrxId && (
                          <p className="inline-flex items-center gap-1 text-[12px] font-medium text-on-accent-container tabular-nums">
                            <RotateCcw className="h-3 w-3 shrink-0" />
                            <span>
                              Auto-refunded{" "}
                              {ad.refundedAmount
                                ? formatTaka(ad.refundedAmount)
                                : ""}{" "}
                              · TrxID: {ad.refundTrxId}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {ad.status === "REJECTED" &&
                        ad.subscriptionStatus !== "REFUNDED" && (
                          <button
                            type="button"
                            onClick={() => startEditRejected(ad)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Fix &amp; Resubmit</span>
                          </button>
                        )}

                      {(ad.status === "LIVE" || ad.status === "PAUSED") && (
                        <button
                          type="button"
                          disabled={busyId === ad.id}
                          onClick={() => void togglePause(ad)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-50"
                        >
                          {ad.status === "LIVE" ? (
                            <>
                              <Pause className="h-3.5 w-3.5" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => void deleteAd(ad.id)}
                        aria-label={`Delete banner ${ad.targetUrl}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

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
