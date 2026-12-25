"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  ImagePlus,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";

type HeroAdStatus = "Live" | "Paused" | "Completed";

interface HeroAdItem {
  id: string;
  targetUrl: string;
  image: string | null;
  status: HeroAdStatus;
  views: number;
  clicks: number;
  dateLabel: string;
}

const DAILY_QUOTA = 3;
const PLAN_NAME = "Growth Premium";
const DAYS_LEFT = 4;

const INITIAL_ADS: HeroAdItem[] = [
  {
    id: "ad-1",
    targetUrl: "/products/studio-anc-headphones",
    image: null,
    status: "Live",
    views: 3420,
    clicks: 184,
    dateLabel: "Today",
  },
  {
    id: "ad-2",
    targetUrl: "/products/merino-wool-overshirt",
    image: null,
    status: "Completed",
    views: 5110,
    clicks: 290,
    dateLabel: "Dec 18",
  },
];

const STATUS_BADGE_CLASSES: Record<HeroAdStatus, string> = {
  Live: "bg-success-container text-success-text",
  Paused: "bg-accent-container text-on-accent-container",
  Completed: "bg-surface-subtle text-on-surface-muted border border-border",
};

export function HeroAdsClient() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [ads, setAds] = useState<HeroAdItem[]>(INITIAL_ADS);
  const [targetUrl, setTargetUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 2800);
  };

  const activeCount = useMemo(
    () => ads.filter((ad) => ad.status === "Live").length,
    [ads]
  );

  const postedToday = useMemo(
    () => ads.filter((ad) => ad.dateLabel === "Today").length,
    [ads]
  );

  const quotaFull = postedToday >= DAILY_QUOTA;

  const handleImageSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBannerUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (quotaFull) {
      notify("error", "Daily quota reached. Upgrade your plan to post more.");
      return;
    }
    if (!bannerUrl) {
      notify("error", "Please upload a banner image.");
      return;
    }
    if (!targetUrl.trim()) {
      notify("error", "Please enter a target link.");
      return;
    }

    const newAd: HeroAdItem = {
      id: `ad-${Date.now()}`,
      targetUrl: targetUrl.trim(),
      image: bannerUrl,
      status: "Live",
      views: 0,
      clicks: 0,
      dateLabel: "Today",
    };

    setAds((prev) => [newAd, ...prev]);
    setTargetUrl("");
    setBannerUrl(null);
    notify("success", "Hero banner published.");
  };

  const togglePause = (id: string) => {
    setAds((prev) =>
      prev.map((ad) => {
        if (ad.id !== id) return ad;
        return { ...ad, status: ad.status === "Live" ? "Paused" : "Live" };
      })
    );
  };

  const repostAd = (id: string) => {
    if (quotaFull) {
      notify("error", "Daily quota reached. Upgrade your plan to repost.");
      return;
    }
    setAds((prev) =>
      prev.map((ad) =>
        ad.id === id ? { ...ad, status: "Live", dateLabel: "Today" } : ad
      )
    );
    notify("success", "Hero banner reposted.");
  };

  const deleteAd = (id: string) => {
    setAds((prev) => prev.filter((ad) => ad.id !== id));
    notify("success", "Hero banner removed.");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Page Title */}
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Hero Ads
      </h1>

      {/* Compact Plan Strip */}
      <section
        aria-label="Active subscription plan"
        className="flex flex-wrap items-center justify-between gap-4 border border-border bg-surface p-4 shadow-card sm:px-5"
      >
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="bg-success-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-success-text">
              Active Plan
            </span>
            <span className="text-[14px] font-semibold text-primary tabular-nums">
              {PLAN_NAME} ({DAILY_QUOTA} Ads / Day)
            </span>
          </div>
          <p className="text-[13px] text-on-surface-muted tabular-nums">
            Today: {postedToday} of {DAILY_QUOTA} posted &middot; Expires in{" "}
            {DAYS_LEFT} days
          </p>
        </div>

        <Link
          href="/subscription"
          className="inline-flex h-9 items-center border border-border-strong bg-surface px-4 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-surface-subtle"
        >
          Manage Plan
        </Link>
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:items-start">
        {/* Left: Minimal Banner Upload Form */}
        <form
          onSubmit={handlePublish}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <h2 className="border-b border-border pb-3 text-[15px] font-semibold text-primary">
            New Hero Banner
          </h2>

          {/* Banner Image */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-primary">
              Banner Image (1280&times;480)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="sr-only"
            />
            <div className="flex flex-col gap-2.5 border border-dashed border-border-strong bg-surface-subtle/50 p-3">
              {bannerUrl ? (
                <div className="relative aspect-[16/6] w-full overflow-hidden border border-border bg-surface">
                  <Image
                    src={bannerUrl}
                    alt="Hero banner preview"
                    fill
                    unoptimized
                    sizes="400px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-1.5 bg-surface text-on-surface-muted">
                  <ImagePlus
                    className="h-5 w-5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="text-[12px]">1280 &times; 480 recommended</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mx-auto inline-flex h-8 cursor-pointer items-center border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary"
              >
                {bannerUrl ? "Change Banner" : "Upload Banner"}
              </button>
            </div>
          </div>

          {/* Target Link */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="hero-ad-link"
              className="text-[13px] font-medium text-primary"
            >
              Link URL
            </label>
            <div className="flex h-11 items-center border border-border-strong bg-surface px-3.5 transition-colors focus-within:border-primary">
              <Link2
                className="h-4 w-4 shrink-0 text-on-surface-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="hero-ad-link"
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/products/studio-anc-headphones"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={quotaFull}
            className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {quotaFull ? "Daily Quota Reached" : "Publish Banner"}
          </button>
        </form>

        {/* Right: Ads List */}
        <section className="overflow-hidden border border-border bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-primary">
              Your Hero Ads
            </h2>
            <span className="text-[12px] font-semibold text-on-surface-muted tabular-nums">
              {activeCount} Active
            </span>
          </div>

          {ads.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <ImagePlus
                className="h-6 w-6 text-on-surface-muted"
                strokeWidth={1.75}
              />
              <p className="text-[14px] text-on-surface-muted">
                No hero banners yet.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {ads.map((ad) => (
                <li
                  key={ad.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="relative flex aspect-[16/6] w-32 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle text-on-surface-muted sm:w-40">
                      {ad.image ? (
                        <Image
                          src={ad.image}
                          alt={ad.targetUrl}
                          fill
                          unoptimized
                          sizes="160px"
                          className="object-cover"
                        />
                      ) : (
                        <ImagePlus
                          className="h-5 w-5"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-col gap-1">
                      <span
                        className={`w-fit px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[ad.status]}`}
                      >
                        {ad.status}
                      </span>
                      <p className="inline-flex items-center gap-1.5 truncate text-[13px] font-semibold text-primary">
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
                          aria-hidden="true"
                        />
                        <span className="truncate">{ad.targetUrl}</span>
                      </p>
                      <p className="truncate text-[12px] text-on-surface-muted tabular-nums">
                        {ad.views.toLocaleString("en-IN")} views &middot;{" "}
                        {ad.clicks.toLocaleString("en-IN")} clicks &middot;{" "}
                        {ad.dateLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {ad.status === "Completed" ? (
                      <button
                        type="button"
                        onClick={() => repostAd(ad.id)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Repost</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => togglePause(ad.id)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
                      >
                        {ad.status === "Live" ? (
                          <>
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Resume</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteAd(ad.id)}
                      aria-label={`Delete banner ${ad.targetUrl}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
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
