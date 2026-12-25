"use client";

import { useMemo, useState } from "react";
import { Check, Crown, X } from "lucide-react";
import { formatTaka } from "@/lib/format";

interface SubscriptionPlan {
  id: string;
  name: string;
  tierLabel: string;
  tierTone: "neutral" | "primary" | "accent";
  dailyAds: number;
  dailyRate: number;
  features: string[];
}

const PLANS: SubscriptionPlan[] = [
  {
    id: "starter",
    name: "Starter Plan",
    tierLabel: "Basic",
    tierTone: "neutral",
    dailyAds: 1,
    dailyRate: 30,
    features: [
      "Post 1 Hero Ad per day",
      "Homepage Hero Banner slot",
      "Custom days (e.g. 5 days = ৳150)",
    ],
  },
  {
    id: "growth",
    name: "Growth Premium",
    tierLabel: "Popular",
    tierTone: "primary",
    dailyAds: 3,
    dailyRate: 50,
    features: [
      "Post up to 3 Hero Ads per day",
      "Priority Homepage rotation",
      "Custom days (e.g. 5 days = ৳250)",
    ],
  },
  {
    id: "pro",
    name: "Pro Premium",
    tierLabel: "Premium Max",
    tierTone: "accent",
    dailyAds: 5,
    dailyRate: 70,
    features: [
      "Post up to 5 Hero Ads per day",
      "Top Hero Slot + Flash Tag",
      "Custom days (e.g. 5 days = ৳350)",
    ],
  },
];

const DURATION_PRESETS = [3, 5, 7, 15, 30];

interface ActiveSubscription {
  planName: string;
  dailyAds: number;
  days: number;
  totalPaid: number;
  expiresAt: string;
}

