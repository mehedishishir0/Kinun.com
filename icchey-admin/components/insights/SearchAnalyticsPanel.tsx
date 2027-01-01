"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Search, Trash2 } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

interface SearchLogRow {
  id: string;
  normalizedQuery: string;
  displayQuery: string;
  resultCount: number;
  searchCount: number;
  zeroResultCount: number;
  lastSearchedAt: string;
}

interface SearchSummary {
  totalSearches: number;
  zeroResultSearches: number;
  uniqueTerms: number;
  zeroResultTerms: number;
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

interface SearchAnalyticsPanelProps {
  onToast: (message: string) => void;
}

export function SearchAnalyticsPanel({ onToast }: SearchAnalyticsPanelProps) {
  const [mode, setMode] = useState<"all" | "zero">("all");
  const [rows, setRows] = useState<SearchLogRow[]>([]);
  const [summary, setSummary] = useState<SearchSummary>({
    totalSearches: 0,
    zeroResultSearches: 0,
    uniqueTerms: 0,
    zeroResultTerms: 0,
  });
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          summary: SearchSummary;
          searches: SearchLogRow[];
        }>(`/admin/insights/searches?mode=${mode}&limit=80`);
        if (!active) return;
        setSummary(res.summary);
        setRows(res.searches ?? []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load search analytics."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [mode, refreshTick]);

  const handleModeChange = (next: "all" | "zero") => {
    setLoading(true);
    setMode(next);
  };

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleDelete = async (row: SearchLogRow) => {
    setDeletingId(row.id);
    try {
      await apiRequest(`/admin/insights/searches/${row.id}`, {
        method: "DELETE",
      });
      setRows((prev) => prev.filter((item) => item.id !== row.id));
      setRefreshTick((t) => t + 1);
      onToast(`Removed "${row.displayQuery}" from search analytics.`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete search term."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="border border-border bg-surface p-3.5 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Total Searches
          </span>
          <p className="mt-1 text-[20px] font-semibold text-primary tabular-nums">
            {summary.totalSearches}
          </p>
        </div>
        <div className="border border-border bg-surface p-3.5 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Unique Terms
          </span>
          <p className="mt-1 text-[20px] font-semibold text-primary tabular-nums">
            {summary.uniqueTerms}
          </p>
        </div>
        <div className="border border-border bg-surface p-3.5 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Zero-Result Searches
          </span>
          <p className="mt-1 text-[20px] font-semibold text-primary tabular-nums">
            {summary.zeroResultSearches}
          </p>
        </div>
        <div className="border border-border bg-surface p-3.5 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Demand Gaps
          </span>
          <p className="mt-1 text-[20px] font-semibold text-primary tabular-nums">
            {summary.zeroResultTerms}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleModeChange("all")}
            className={`inline-flex h-8 cursor-pointer items-center border px-3 text-[12px] font-medium ${
              mode === "all"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            All Queries
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("zero")}
            className={`inline-flex h-8 cursor-pointer items-center border px-3 text-[12px] font-medium ${
              mode === "zero"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            Zero Results Only ({summary.zeroResultTerms})
          </button>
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
            Loading search demand...
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-[13px] text-on-surface-muted">
            <Search className="h-6 w-6 text-on-surface-muted/60" strokeWidth={1.5} />
            <p>
              {mode === "zero"
                ? "No zero-result searches recorded yet — great catalog coverage!"
                : "No customer searches tracked yet. Queries appear here as shoppers search the storefront."}
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                <th className="px-4 py-3">Search Query</th>
                <th className="px-4 py-3 text-right">Searches</th>
                <th className="px-4 py-3 text-right">Last Results</th>
                <th className="px-4 py-3 text-right">Zero-Result</th>
                <th className="px-4 py-3">Last Searched</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => {
                const missRate =
                  row.searchCount > 0
                    ? Math.round((row.zeroResultCount / row.searchCount) * 100)
                    : 0;
                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-surface-subtle/60"
                  >
                    <td className="px-4 py-3 font-medium text-primary">
                      {row.displayQuery}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-primary tabular-nums">
                      {row.searchCount}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {row.resultCount === 0 ? (
                        <span className="inline-flex border border-error/40 bg-error-container px-2 py-0.5 text-[11px] font-medium text-error-text">
                          0 items
                        </span>
                      ) : (
                        <span className="text-on-surface-muted">
                          {row.resultCount}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-on-surface-muted">
                      {row.zeroResultCount > 0
                        ? `${row.zeroResultCount} (${missRate}%)`
                        : "0"}
                    </td>
                    <td className="px-4 py-3 text-[12px] text-on-surface-muted tabular-nums">
                      {formatRelativeTime(row.lastSearchedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(row)}
                        disabled={deletingId === row.id}
                        aria-label={`Remove ${row.displayQuery}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-error hover:text-error disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
