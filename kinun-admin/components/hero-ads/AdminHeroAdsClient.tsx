"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  Check,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Pause,
  Play,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { INITIAL_ADMIN_HERO_ADS } from "@/data/hero-ads";
import type { AdminHeroAd, HeroAdApprovalStatus } from "@/types/admin";

const STATUS_TABS: ("All" | HeroAdApprovalStatus)[] = [
  "All",
  "Pending",
  "Live",
  "Paused",
  "Rejected",
];

const STATUS_BADGE: Record<HeroAdApprovalStatus, string> = {
  Pending: "bg-primary-container text-primary",
  Live: "bg-success-container text-success-text",
  Paused: "bg-accent-container text-on-accent-container",
  Rejected: "bg-error-container text-error-text",
};

export function AdminHeroAdsClient() {
  const [ads, setAds] = useState<AdminHeroAd[]>(INITIAL_ADMIN_HERO_ADS);
  const [activeTab, setActiveTab] = useState<"All" | HeroAdApprovalStatus>("All");
  const [query, setQuery] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const summary = useMemo(() => {
    const pending = ads.filter((a) => a.status === "Pending").length;
    const live = ads.filter((a) => a.status === "Live").length;
    const paused = ads.filter((a) => a.status === "Paused").length;
    const rejected = ads.filter((a) => a.status === "Rejected").length;
    return { pending, live, paused, rejected };
  }, [ads]);

  const filteredAds = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ads.filter((ad) => {
      if (activeTab !== "All" && ad.status !== activeTab) return false;
      if (needle) {
        const hay =
          `${ad.sellerName} ${ad.planName} ${ad.targetUrl}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [ads, activeTab, query]);

  const previewAd = useMemo(
    () => ads.find((ad) => ad.id === previewId) ?? null,
    [ads, previewId]
  );

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const updateStatus = (
    id: string,
    nextStatus: HeroAdApprovalStatus,
    message: string
  ) => {
    setAds((prev) =>
      prev.map((ad) => (ad.id === id ? { ...ad, status: nextStatus } : ad))
    );
    notify(message);
  };

  const deleteAd = (id: string) => {
    setAds((prev) => prev.filter((ad) => ad.id !== id));
    if (previewId === id) setPreviewId(null);
    notify("Hero ad deleted.");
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
                {tab}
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
            placeholder="Search seller, link..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Banner Cards Grid */}
      {filteredAds.length === 0 ? (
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
              {/* Banner Preview */}
              <button
                type="button"
                onClick={() => setPreviewId(ad.id)}
                className="group relative aspect-[16/6] w-full cursor-pointer overflow-hidden border-b border-border bg-surface-subtle text-left"
              >
                <Image
                  src={ad.imageUrl}
                  alt={`${ad.sellerName} hero banner`}
                  fill
                  sizes="(max-width: 1280px) 100vw, 50vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <span
                  className={`absolute left-3 top-3 px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] shadow-card ${STATUS_BADGE[ad.status]}`}
                >
                  {ad.status}
                </span>
                <span className="absolute right-3 top-3 inline-flex h-8 items-center gap-1.5 border border-border bg-surface/95 px-2.5 text-[11px] font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview</span>
                </span>
              </button>

              {/* Card Details */}
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                      {ad.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-primary">
                        {ad.sellerName}
                      </p>
                      <p className="truncate text-[12px] text-on-surface-muted tabular-nums">
                        {ad.planName} &middot; {ad.submittedAt}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 text-[12px] font-medium text-on-surface-muted tabular-nums">
                    {ad.views.toLocaleString("en-IN")} views &middot;{" "}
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
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle/50 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {ad.status === "Pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          updateStatus(
                            ad.id,
                            "Live",
                            `${ad.sellerName} banner is now live.`
                          )
                        }
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-success px-3 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStatus(
                            ad.id,
                            "Rejected",
                            `${ad.sellerName} banner rejected.`
                          )
                        }
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-error/40 bg-surface px-3 text-[12px] font-semibold text-error-text hover:bg-error-container"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {ad.status === "Live" && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus(
                          ad.id,
                          "Paused",
                          `${ad.sellerName} banner paused.`
                        )
                      }
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </button>
                  )}

                  {ad.status === "Paused" && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus(
                          ad.id,
                          "Live",
                          `${ad.sellerName} banner pushed live.`
                        )
                      }
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Push Live</span>
                    </button>
                  )}

                  {ad.status === "Rejected" && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus(
                          ad.id,
                          "Live",
                          `${ad.sellerName} banner approved and live.`
                        )
                      }
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-success px-3 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve</span>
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
                    onClick={() => deleteAd(ad.id)}
                    aria-label={`Delete ${ad.sellerName} banner`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Banner Preview Modal */}
      {previewAd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${previewAd.sellerName} banner preview`}
        >
          <div className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                  {previewAd.initials}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[16px] font-semibold text-primary">
                      {previewAd.sellerName}
                    </h2>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE[previewAd.status]}`}
                    >
                      {previewAd.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    {previewAd.planName} &middot; Submitted{" "}
                    {previewAd.submittedAt}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewId(null)}
                aria-label="Close preview"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
              <div className="relative aspect-[16/6] w-full overflow-hidden border border-border bg-surface-subtle">
                <Image
                  src={previewAd.imageUrl}
                  alt={`${previewAd.sellerName} full banner preview`}
                  fill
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
                    Performance
                  </p>
                  <p className="mt-1 font-medium text-primary">
                    {previewAd.views.toLocaleString("en-IN")} views &middot;{" "}
                    {previewAd.clicks.toLocaleString("en-IN")} clicks
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                {previewAd.status !== "Live" && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatus(
                        previewAd.id,
                        "Live",
                        `${previewAd.sellerName} banner is now live.`
                      )
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-success px-4 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {previewAd.status === "Paused" ? "Push Live" : "Approve"}
                    </span>
                  </button>
                )}

                {previewAd.status === "Live" && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatus(
                        previewAd.id,
                        "Paused",
                        `${previewAd.sellerName} banner paused.`
                      )
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-4 text-[12px] font-semibold text-primary hover:border-primary"
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                )}

                {previewAd.status !== "Rejected" && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatus(
                        previewAd.id,
                        "Rejected",
                        `${previewAd.sellerName} banner rejected.`
                      )
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-error/40 bg-surface px-4 text-[12px] font-semibold text-error-text hover:bg-error-container"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                )}
              </div>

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
