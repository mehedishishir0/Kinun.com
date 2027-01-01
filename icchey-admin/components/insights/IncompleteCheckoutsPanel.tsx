"use client";

import { useEffect, useState } from "react";
import { Phone, PhoneCall, RefreshCw, X } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

type CheckoutStatus = "OPEN" | "CONTACTED" | "RECOVERED" | "DISMISSED";

interface IncompleteCheckoutRow {
  id: string;
  sessionKey: string;
  customerName: string | null;
  phone: string | null;
  email: string | null;
  district: string | null;
  upazila: string | null;
  street: string | null;
  paymentMethod: string | null;
  promoCode: string | null;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  items: Array<{
    productId?: string;
    slug?: string;
    title: string;
    image?: string;
    qty: number;
    unitPrice: number;
  }>;
  status: CheckoutStatus;
  adminNote: string | null;
  convertedGroupCode: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StatusCounts {
  ALL: number;
  OPEN: number;
  CONTACTED: number;
  RECOVERED: number;
  DISMISSED: number;
}

function formatTaka(amount: number): string {
  return `৳${new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(amount)))}`;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

const STATUS_BADGE: Record<CheckoutStatus, string> = {
  OPEN: "border-accent/60 bg-accent-container text-primary",
  CONTACTED: "border-primary/30 bg-surface-subtle text-primary",
  RECOVERED: "border-success/40 bg-success-container text-success-text",
  DISMISSED: "border-border bg-surface-subtle text-on-surface-muted",
};

interface IncompleteCheckoutsPanelProps {
  onToast: (message: string) => void;
}

export function IncompleteCheckoutsPanel({
  onToast,
}: IncompleteCheckoutsPanelProps) {
  const [rows, setRows] = useState<IncompleteCheckoutRow[]>([]);
  const [counts, setCounts] = useState<StatusCounts>({
    ALL: 0,
    OPEN: 0,
    CONTACTED: 0,
    RECOVERED: 0,
    DISMISSED: 0,
  });
  const [statusFilter, setStatusFilter] = useState<"ALL" | CheckoutStatus>("ALL");
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<IncompleteCheckoutRow | null>(null);
  const [editStatus, setEditStatus] = useState<CheckoutStatus>("CONTACTED");
  const [editNote, setEditNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          checkouts: IncompleteCheckoutRow[];
          counts: StatusCounts;
        }>(`/admin/insights/incomplete-checkouts?status=${statusFilter}&limit=80`);
        if (!active) return;
        setRows(res.checkouts ?? []);
        setCounts(res.counts);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load incomplete checkouts."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [statusFilter, refreshTick]);

  const handleFilterChange = (next: "ALL" | CheckoutStatus) => {
    setLoading(true);
    setStatusFilter(next);
  };

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const openModal = (row: IncompleteCheckoutRow) => {
    setSelected(row);
    setEditStatus(row.status);
    setEditNote(row.adminNote ?? "");
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ checkout: IncompleteCheckoutRow }>(
        `/admin/insights/incomplete-checkouts/${selected.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: editStatus,
            adminNote: editNote.trim(),
          }),
        }
      );
      setRows((prev) =>
        prev
          .map((item) => (item.id === selected.id ? res.checkout : item))
          .filter((item) =>
            statusFilter === "ALL" ? true : item.status === statusFilter
          )
      );
      setRefreshTick((t) => t + 1);
      onToast("Checkout follow-up updated.");
      setSelected(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update status."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "OPEN", "CONTACTED", "RECOVERED", "DISMISSED"] as const).map(
            (key) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleFilterChange(key)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 border px-3 text-[12px] font-medium transition-colors ${
                    active
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface text-on-surface hover:border-primary"
                  }`}
                >
                  <span>{key === "ALL" ? "All" : key[0] + key.slice(1).toLowerCase()}</span>
                  <span className="tabular-nums opacity-80">({counts[key]})</span>
                </button>
              );
            }
          )}
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 text-[12px] font-medium text-primary hover:border-primary disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="border border-error bg-error-container px-4 py-3 text-[13px] text-error-text">
          {error}
        </div>
      )}

      <div className="overflow-x-auto border border-border bg-surface shadow-card">
        {loading ? (
          <div className="p-10 text-center text-[13px] text-on-surface-muted">
            Loading incomplete checkouts...
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-[13px] text-on-surface-muted">
            <PhoneCall className="h-6 w-6 text-on-surface-muted/60" strokeWidth={1.5} />
            <p>
              No incomplete checkouts captured yet. Sessions appear automatically
              when shoppers reach checkout without completing their order.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                <th className="px-4 py-3">Customer / Phone</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-surface-subtle/60"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-primary">
                      {row.customerName || "Unknown Shopper"}
                    </p>
                    {row.phone ? (
                      <a
                        href={`tel:${row.phone}`}
                        className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-primary underline-offset-2 hover:underline tabular-nums"
                      >
                        <Phone className="h-3 w-3" />
                        {row.phone}
                      </a>
                    ) : (
                      <p className="text-[12px] text-on-surface-muted">No phone</p>
                    )}
                    {row.adminNote && (
                      <p className="mt-1 line-clamp-1 max-w-[200px] text-[11px] text-on-surface-muted">
                        Note: {row.adminNote}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-on-surface-muted">
                    {[row.street, row.upazila, row.district]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <p className="line-clamp-1 max-w-[200px] text-[12px] font-medium text-primary">
                      {row.items[0]?.title || "—"}
                    </p>
                    {row.items.length > 1 && (
                      <p className="text-[11px] text-on-surface-muted">
                        +{row.items.length - 1} more item
                        {row.items.length - 1 > 1 ? "s" : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <p className="font-semibold text-primary tabular-nums">
                      {formatTaka(row.totalAmount)}
                    </p>
                    <p className="text-[11px] text-on-surface-muted">
                      {row.paymentMethod || "COD"}
                      {row.promoCode ? ` · ${row.promoCode}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[row.status]}`}
                    >
                      {row.status}
                    </span>
                    {row.convertedGroupCode && (
                      <p className="mt-1 text-[11px] text-success-text tabular-nums">
                        {row.convertedGroupCode}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-on-surface-muted tabular-nums">
                    {formatRelativeTime(row.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openModal(row)}
                      className="inline-flex h-8 cursor-pointer items-center border border-border bg-surface px-3 text-[12px] font-medium text-primary hover:border-primary"
                    >
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Update Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md border border-border bg-surface shadow-card-hover">
            <div className="flex items-start justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-primary">
                  Update Follow-Up
                </h2>
                <p className="text-[12px] text-on-surface-muted">
                  {selected.customerName || "Shopper"} · {selected.phone || "No phone"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 p-5">
              <div>
                <label className="text-[12px] font-semibold text-primary">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as CheckoutStatus)}
                  className="mt-1.5 h-9 w-full border border-border bg-surface px-3 text-[13px] text-primary focus:border-primary focus:outline-none"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="RECOVERED">RECOVERED</option>
                  <option value="DISMISSED">DISMISSED</option>
                </select>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-primary">
                  Call / Follow-Up Note
                </label>
                <textarea
                  rows={4}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  maxLength={500}
                  placeholder="e.g. Called customer, confirmed size L, will order tonight..."
                  className="mt-1.5 w-full resize-none border border-border bg-surface p-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-9 cursor-pointer border border-border bg-surface px-4 text-[13px] font-medium text-on-surface hover:border-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="h-9 cursor-pointer bg-primary px-4 text-[13px] font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
