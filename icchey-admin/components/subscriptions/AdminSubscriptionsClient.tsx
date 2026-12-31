"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  ChevronDown,
  Crown,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type {
  AdminSubscriptionPlan,
  SubscriptionTierTone,
} from "@/types/admin";

const TONE_BADGE: Record<SubscriptionTierTone, string> = {
  neutral: "bg-surface-subtle text-on-surface-muted",
  primary: "bg-primary-container text-primary",
  accent: "bg-accent-container text-on-accent-container",
};

export function AdminSubscriptionsClient() {
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [tierLabel, setTierLabel] = useState("");
  const [tierTone, setTierTone] = useState<SubscriptionTierTone>("neutral");
  const [dailyAds, setDailyAds] = useState("1");
  const [dailyRate, setDailyRate] = useState("30");
  const [featuresText, setFeaturesText] = useState("");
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
        const res = await apiRequest<{ plans: AdminSubscriptionPlan[] }>(
          "/admin/subscription-plans",
          { method: "GET" }
        );
        if (!active) return;
        setPlans(res.plans ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError ? err.message : "Could not load plans."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setTierLabel("");
    setTierTone("neutral");
    setDailyAds("1");
    setDailyRate("30");
    setFeaturesText("");
  };

  const openCreateForm = () => {
    if (isFormOpen && !editingId) {
      setIsFormOpen(false);
      return;
    }
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (plan: AdminSubscriptionPlan) => {
    setEditingId(plan.id);
    setName(plan.name);
    setTierLabel(plan.tierLabel);
    setTierTone(plan.tierTone);
    setDailyAds(String(plan.dailyAds));
    setDailyRate(String(plan.dailyRate));
    setFeaturesText(plan.features.join("\n"));
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanTier = tierLabel.trim() || "Standard";
    const adsNum = Number.parseInt(dailyAds, 10) || 0;
    const rateNum = Number.parseFloat(dailyRate) || 0;
    const features = featuresText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!cleanName) {
      notify("error", "Enter a plan name.");
      return;
    }
    if (adsNum < 1) {
      notify("error", "Ads per day must be at least 1.");
      return;
    }
    if (rateNum < 1) {
      notify("error", "Enter a valid daily rate.");
      return;
    }
    if (features.length === 0) {
      notify("error", "Add at least one feature line.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: cleanName,
        tierLabel: cleanTier,
        tierTone,
        dailyAds: adsNum,
        dailyRate: rateNum,
        features,
      };
      if (editingId) {
        const res = await apiRequest<{ plan: AdminSubscriptionPlan }>(
          `/admin/subscription-plans/${editingId}`,
          { method: "PUT", body: JSON.stringify(payload) }
        );
        setPlans((prev) =>
          prev.map((p) => (p.id === editingId ? res.plan : p))
        );
        notify("success", `${cleanName} updated.`);
      } else {
        const res = await apiRequest<{ plan: AdminSubscriptionPlan }>(
          "/admin/subscription-plans",
          { method: "POST", body: JSON.stringify(payload) }
        );
        setPlans((prev) => [...prev, res.plan]);
        notify("success", `${cleanName} added for sellers.`);
      }
      resetForm();
      setIsFormOpen(false);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not save plan."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (plan: AdminSubscriptionPlan) => {
    const nextActive = !plan.active;
    try {
      await apiRequest(`/admin/subscription-plans/${plan.id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: nextActive }),
      });
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, active: nextActive } : p))
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update status."
      );
    }
  };

  const deletePlan = async (plan: AdminSubscriptionPlan) => {
    try {
      await apiRequest(`/admin/subscription-plans/${plan.id}`, {
        method: "DELETE",
      });
      setPlans((prev) => prev.filter((item) => item.id !== plan.id));
      if (editingId === plan.id) {
        resetForm();
        setIsFormOpen(false);
      }
      notify("success", `${plan.name} deleted.`);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete plan."
      );
    }
  };

  const previewRate = Number.parseFloat(dailyRate) || 0;
  const previewAds = Number.parseInt(dailyAds, 10) || 1;
  const totalSubscribers = plans.reduce(
    (sum, plan) => sum + plan.activeSubscribers,
    0
  );

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Subscription Plans
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
            {plans.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 border border-border bg-surface px-3 py-2 text-[12px] font-medium text-on-surface-muted tabular-nums sm:inline-flex">
            <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-primary">
                {totalSubscribers}
              </strong>{" "}
              Active Sellers
            </span>
          </span>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            {isFormOpen && !editingId ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Plan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add / Edit Plan Form */}
      {isFormOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-5 border border-border border-t-2 border-t-primary bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-[15px] font-semibold text-primary">
              {editingId ? "Edit Subscription Plan" : "New Subscription Plan"}
            </h2>
            <span className="bg-primary-container px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
              {formatTaka(previewRate)}/day &middot; {previewAds}{" "}
              {previewAds === 1 ? "Ad" : "Ads"}/Day
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="sub-plan-name"
                className="text-[13px] font-medium text-primary"
              >
                Plan Name
              </label>
              <input
                id="sub-plan-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Enterprise Boost"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="sub-plan-tier"
                className="text-[13px] font-medium text-primary"
              >
                Badge Label
              </label>
              <input
                id="sub-plan-tier"
                type="text"
                value={tierLabel}
                onChange={(e) => setTierLabel(e.target.value)}
                placeholder="e.g. Popular"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="sub-plan-tone"
                className="text-[13px] font-medium text-primary"
              >
                Badge Style
              </label>
              <div className="relative">
                <select
                  id="sub-plan-tone"
                  value={tierTone}
                  onChange={(e) =>
                    setTierTone(e.target.value as SubscriptionTierTone)
                  }
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="neutral">Neutral</option>
                  <option value="primary">Navy (Primary)</option>
                  <option value="accent">Gold (Accent)</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="sub-plan-rate"
                className="text-[13px] font-medium text-primary"
              >
                Daily Rate (৳)
              </label>
              <input
                id="sub-plan-rate"
                type="number"
                min={1}
                value={dailyRate}
                onChange={(e) => setDailyRate(e.target.value)}
                placeholder="50"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="sub-plan-ads"
                className="text-[13px] font-medium text-primary"
              >
                Hero Ads / Day
              </label>
              <input
                id="sub-plan-ads"
                type="number"
                min={1}
                value={dailyAds}
                onChange={(e) => setDailyAds(e.target.value)}
                placeholder="3"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="sub-plan-features"
                className="text-[13px] font-medium text-primary"
              >
                Features (one per line)
              </label>
              <textarea
                id="sub-plan-features"
                rows={3}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder={
                  "Post up to 3 Hero Ads per day\nPriority Homepage rotation\nCustom days (e.g. 5 days = ৳250)"
                }
                className="w-full border border-border-strong bg-surface px-3 py-2.5 text-[13px] leading-5 text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{editingId ? "Update Plan" : "Save Plan"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="h-10 cursor-pointer border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Plans Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading subscription plans...</span>
        </div>
      ) : plans.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface py-16 text-center shadow-card">
          <Crown className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
          <p className="text-[14px] text-on-surface-muted">
            No subscription plans created yet.
          </p>
        </section>
      ) : (
        <section
          aria-label="Seller subscription plans"
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        >
          {plans.map((plan) => (
            <article
              key={plan.id}
              className={`flex flex-col bg-surface shadow-card transition-opacity ${
                plan.tierTone === "primary"
                  ? "border border-border border-t-2 border-t-primary"
                  : plan.tierTone === "accent"
                    ? "border border-border border-t-2 border-t-accent"
                    : "border border-border"
              } ${plan.active ? "" : "opacity-70"}`}
            >
              <div className="flex flex-1 flex-col gap-5 p-6">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${TONE_BADGE[plan.tierTone]}`}
                  >
                    {plan.tierLabel}
                  </span>

                  <button
                    type="button"
                    onClick={() => void toggleActive(plan)}
                    className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] transition-opacity hover:opacity-80 ${
                      plan.active
                        ? "bg-success-container text-success-text"
                        : "bg-accent-container text-on-accent-container"
                    }`}
                  >
                    {plan.active ? "Active" : "Paused"}
                  </button>
                </div>

                <div className="flex flex-col gap-1 border-b border-border pb-5">
                  <h2 className="text-[19px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                    {plan.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
                    <p className="flex items-baseline gap-1.5">
                      <span className="text-[32px] font-semibold leading-9 tracking-[-0.02em] text-primary">
                        {formatTaka(plan.dailyRate)}
                      </span>
                      <span className="text-[14px] text-on-surface-muted">
                        / day
                      </span>
                    </p>
                    <span className="text-[12px] font-semibold text-on-surface-muted">
                      {plan.dailyAds} {plan.dailyAds === 1 ? "Ad" : "Ads"} / Day
                    </span>
                  </div>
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
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-3.5">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-on-surface-muted tabular-nums">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-primary">
                      {plan.activeSubscribers}
                    </strong>{" "}
                    sellers
                  </span>
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditForm(plan)}
                    aria-label={`Edit ${plan.name}`}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-2.5 text-[12px] font-medium text-primary hover:border-primary hover:bg-primary hover:text-on-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void deletePlan(plan)}
                    aria-label={`Delete ${plan.name}`}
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
