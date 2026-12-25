"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CreditCard,
  Eye,
  MessageSquare,
  Phone,
  Search,
  X,
} from "lucide-react";
import { INITIAL_SELLER_SUBSCRIPTIONS } from "@/data/seller-subscriptions";
import { formatTaka } from "@/lib/format";
import type {
  AdminSellerSubscription,
  SellerSubscriptionStatus,
} from "@/types/admin";

const STATUS_TABS: ("All" | SellerSubscriptionStatus)[] = [
  "All",
  "Active",
  "Expiring Soon",
  "Expired",
];

const STATUS_BADGE: Record<SellerSubscriptionStatus, string> = {
  Active: "bg-success-container text-success-text",
  "Expiring Soon": "bg-accent-container text-on-accent-container",
  Expired: "bg-error-container text-error-text",
};

const BAR_COLOR: Record<SellerSubscriptionStatus, string> = {
  Active: "bg-success",
  "Expiring Soon": "bg-accent",
  Expired: "bg-error",
};

function getRemainingLabel(sub: AdminSellerSubscription): string {
  if (sub.daysRemaining <= 0) return "Expired";
  return `${sub.daysRemaining} ${sub.daysRemaining === 1 ? "day" : "days"} left`;
}

function getRemainingPercent(sub: AdminSellerSubscription): number {
  if (sub.durationDays <= 0 || sub.daysRemaining <= 0) return 0;
  return Math.min(100, Math.round((sub.daysRemaining / sub.durationDays) * 100));
}

export function AdminSubscribersClient() {
  const [activeTab, setActiveTab] = useState<"All" | SellerSubscriptionStatus>(
    "All"
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminSellerSubscription | null>(
    null
  );

  const summary = useMemo(() => {
    const totalRevenue = INITIAL_SELLER_SUBSCRIPTIONS.reduce(
      (sum, item) => sum + item.totalPaid,
      0
    );
    const activeCount = INITIAL_SELLER_SUBSCRIPTIONS.filter(
      (item) => item.status === "Active"
    ).length;
    const expiringCount = INITIAL_SELLER_SUBSCRIPTIONS.filter(
      (item) => item.status === "Expiring Soon"
    ).length;
    const expiredCount = INITIAL_SELLER_SUBSCRIPTIONS.filter(
      (item) => item.status === "Expired"
    ).length;
    return { totalRevenue, activeCount, expiringCount, expiredCount };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return INITIAL_SELLER_SUBSCRIPTIONS.filter((item) => {
      if (activeTab !== "All" && item.status !== activeTab) return false;
      if (needle) {
        const hay =
          `${item.sellerName} ${item.ownerName} ${item.planName} ${item.phone}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [activeTab, query]);

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Subscribers
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {INITIAL_SELLER_SUBSCRIPTIONS.length}
        </span>
      </div>

      {/* Unified KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-border border border-border bg-surface shadow-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Total Revenue
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-primary">
            {formatTaka(summary.totalRevenue)}
          </p>
        </div>

        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Active
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-success-text">
            {summary.activeCount}
          </p>
        </div>

        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Expiring Soon
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-on-accent-container">
            {summary.expiringCount}
          </p>
        </div>

        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Expired
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-error-text">
            {summary.expiredCount}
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
            placeholder="Search seller, plan..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">Period</th>
                <th className="px-5 py-3.5">Remaining</th>
                <th className="px-5 py-3.5">Paid</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No subscriptions found.
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => {
                  const pct = getRemainingPercent(sub);
                  return (
                    <tr
                      key={sub.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                            {sub.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-primary">
                              {sub.sellerName}
                            </p>
                            <p className="truncate text-[12px] text-on-surface-muted">
                              {sub.ownerName}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-primary">
                          {sub.planName}
                        </p>
                        <p className="text-[12px] text-on-surface-muted">
                          {sub.dailyAds} {sub.dailyAds === 1 ? "Ad" : "Ads"} /
                          Day &middot; {formatTaka(sub.dailyRate)}/day
                        </p>
                      </td>

                      <td className="px-5 py-3.5">
                        <p className="font-medium text-on-surface">
                          {sub.durationDays} Days
                        </p>
                        <p className="text-[12px] text-on-surface-muted">
                          {sub.startDate} &ndash; {sub.endDate}
                        </p>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex w-[124px] flex-col gap-1.5">
                          <span className="text-[12px] font-semibold text-primary">
                            {getRemainingLabel(sub)}
                          </span>
                          <div className="h-1.5 w-full bg-surface-subtle">
                            <div
                              className={`h-full ${BAR_COLOR[sub.status]}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-primary">
                          {formatTaka(sub.totalPaid)}
                        </p>
                        <p className="text-[12px] text-on-surface-muted">
                          {sub.paymentMethod}
                        </p>
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE[sub.status]}`}
                        >
                          {sub.status}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(sub)}
                          aria-label={`View ${sub.sellerName} subscription`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.sellerName} subscription details`}
        >
          <div className="flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-primary text-[15px] font-semibold text-on-primary">
                  {selected.initials}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                      {selected.sellerName}
                    </h2>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE[selected.status]}`}
                    >
                      {selected.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted">
                    {selected.planName} &middot; {selected.ownerName}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
              {/* Hairline KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-border border border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Total Paid
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {formatTaka(selected.totalPaid)}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Duration
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selected.durationDays}d
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Remaining
                  </p>
                  <p
                    className={`mt-1 text-[17px] font-semibold ${
                      selected.daysRemaining <= 0
                        ? "text-error-text"
                        : selected.daysRemaining <= 3
                          ? "text-on-accent-container"
                          : "text-success-text"
                    }`}
                  >
                    {selected.daysRemaining}d
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Ads Today
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selected.adsUsedToday}/{selected.dailyAds}
                  </p>
                </div>
              </div>

              {/* Detail Grid */}
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-[13px] sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Phone</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.phone}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Payment Method</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selected.paymentMethod}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Start Date</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.startDate}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Expiry Date</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.endDate}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Daily Rate
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {formatTaka(selected.dailyRate)} / day
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Total Ad Quota
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.dailyAds * selected.durationDays} Ads
                  </dd>
                </div>
              </dl>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <Link
                href={`/messages?seller=${selected.sellerId}`}
                onClick={() => setSelected(null)}
                className="inline-flex h-9 items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Message Seller</span>
              </Link>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
