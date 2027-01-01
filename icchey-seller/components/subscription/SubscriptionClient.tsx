"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Crown, ExternalLink, Loader2, RotateCcw, X } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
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

interface SubscriptionRecord {
  id: string;
  planName: string;
  dailyAds: number;
  dailyRate: number;
  durationDays: number;
  totalAmount: number;
  status: string;
  invoiceNumber: string;
  bkashTrxId: string | null;
  refundTrxId: string | null;
  refundedAmount: number | null;
  refundReason: string | null;
  daysRemaining: number;
  postedToday?: number;
  expiresAt: string | null;
  createdAt: string;
}

const DURATION_PRESETS = [3, 5, 7, 15, 30];

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-success-container text-success-text",
  PENDING: "bg-primary-container text-primary",
  EXPIRED: "bg-surface-subtle text-on-surface-muted border border-border",
  REFUNDED: "bg-accent-container text-on-accent-container",
  FAILED: "bg-error-container text-error-text",
  CANCELLED: "bg-surface-subtle text-on-surface-muted border border-border",
};

export function SubscriptionClient() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [activeSub, setActiveSub] = useState<SubscriptionRecord | null>(null);
  const [history, setHistory] = useState<SubscriptionRecord[]>([]);
  const [isOfficial, setIsOfficial] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPaying, setIsPaying] = useState(false);

  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [days, setDays] = useState<number>(5);
  const [customDaysInput, setCustomDaysInput] = useState<string>("5");
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [plansRes, subRes] = await Promise.all([
          apiRequest<{ plans: SubscriptionPlan[] }>("/subscription-plans", {
            method: "GET",
          }),
          apiRequest<{
            isOfficial?: boolean;
            activeSubscription: SubscriptionRecord | null;
            history: SubscriptionRecord[];
          }>("/seller/subscription", { method: "GET" }),
        ]);
        if (!active) return;
        const loadedPlans = plansRes.plans ?? [];
        setPlans(loadedPlans);
        if (loadedPlans.length > 0) {
          setSelectedPlanId(
            loadedPlans[1]?.id ?? loadedPlans[0].id
          );
        }
        setIsOfficial(Boolean(subRes.isOfficial));
        setActiveSub(subRes.activeSubscription);
        setHistory(subRes.history ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError
            ? err.message
            : "Could not load subscription plans."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId]
  );

  const safeDays = Math.max(1, Math.min(365, days || 1));
  const totalPayable = selectedPlan ? selectedPlan.dailyRate * safeDays : 0;
  const totalAdsQuota = selectedPlan ? selectedPlan.dailyAds * safeDays : 0;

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

  const handlePayWithBkash = async () => {
    if (!selectedPlan || isPaying) return;
    setIsPaying(true);
    try {
      const res = await apiRequest<{
        bkashURL: string;
        paymentID: string;
      }>("/seller/subscription/bkash/create", {
        method: "POST",
        body: JSON.stringify({
          planId: selectedPlan.id,
          days: safeDays,
        }),
      });
      if (!res.bkashURL) {
        throw new Error("bKash checkout URL missing.");
      }
      window.location.href = res.bkashURL;
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not start bKash checkout. Please try again."
      );
      setIsPaying(false);
    }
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
            Subscribe with bKash to promote your products in the Homepage Hero
            Section. Rejected banners are automatically refunded via bKash.
          </p>
        </div>

        {activeSub && (
          <div className="flex flex-wrap items-center gap-3 border border-success/30 bg-success-container px-3.5 py-2 text-[12px] font-semibold text-success-text tabular-nums">
            <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Active: {activeSub.planName} &middot; {activeSub.daysRemaining}{" "}
              days left (until {formatDate(activeSub.expiresAt)})
            </span>
            <Link
              href="/hero-ads"
              className="inline-flex items-center gap-1 underline hover:opacity-80"
            >
              <span>Post Ad</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading subscription plans...</span>
        </div>
      ) : isOfficial ? (
        <section className="border border-accent/50 bg-accent-container/40 p-6 shadow-card sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 rounded bg-primary px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-primary">
                <Crown className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Icchey Official Sub-Brand</span>
              </span>
              <h2 className="text-[20px] font-semibold text-primary">
                Complimentary Unlimited Access (৳0)
              </h2>
              <p className="max-w-xl text-[14px] text-on-surface-muted">
                As an official Icchey store, you pay 0% commission, 0% platform
                fees, and never need a bKash subscription to publish Hero Ads.
                Your ads go live immediately upon upload.
              </p>
            </div>
            <Link
              href="/hero-ads"
              className="inline-flex h-10 items-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              <span>Post Hero Ad</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : plans.length === 0 ? (
        <div className="border border-border bg-surface p-10 text-center text-[14px] text-on-surface-muted shadow-card">
          No subscription plans are currently active.
        </div>
      ) : (
        <>
          {/* Plan Cards */}
          <section
            aria-label="Subscription plans"
            className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          >
            {plans.map((plan) => {
              const isSelected = selectedPlan?.id === plan.id;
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

          {/* Duration Configurator & Live bKash Summary */}
          {selectedPlan && (
            <section
              aria-label="Campaign duration and summary"
              className="grid grid-cols-1 gap-6 border border-border bg-surface p-5 shadow-card sm:p-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-center"
            >
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                    Customize Campaign Duration (Days)
                  </h2>
                  <p className="text-[13px] text-on-surface-muted">
                    Choose how many days your Hero Ads run. Pay securely with
                    bKash Sandbox Checkout.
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
                  <span className="text-[13px] text-on-surface-muted">
                    days
                  </span>
                </div>
              </div>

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
                      {safeDays} {safeDays === 1 ? "day" : "days"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-on-surface-muted">Total Ad Quota</dt>
                    <dd className="font-medium text-on-surface">
                      {totalAdsQuota} Ads
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                    <dt className="text-[14px] font-semibold text-primary">
                      Total Payable
                    </dt>
                    <dd className="text-[20px] font-semibold text-primary">
                      {formatTaka(totalPayable)}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  disabled={isPaying}
                  onClick={() => void handlePayWithBkash()}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
                >
                  {isPaying && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {isPaying
                      ? "Redirecting to bKash..."
                      : `Pay ${formatTaka(totalPayable)} with bKash`}
                  </span>
                </button>

                <p className="text-center text-[11px] text-on-surface-muted">
                  If a banner needs changes, admin leaves a note so you can fix
                  and resubmit it right away.
                </p>
              </div>
            </section>
          )}
        </>
      )}

      {/* Payment & Refund History */}
      {history.length > 0 && (
        <section className="overflow-hidden border border-border bg-surface shadow-card">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-primary">
              Subscription &amp; Payment History
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                <tr>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">bKash TrxID</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date / Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-primary">
                        {item.planName}
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        {item.durationDays} days · {item.dailyAds} ads/day
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-primary">
                      {formatTaka(item.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5 text-[12px]">
                      <p className="text-on-surface">
                        {item.bkashTrxId || "—"}
                      </p>
                      {item.refundTrxId && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-on-accent-container">
                          <RotateCcw className="h-3 w-3" />
                          <span>Refund: {item.refundTrxId}</span>
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${
                          STATUS_STYLE[item.status] ??
                          "bg-surface-subtle text-on-surface-muted"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-on-surface-muted">
                      {item.expiresAt
                        ? `Until ${formatDate(item.expiresAt)}`
                        : formatDate(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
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
