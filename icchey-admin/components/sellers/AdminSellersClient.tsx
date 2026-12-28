"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Ban,
  Check,
  Eye,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { INITIAL_ADMIN_SELLERS } from "@/data/sellers";
import { formatTaka } from "@/lib/format";
import type { AdminSeller, AdminSellerStatus } from "@/types/admin";

const STATUS_TABS: ("All" | AdminSellerStatus)[] = [
  "All",
  "Pending",
  "Approved",
  "Suspended",
  "Rejected",
];

const STATUS_BADGE_CLASSES: Record<AdminSellerStatus, string> = {
  Approved: "bg-success-container text-success-text",
  Pending: "bg-accent-container text-on-accent-container",
  Suspended: "bg-surface-subtle text-on-surface-muted border border-border",
  Rejected: "bg-error-container text-error-text",
};

export function AdminSellersClient() {
  const [sellers, setSellers] = useState<AdminSeller[]>(INITIAL_ADMIN_SELLERS);
  const [activeTab, setActiveTab] = useState<"All" | AdminSellerStatus>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => sellers.filter((s) => s.status === "Pending").length,
    [sellers]
  );

  const filteredSellers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sellers.filter((seller) => {
      if (activeTab !== "All" && seller.status !== activeTab) return false;
      if (needle) {
        const hay =
          `${seller.name} ${seller.ownerName} ${seller.email} ${seller.phone}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [sellers, activeTab, query]);

  const selectedSeller = useMemo(
    () => sellers.find((s) => s.id === selectedId) ?? null,
    [sellers, selectedId]
  );

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const updateStatus = (id: string, nextStatus: AdminSellerStatus) => {
    setSellers((prev) =>
      prev.map((seller) =>
        seller.id === id ? { ...seller, status: nextStatus } : seller
      )
    );
    const target = sellers.find((s) => s.id === id);
    notify(`${target?.name ?? "Seller"} marked as ${nextStatus}.`);
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Sellers
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {sellers.length}
        </span>
        {pendingCount > 0 && (
          <span className="bg-accent-container px-2.5 py-0.5 text-[12px] font-semibold text-on-accent-container tabular-nums">
            {pendingCount} Pending Approval
          </span>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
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

        <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary lg:w-[260px]">
          <Search
            className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search seller, owner, email..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Sellers Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Products</th>
                <th className="px-5 py-3.5">Completed</th>
                <th className="px-5 py-3.5">Earnings</th>
                <th className="px-5 py-3.5">Rating</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredSellers.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No sellers found.
                  </td>
                </tr>
              ) : (
                filteredSellers.map((seller) => (
                  <tr
                    key={seller.id}
                    className="transition-colors hover:bg-surface-subtle/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                          {seller.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-primary">
                            {seller.name}
                          </p>
                          <p className="truncate text-[12px] text-on-surface-muted">
                            {seller.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[seller.status]}`}
                      >
                        {seller.status}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-on-surface tabular-nums">
                      {seller.productCount}
                    </td>

                    <td className="px-5 py-3.5 text-on-surface tabular-nums">
                      {seller.completedOrders}
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-primary tabular-nums">
                      {formatTaka(seller.totalEarnings)}
                    </td>

                    <td className="px-5 py-3.5 tabular-nums">
                      {seller.rating === "—" ? (
                        <span className="text-on-surface-muted">—</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-primary">
                          <Star
                            className="h-3.5 w-3.5 fill-accent text-accent"
                            aria-hidden="true"
                          />
                          <span>{seller.rating}</span>
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/messages?seller=${seller.id}`}
                          aria-label={`Message ${seller.name}`}
                          title="Message seller"
                          className="inline-flex h-8 w-8 items-center justify-center border border-border bg-surface text-on-surface-muted transition-colors hover:border-primary hover:text-primary"
                        >
                          <MessageSquare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => setSelectedId(seller.id)}
                          aria-label={`View ${seller.name}`}
                          title="View details"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Seller Details Modal */}
      {selectedSeller && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedSeller.name}
        >
          <div className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-primary text-[15px] font-semibold text-on-primary">
                  {selectedSeller.initials}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                      {selectedSeller.name}
                    </h2>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[selectedSeller.status]}`}
                    >
                      {selectedSeller.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    {selectedSeller.ownerName} &middot; Joined{" "}
                    {selectedSeller.joinedAt}
                    {selectedSeller.rating !== "—" && (
                      <>
                        {" "}
                        &middot;{" "}
                        <span className="font-semibold text-primary">
                          {selectedSeller.rating} ★
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-border text-on-surface-muted transition-colors hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
              {/* Unified Hairline KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-border border border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Earnings
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {formatTaka(selectedSeller.totalEarnings)}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Completed
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-success-text">
                    {selectedSeller.completedOrders}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Cancelled
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-error-text">
                    {selectedSeller.cancelledOrders}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Products
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selectedSeller.productCount}
                  </p>
                </div>
              </div>

              {/* Essential Store Info */}
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 border-b border-border pb-5 text-[13px] sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedSeller.email}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Phone</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selectedSeller.phone}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Address</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedSeller.address}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Plan</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedSeller.subscriptionPlan}
                  </dd>
                </div>
              </dl>

              {/* Top Selling Products */}
              <div className="flex flex-col gap-2.5">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
                  Top Products
                </h3>
                {selectedSeller.topProducts.length === 0 ? (
                  <p className="border border-border bg-background px-4 py-4 text-[13px] text-on-surface-muted">
                    No sales yet.
                  </p>
                ) : (
                  <div className="overflow-hidden border border-border">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        <tr>
                          <th className="px-4 py-2.5">Product</th>
                          <th className="px-3 py-2.5 text-center">Sold</th>
                          <th className="px-4 py-2.5 text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {selectedSeller.topProducts.map((prod) => (
                          <tr key={prod.title}>
                            <td className="px-4 py-2.5 font-medium text-primary">
                              {prod.title}
                            </td>
                            <td className="px-3 py-2.5 text-center text-on-surface-muted">
                              {prod.sold}
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold text-primary">
                              {formatTaka(prod.revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Pinned Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                {selectedSeller.status !== "Approved" && (
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedSeller.id, "Approved")}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-success px-4 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approve</span>
                  </button>
                )}

                {selectedSeller.status === "Pending" && (
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedSeller.id, "Rejected")}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-error px-4 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                )}

                {selectedSeller.status === "Approved" && (
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedSeller.id, "Suspended")}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-error/40 bg-error-container px-4 text-[12px] font-semibold text-error-text hover:border-error"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Suspend</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
                >
                  Close
                </button>
                <Link
                  href={`/messages?seller=${selectedSeller.id}`}
                  className="inline-flex h-9 items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Message</span>
                </Link>
              </div>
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
