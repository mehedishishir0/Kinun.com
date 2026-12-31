"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  Calendar,
  Check,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

type HeroAdApprovalStatus = "PENDING" | "LIVE" | "PAUSED" | "REJECTED";

interface AdminHeroAd {
  id: string;
  sellerName: string;
  initials: string;
  storeLogoUrl: string | null;
  imageUrl: string;
  targetUrl: string;
  status: HeroAdApprovalStatus;
  rejectionReason: string | null;
  preferredStartDate: string | null;
  startsAt: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  views: number;
  clicks: number;
  submittedAt: string;
  planName: string;
  durationDays: number;
  subscriptionId: string;
  subscriptionStatus: string;
  totalPaid: number;
  bkashPaymentId: string | null;
  bkashTrxId: string | null;
  payerMsisdn: string | null;
  refundTrxId: string | null;
  refundedAmount: number | null;
  refundReason: string | null;
  refundedAt: string | null;
}

const STATUS_TABS: ("ALL" | HeroAdApprovalStatus)[] = [
  "ALL",
  "PENDING",
  "LIVE",
  "PAUSED",
  "REJECTED",
];

const STATUS_LABELS: Record<"ALL" | HeroAdApprovalStatus, string> = {
  ALL: "All",
  PENDING: "Pending",
  LIVE: "Live",
  PAUSED: "Paused",
  REJECTED: "Rejected",
};

const STATUS_BADGE: Record<HeroAdApprovalStatus, string> = {
  PENDING: "bg-primary-container text-primary",
  LIVE: "bg-success-container text-success-text",
  PAUSED: "bg-accent-container text-on-accent-container",
  REJECTED: "bg-error-container text-error-text",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isFutureIso(iso: string | null): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() > Date.now();
}

