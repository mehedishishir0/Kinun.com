"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CreditCard,
  Eye,
  Loader2,
  MessageSquare,
  Phone,
  Search,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

type SubDisplayStatus =
  | "Active"
  | "Expiring Soon"
  | "Expired"
  | "Refunded"
  | "Pending"
  | "Failed";

interface SubscriberRow {
  id: string;
  sellerId: string;
  sellerName: string;
  ownerName: string;
  initials: string;
  phone: string;
  planName: string;
  dailyAds: number;
  dailyRate: number;
  durationDays: number;
  totalPaid: number;
  paymentMethod: string;
  invoiceNumber: string;
  bkashPaymentId: string | null;
  bkashTrxId: string | null;
  refundTrxId: string | null;
  refundedAmount: number | null;
  refundReason: string | null;
  refundedAt: string | null;
  startDate: string | null;
  endDate: string | null;
  daysRemaining: number;
  adsUsedToday: number;
  status: SubDisplayStatus;
  rawStatus: string;
  createdAt: string;
}

const STATUS_TABS: ("All" | SubDisplayStatus)[] = [
  "All",
  "Active",
  "Expiring Soon",
  "Expired",
  "Refunded",
];

const STATUS_BADGE: Record<SubDisplayStatus, string> = {
  Active: "bg-success-container text-success-text",
  "Expiring Soon": "bg-accent-container text-on-accent-container",
  Expired: "bg-error-container text-error-text",
  Refunded: "bg-surface-subtle text-on-surface-muted border border-border",
  Pending: "bg-primary-container text-primary",
  Failed: "bg-error-container text-error-text",
};

const BAR_COLOR: Record<SubDisplayStatus, string> = {
  Active: "bg-success",
  "Expiring Soon": "bg-accent",
  Expired: "bg-error",
  Refunded: "bg-border-strong",
  Pending: "bg-primary",
  Failed: "bg-error",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getRemainingPercent(sub: SubscriberRow): number {
  if (sub.durationDays <= 0 || sub.daysRemaining <= 0) return 0;
  return Math.min(100, Math.round((sub.daysRemaining / sub.durationDays) * 100));
}

export function AdminSubscribersClient() {
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"All" | SubDisplayStatus>("All");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SubscriberRow | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ subscribers: SubscriberRow[] }>(
          "/admin/subscribers",
          { method: "GET" }
        );
        if (!active) return;
        setSubscribers(res.subscribers ?? []);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Could not load subscribers."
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
    const netRevenue = subscribers.reduce((sum, item) => {
      if (item.rawStatus === "ACTIVE" || item.rawStatus === "EXPIRED") {
        return sum + item.totalPaid;
      }
      return sum;
    }, 0);
    const activeCount = subscribers.filter(
      (item) => item.status === "Active"
    ).length;
    const refundedCount = subscribers.filter(
      (item) => item.status === "Refunded"
    ).length;
    const expiringCount = subscribers.filter(
      (item) => item.status === "Expiring Soon"
    ).length;
    return { netRevenue, activeCount, expiringCount, refundedCount };
  }, [subscribers]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return subscribers.filter((item) => {
      if (activeTab !== "All" && item.status !== activeTab) return false;
      if (needle) {
        const hay =
          `${item.sellerName} ${item.ownerName} ${item.planName} ${item.phone} ${item.bkashTrxId ?? ""} ${item.refundTrxId ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [subscribers, activeTab, query]);

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Subscribers
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {subscribers.length}
        </span>
      </div>

      {error && (
        <div className="border border-error/25 bg-error-container px-4 py-2.5 text-[13px] font-medium text-error-text">
          {error}
        </div>
      )}

      {/* Unified KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-border border border-border bg-surface shadow-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4 tabular-nums">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Net Revenue
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-primary">
            {formatTaka(summary.netRevenue)}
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
            Refunded
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-error-text">
            {summary.refundedCount}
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
            placeholder="Search seller, TrxID..."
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
                <th className="px-5 py-3.5">Payment</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[13px] text-on-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading subscribers...
                    </span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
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
                          {formatDate(sub.startDate)} &ndash;{" "}
                          {formatDate(sub.endDate)}
                        </p>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex w-[124px] flex-col gap-1.5">
                          <span className="text-[12px] font-semibold text-primary">
                            {sub.status === "Refunded"
                              ? "Refunded"
                              : sub.daysRemaining <= 0
                                ? "0 days left"
                                : `${sub.daysRemaining} ${sub.daysRemaining === 1 ? "day" : "days"} left`}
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
                          {sub.bkashTrxId
                            ? `bKash · ${sub.bkashTrxId}`
                            : sub.paymentMethod}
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
                          <Eye
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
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

            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-2 divide-y divide-border border border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Amount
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
                  <p className="mt-1 text-[17px] font-semibold text-primary">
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

              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-[13px] sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Phone / Wallet</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.phone}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>bKash TrxID</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.bkashTrxId || "—"}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Start Date</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {formatDate(selected.startDate)}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Expiry Date</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {formatDate(selected.endDate)}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Invoice
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selected.invoiceNumber}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Payment ID
                  </dt>
                  <dd className="truncate font-medium text-primary tabular-nums">
                    {selected.bkashPaymentId || "—"}
                  </dd>
                </div>
              </dl>

              {selected.refundTrxId && (
                <div className="border border-accent/40 bg-accent-container p-4 text-[13px] text-on-accent-container">
                  <p className="font-semibold">
                    Auto-Refunded via bKash:{" "}
                    {formatTaka(selected.refundedAmount ?? selected.totalPaid)}
                  </p>
                  <p className="mt-1 tabular-nums">
                    Refund TrxID: <strong>{selected.refundTrxId}</strong>
                  </p>
                  {selected.refundReason && (
                    <p className="mt-1 text-[12px]">
                      Reason: {selected.refundReason}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <Link
                href={`/messages?subscriptionId=${selected.id}`}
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