export function SubscriptionClient() {
  const [selectedPlanId, setSelectedPlanId] = useState<string>("growth");
  const [days, setDays] = useState<number>(5);
  const [customDaysInput, setCustomDaysInput] = useState<string>("5");
  const [activeSub, setActiveSub] = useState<ActiveSubscription | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const selectedPlan = useMemo(
    () => PLANS.find((p) => p.id === selectedPlanId) ?? PLANS[1],
    [selectedPlanId]
  );

  const safeDays = Math.max(1, Math.min(365, days || 1));
  const totalPayable = selectedPlan.dailyRate * safeDays;
  const totalAdsQuota = selectedPlan.dailyAds * safeDays;

  const selectPreset = (preset: number) => {
    setDays(preset);
    setCustomDaysInput(String(preset));
  };

  const handleCustomDaysChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, "");
    setCustomDaysInput(cleaned);
    const parsed = Number.parseInt(cleaned, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setDays(Math.min(365, parsed));
    }
  };

  const handleActivate = () => {
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + safeDays);
    const expiresLabel = expiry.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    setActiveSub({
      planName: selectedPlan.name,
      dailyAds: selectedPlan.dailyAds,
      days: safeDays,
      totalPaid: totalPayable,
      expiresAt: expiresLabel,
    });

    setToast(`${selectedPlan.name} activated for ${safeDays} days.`);
    window.setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Hero Ad Subscription Plans
          </h1>
          <p className="text-[14px] text-on-surface-muted">
            Promote your products in the Homepage Hero Section. Pick a daily ad
            quota and customize your campaign duration.
          </p>
        </div>

        {activeSub && (
          <div className="flex items-center gap-2.5 border border-success/30 bg-success-container px-3.5 py-2 text-[12px] font-semibold text-success-text tabular-nums">
            <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Active: {activeSub.planName} &middot; {activeSub.days} Days (until{" "}
              {activeSub.expiresAt})
            </span>
          </div>
        )}
      </div>

      {/* Plan Cards */}
      <section
        aria-label="Subscription plans"
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        {PLANS.map((plan) => {
          const isSelected = plan.id === selectedPlan.id;
          const badgeClass =
            plan.tierTone === "primary"
              ? "bg-primary-container text-primary"
              : plan.tierTone === "accent"
                ? "bg-accent-container text-on-accent-container"
                : "bg-surface-subtle text-on-surface-muted";

          return (
            <article
              key={plan.id}
              onClick={() => setSelectedPlanId(plan.id)}
              className={`flex cursor-pointer flex-col gap-5 bg-surface p-6 transition-shadow duration-150 ${
                isSelected
                  ? "border-2 border-primary shadow-card-hover"
                  : "border border-border shadow-card hover:border-border-strong"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${badgeClass}`}
                >
                  {plan.tierLabel}
                </span>
                <span className="text-[12px] font-semibold text-on-surface-muted tabular-nums">
                  {plan.dailyAds} {plan.dailyAds === 1 ? "Ad" : "Ads"} / Day
                </span>
              </div>

              <div className="flex flex-col gap-1 border-b border-border pb-5">
                <h2 className="text-[19px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                  {plan.name}
                </h2>
                <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-[32px] font-semibold leading-9 tracking-[-0.02em] text-primary">
                    {formatTaka(plan.dailyRate)}
                  </span>
                  <span className="text-[14px] text-on-surface-muted">
                    / day
                  </span>
                </p>
              </div>

              <ul className="flex flex-1 flex-col gap-2.5 text-[13px] leading-5 text-on-surface">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-success"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPlanId(plan.id);
                }}
                aria-pressed={isSelected}
                className={`mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center border px-4 text-[13px] font-semibold transition-colors tabular-nums ${
                  isSelected
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface text-primary hover:border-primary hover:bg-surface-subtle"
                }`}
              >
                {isSelected
                  ? "Selected Plan"
                  : `Select ${plan.name.split(" ")[0]} (${formatTaka(plan.dailyRate)}/day)`}
              </button>
            </article>
          );
        })}
      </section>

      {/* Duration Configurator & Live Summary */}
      <section
        aria-label="Campaign duration and summary"
        className="grid grid-cols-1 gap-6 border border-border bg-surface p-5 shadow-card sm:p-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-center"
      >
        {/* Left: Duration Picker */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
              Customize Campaign Duration (Days)
            </h2>
            <p className="text-[13px] text-on-surface-muted">
              Choose how many days your Hero Ads run. Total cost updates
              automatically.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {DURATION_PRESETS.map((preset) => {
              const isActive = safeDays === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  aria-pressed={isActive}
                  className={`h-10 cursor-pointer border px-4 text-[13px] font-semibold transition-colors tabular-nums ${
                    isActive
                      ? "border-2 border-primary bg-primary-container text-primary"
                      : "border-border-strong bg-surface text-on-surface hover:border-primary"
                  }`}
                >
                  {preset} Days
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="custom-duration-days"
              className="text-[13px] font-semibold text-primary"
            >
              Custom Days
            </label>
            <input
              id="custom-duration-days"
              type="text"
              inputMode="numeric"
              value={customDaysInput}
              onChange={(e) => handleCustomDaysChange(e.target.value)}
              onBlur={() => setCustomDaysInput(String(safeDays))}
              className="h-11 w-28 border border-border-strong bg-surface-subtle px-3.5 text-[15px] font-semibold text-primary focus:border-primary focus:outline-none tabular-nums"
            />
            <span className="text-[13px] text-on-surface-muted">days</span>
          </div>
        </div>

        {/* Right: Summary Box */}
        <div className="flex flex-col gap-4 border border-border bg-background p-5">
          <h3 className="text-[14px] font-semibold text-primary">
            Subscription Summary
          </h3>

          <dl className="flex flex-col gap-2.5 text-[13px] tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-on-surface-muted">Selected Package</dt>
              <dd className="text-right font-semibold text-primary">
                {selectedPlan.name} ({selectedPlan.dailyAds}{" "}
                {selectedPlan.dailyAds === 1 ? "Ad" : "Ads"} / Day)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-on-surface-muted">Daily Rate</dt>
              <dd className="font-medium text-on-surface">
                {formatTaka(selectedPlan.dailyRate)} / day
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-on-surface-muted">Duration</dt>
              <dd className="font-medium text-on-surface">
                {safeDays} {safeDays === 1 ? "Day" : "Days"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-on-surface-muted">Total Ad Quota</dt>
              <dd className="font-medium text-on-surface">
                {totalAdsQuota} {totalAdsQuota === 1 ? "Ad" : "Ads"}
              </dd>
            </div>

            <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-border pt-3">
              <dt className="text-[15px] font-semibold text-primary">
                Total Payable
              </dt>
              <dd className="text-[24px] font-semibold leading-7 tracking-[-0.02em] text-primary">
                {formatTaka(totalPayable)}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={handleActivate}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Subscribe &amp; Activate Plan
          </button>
        </div>
      </section>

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