export function AdminHeroAdsClient() {
  const [ads, setAds] = useState<AdminHeroAd[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ALL" | HeroAdApprovalStatus>(
    "ALL"
  );
  const [query, setQuery] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminHeroAd | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3600);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ ads: AdminHeroAd[] }>(
          "/admin/hero-ads",
          { method: "GET" }
        );
        if (!active) return;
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

  const summary = useMemo(() => {
    const pending = ads.filter((a) => a.status === "PENDING").length;
    const live = ads.filter((a) => a.status === "LIVE").length;
    const paused = ads.filter((a) => a.status === "PAUSED").length;
    const rejected = ads.filter((a) => a.status === "REJECTED").length;
    return { pending, live, paused, rejected };
  }, [ads]);

  const filteredAds = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ads.filter((ad) => {
      if (activeTab !== "ALL" && ad.status !== activeTab) return false;
      if (needle) {
        const hay =
          `${ad.sellerName} ${ad.planName} ${ad.targetUrl} ${ad.bkashTrxId ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [ads, activeTab, query]);

  const previewAd = useMemo(
    () => ads.find((ad) => ad.id === previewId) ?? null,
    [ads, previewId]
  );

  const handleApprove = async (ad: AdminHeroAd) => {
    setBusyId(ad.id);
    try {
      const res = await apiRequest<{
        startsAt: string | null;
        expiresAt: string | null;
        approvedAt: string | null;
      }>(`/admin/hero-ads/${ad.id}/approve`, { method: "POST" });
      setAds((prev) =>
        prev.map((item) =>
          item.id === ad.id
            ? {
                ...item,
                status: "LIVE",
                rejectionReason: null,
                startsAt: res.startsAt ?? item.startsAt,
                expiresAt: res.expiresAt ?? item.expiresAt,
                approvedAt: res.approvedAt ?? item.approvedAt,
              }
            : item
        )
      );
      const isFuture = isFutureIso(res.startsAt);
      notify(
        "success",
        isFuture && res.startsAt
          ? `${ad.sellerName} banner approved & scheduled for ${formatDate(res.startsAt)}.`
          : `${ad.sellerName} banner is now live.`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not approve banner."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePause = async (ad: AdminHeroAd) => {
    setBusyId(ad.id);
    try {
      await apiRequest(`/admin/hero-ads/${ad.id}/pause`, { method: "POST" });
      setAds((prev) =>
        prev.map((item) =>
          item.id === ad.id ? { ...item, status: "PAUSED" } : item
        )
      );
      notify("success", `${ad.sellerName} banner paused.`);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not pause banner."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      const reasonText =
        rejectReason.trim() ||
        "Please update your banner image or target link and resubmit.";
      await apiRequest(`/admin/hero-ads/${rejectTarget.id}/reject`, {
        method: "POST",
        body: JSON.stringify({
          reason: reasonText,
        }),
      });
      setAds((prev) =>
        prev.map((item) =>
          item.id === rejectTarget.id
            ? {
                ...item,
                status: "REJECTED",
                rejectionReason: reasonText,
                startsAt: null,
                approvedAt: null,
                expiresAt: null,
              }
            : item
        )
      );
      notify(
        "success",
        `${rejectTarget.sellerName} banner rejected. Seller can fix and resubmit.`
      );
      setRejectTarget(null);
      setRejectReason("");
      if (previewId === rejectTarget.id) setPreviewId(null);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not reject banner. Please try again."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/admin/hero-ads/${id}`, { method: "DELETE" });
      setAds((prev) => prev.filter((ad) => ad.id !== id));
      if (previewId === id) setPreviewId(null);
      notify("success", "Hero ad deleted.");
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
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Hero Ads Approvals
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {ads.length}
        </span>
      </div>

      {/* Unified KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-border border border-border bg-surface shadow-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Pending Review
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-primary">
            {summary.pending}
          </p>
        </div>

        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Live on Website
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-success-text">
            {summary.live}
          </p>
        </div>

        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Paused
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-on-accent-container">
            {summary.paused}
          </p>
        </div>

        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Rejected
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-error-text">
            {summary.rejected}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  isActive
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                }`}
              >
                {STATUS_LABELS[tab]}
              </button>
            );
          })}
        </div>

        <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary sm:w-[260px]">
          <Search
            className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search seller, TrxID..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Banner Cards Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading hero ads...</span>
        </div>
      ) : filteredAds.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface py-16 text-center shadow-card">
          <ImageIcon
            className="h-6 w-6 text-on-surface-muted"
            strokeWidth={1.75}
          />
          <p className="text-[14px] text-on-surface-muted">
            No hero ads found.
          </p>
        </section>
      ) : (
        <section
          aria-label="Hero ad submissions"
          className="grid grid-cols-1 gap-4 xl:grid-cols-2"
        >
          {filteredAds.map((ad) => (
            <article
              key={ad.id}
              className="flex flex-col overflow-hidden border border-border bg-surface shadow-card"
            >
              <button
                type="button"
                onClick={() => setPreviewId(ad.id)}
                className="group relative aspect-[16/6] w-full cursor-pointer overflow-hidden border-b border-border bg-surface-subtle text-left"
              >
                <Image
                  src={ad.imageUrl}
                  alt={`${ad.sellerName} hero banner`}
                  fill
                  unoptimized
                  sizes="(max-width: 1280px) 100vw, 50vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <span
                  className={`absolute left-3 top-3 px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] shadow-card ${
                    ad.status === "LIVE" &&
                    ad.startsAt &&
                    new Date(ad.startsAt).getTime() > new Date().getTime()
                      ? "bg-accent-container text-on-accent-container"
                      : STATUS_BADGE[ad.status]
                  }`}
                >
                  {ad.status === "LIVE" &&
                  ad.startsAt &&
                  new Date(ad.startsAt).getTime() > new Date().getTime()
                    ? `Scheduled (${formatDate(ad.startsAt)})`
                    : STATUS_LABELS[ad.status]}
                </span>
                <span className="absolute right-3 top-3 inline-flex h-8 items-center gap-1.5 border border-border bg-surface/95 px-2.5 text-[11px] font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview</span>
                </span>
              </button>

              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden bg-primary text-[11px] font-semibold text-on-primary">
                      {ad.storeLogoUrl ? (
                        <Image
                          src={ad.storeLogoUrl}
                          alt={ad.sellerName}
                          fill
                          unoptimized
                          sizes="36px"
                          className="object-cover"
                        />
                      ) : (
                        ad.initials
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-primary">
                        {ad.sellerName}
                      </p>
                      <p className="truncate text-[12px] text-on-surface-muted tabular-nums">
                        {ad.planName} &middot; {formatTaka(ad.totalPaid)} &middot;{" "}
                        {formatDate(ad.submittedAt)}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 text-[12px] font-medium text-on-surface-muted tabular-nums">
                    {ad.clicks.toLocaleString("en-IN")} clicks
                  </span>
                </div>

                <p className="inline-flex items-center gap-1.5 truncate border border-border bg-surface-subtle/60 px-3 py-2 text-[12px] font-medium text-primary">
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
                    aria-hidden="true"
                  />
                  <span className="truncate">{ad.targetUrl}</span>
                </p>

                {ad.startsAt && ad.expiresAt ? (
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary tabular-nums">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-on-surface-muted" />
                    <span>
                      Schedule: {formatDate(ad.startsAt)} &ndash;{" "}
                      {formatDate(ad.expiresAt)} ({ad.durationDays} days)
                    </span>
                  </p>
                ) : ad.preferredStartDate ? (
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary tabular-nums">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>
                      Preferred Start: {formatDate(ad.preferredStartDate)} (
                      {ad.durationDays} days from approval)
                    </span>
                  </p>
                ) : null}

                {ad.bkashTrxId && (
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    bKash TrxID:{" "}
                    <strong className="text-primary">{ad.bkashTrxId}</strong>
                    {ad.payerMsisdn ? ` (${ad.payerMsisdn})` : ""}
                  </p>
                )}

                {ad.refundTrxId && (
                  <div className="flex items-center gap-2 border border-accent/40 bg-accent-container px-3 py-2 text-[12px] font-medium text-on-accent-container tabular-nums">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Refunded {formatTaka(ad.refundedAmount ?? ad.totalPaid)} ·
                      TrxID: <strong>{ad.refundTrxId}</strong>
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle/50 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {ad.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => void handleApprove(ad)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-success px-3 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => {
                          setRejectTarget(ad);
                          setRejectReason("");
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-error/40 bg-surface px-3 text-[12px] font-semibold text-error-text hover:bg-error-container disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {ad.status === "LIVE" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => void handlePause(ad)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-50"
                      >
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pause</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => {
                          setRejectTarget(ad);
                          setRejectReason("");
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-error/40 bg-surface px-3 text-[12px] font-semibold text-error-text hover:bg-error-container disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {ad.status === "REJECTED" &&
                    ad.subscriptionStatus !== "REFUNDED" && (
                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => void handleApprove(ad)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-success px-3 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    )}

                  {ad.status === "PAUSED" && (
                    <button
                      type="button"
                      disabled={busyId === ad.id}
                      onClick={() => void handleApprove(ad)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-[12px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Push Live</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewId(ad.id)}
                    aria-label={`Preview ${ad.sellerName} banner`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary hover:bg-primary hover:text-on-primary"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === ad.id}
                    onClick={() => void handleDelete(ad.id)}
                    aria-label={`Delete ${ad.sellerName} banner`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Reject Single Banner Modal (Seller can fix & resubmit) */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reject hero banner"
        >
          <div className="flex w-full max-w-[500px] flex-col overflow-hidden border border-border border-t-2 border-t-error bg-surface shadow-card-hover">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-[16px] font-semibold text-primary">
                Reject Banner
              </h2>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 p-6 text-[13px]">
              <p className="border border-border bg-background p-3.5 leading-5 text-on-surface">
                Only this single banner from{" "}
                <strong>{rejectTarget.sellerName}</strong> will be rejected.
                Their subscription and other banners will remain active so they
                can fix the issue and resubmit.
              </p>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reject-reason-input"
                  className="text-[13px] font-medium text-primary"
                >
                  Note for Seller (what to fix)
                </label>
                <textarea
                  id="reject-reason-input"
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Banner image is blurry or link URL is broken. Please upload a clearer 1280×480 banner."
                  className="w-full border border-border-strong bg-surface px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => setRejectTarget(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => void handleConfirmReject()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-error px-4 text-[12px] font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
              >
                {busyId === rejectTarget.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                <span>Reject Banner</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewAd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${previewAd.sellerName} banner preview`}
        >
          <div className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold text-primary">
                  {previewAd.sellerName} — {previewAd.planName}
                </h2>
                <p className="text-[12px] text-on-surface-muted tabular-nums">
                  {formatTaka(previewAd.totalPaid)} &middot; Submitted{" "}
                  {formatDate(previewAd.submittedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewId(null)}
                aria-label="Close preview"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
              <div className="relative aspect-[16/6] w-full overflow-hidden border border-border bg-surface-subtle">
                <Image
                  src={previewAd.imageUrl}
                  alt={`${previewAd.sellerName} full banner preview`}
                  fill
                  unoptimized
                  sizes="780px"
                  className="object-cover"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 border border-border bg-background p-4 text-[13px] sm:grid-cols-3">
                <div className="min-w-0 sm:col-span-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Target Link
                  </p>
                  <p className="mt-1 truncate font-medium text-primary">
                    {previewAd.targetUrl}
                  </p>
                </div>
                <div className="tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Clicks
                  </p>
                  <p className="mt-1 font-medium text-primary">
                    {previewAd.clicks.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-subtle/50 px-6 py-4">
              {previewAd.status !== "LIVE" &&
                previewAd.status !== "REJECTED" && (
                  <button
                    type="button"
                    disabled={busyId === previewAd.id}
                    onClick={() => void handleApprove(previewAd)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-success px-4 text-[12px] font-semibold text-on-primary hover:opacity-90"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Approve</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => setPreviewId(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Close
              </button>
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
