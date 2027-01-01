"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  Ban,
  Check,
  Clock,
  Eye,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import type { AdminStoreLifecycleStatus } from "@/types/admin";

interface ApiAdminSeller {
  id: string;
  userId: string;
  name: string;
  slug: string;
  initials: string;
  logoUrl: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerVerified: boolean;
  email: string;
  phone: string;
  address: string;
  city: string | null;
  businessHours: string | null;
  joinedAt: string;
  status: AdminStoreLifecycleStatus;
  rejectionReason: string | null;
  approvedAt: string | null;
  suspendedAt: string | null;
  isPaused: boolean;
  isOfficial: boolean;
  commissionRate: number | null;
  rating: number;
  reviewCount: number;
  productCount: number;
  topProducts: { id: string; title: string; sold: number; stock: number }[];
}

const STATUS_TABS: ("ALL" | AdminStoreLifecycleStatus)[] = [
  "ALL",
  "PENDING",
  "APPROVED",
  "SUSPENDED",
  "REJECTED",
];

const STATUS_LABELS: Record<"ALL" | AdminStoreLifecycleStatus, string> = {
  ALL: "All",
  PENDING: "Pending",
  APPROVED: "Approved",
  SUSPENDED: "Suspended",
  REJECTED: "Rejected",
};

const STATUS_BADGE_CLASSES: Record<AdminStoreLifecycleStatus, string> = {
  APPROVED: "bg-success-container text-success-text",
  PENDING: "bg-accent-container text-on-accent-container",
  SUSPENDED: "bg-surface-subtle text-on-surface-muted border border-border",
  REJECTED: "bg-error-container text-error-text",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AdminSellersClient() {
  const [sellers, setSellers] = useState<ApiAdminSeller[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    "ALL" | AdminStoreLifecycleStatus
  >("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Optional reason prompt for Reject / Suspend
  const [pendingAction, setPendingAction] = useState<
    "REJECTED" | "SUSPENDED" | null
  >(null);
  const [reasonInput, setReasonInput] = useState("");

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadSellers = useCallback(async () => {
    try {
      const data = await apiRequest<{ sellers: ApiAdminSeller[] }>(
        "/admin/sellers",
        { method: "GET" }
      );
      return { sellers: data.sellers ?? [], error: null as string | null };
    } catch (err) {
      return {
        sellers: [] as ApiAdminSeller[],
        error:
          err instanceof ApiError ? err.message : "Could not load sellers.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadSellers();
      if (!active) return;
      setSellers(result.sellers);
      setLoadError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadSellers]);

  const handleRetry = async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await loadSellers();
    setSellers(result.sellers);
    setLoadError(result.error);
    setIsLoading(false);
  };

  const pendingCount = useMemo(
    () => sellers.filter((s) => s.status === "PENDING").length,
    [sellers]
  );

  const filteredSellers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sellers.filter((seller) => {
      if (activeTab !== "ALL" && seller.status !== activeTab) return false;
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

  const closeModal = () => {
    setSelectedId(null);
    setPendingAction(null);
    setReasonInput("");
  };

  const updateStatus = async (
    id: string,
    nextStatus: AdminStoreLifecycleStatus,
    rejectionReason?: string
  ) => {
    setUpdatingId(id);
    try {
      const data = await apiRequest<{ seller: ApiAdminSeller }>(
        `/admin/sellers/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: nextStatus,
            rejectionReason: rejectionReason?.trim() || undefined,
          }),
        }
      );
      setSellers((prev) =>
        prev.map((s) => (s.id === id ? data.seller : s))
      );
      setPendingAction(null);
      setReasonInput("");
      notify(
        "success",
        `${data.seller.name} marked as ${STATUS_LABELS[nextStatus]}. Notification email sent.`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not update seller status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleOfficial = async (seller: ApiAdminSeller) => {
    const nextValue = !seller.isOfficial;
    setUpdatingId(seller.id);
    try {
      const data = await apiRequest<{ seller: ApiAdminSeller }>(
        `/admin/sellers/${seller.id}/official`,
        {
          method: "PATCH",
          body: JSON.stringify({ isOfficial: nextValue }),
        }
      );
      setSellers((prev) =>
        prev.map((s) => (s.id === seller.id ? data.seller : s))
      );
      notify(
        "success",
        nextValue
          ? `${data.seller.name} is now an Icchey Official Store (0% fee, free ads).`
          : `Official status removed from ${data.seller.name}.`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not update official store status."
      );
    } finally {
      setUpdatingId(null);
    }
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
                {STATUS_LABELS[tab]}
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

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-error/30 bg-error-container px-4 py-3 text-[13px] text-error-text">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </span>
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="cursor-pointer border border-error/40 bg-surface px-3 py-1 text-[12px] font-semibold text-primary hover:border-primary"
          >
            Retry
          </button>
        </div>
      )}

      {/* Sellers Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Seller</th>
                <th className="px-5 py-3.5">Owner</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Products</th>
                <th className="px-5 py-3.5">Rating</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[13px] text-on-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading sellers...</span>
                    </span>
                  </td>
                </tr>
              ) : filteredSellers.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    {sellers.length === 0
                      ? "No sellers have registered yet."
                      : "No sellers found for this filter."}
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
                        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden bg-primary text-[12px] font-semibold text-on-primary">
                          {seller.logoUrl ? (
                            <Image
                              src={seller.logoUrl}
                              alt={seller.name}
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            seller.initials
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-semibold text-primary">
                              {seller.name}
                            </p>
                            {seller.isOfficial && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-accent-container px-1.5 py-0.5 text-[10px] font-semibold text-on-accent-container">
                                <BadgeCheck className="h-3 w-3 text-accent" aria-hidden="true" />
                                <span>Official · 0%</span>
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[12px] text-on-surface-muted">
                            {seller.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex flex-col">
                        <span className="font-medium text-primary">
                          {seller.ownerName}
                        </span>
                        <span className="text-[11px] text-on-surface-muted">
                          {seller.ownerVerified
                            ? "Email verified"
                            : "Email unverified"}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[seller.status]}`}
                        >
                          {STATUS_LABELS[seller.status]}
                        </span>
                        {seller.isPaused && (
                          <span className="bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-on-surface-muted">
                            Paused
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-3.5 text-on-surface tabular-nums">
                      {seller.productCount}
                    </td>

                    <td className="px-5 py-3.5 tabular-nums">
                      {seller.rating <= 0 ? (
                        <span className="text-on-surface-muted">—</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-primary">
                          <Star
                            className="h-3.5 w-3.5 fill-accent text-accent"
                            aria-hidden="true"
                          />
                          <span>{seller.rating.toFixed(1)}</span>
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-3.5 text-[12px] text-on-surface-muted tabular-nums">
                      {formatDate(seller.joinedAt)}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {seller.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={updatingId === seller.id}
                            onClick={() =>
                              void updateStatus(seller.id, "APPROVED")
                            }
                            aria-label={`Approve ${seller.name}`}
                            title="Approve seller"
                            className="inline-flex h-8 cursor-pointer items-center gap-1 bg-success px-2.5 text-[11px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                          >
                            {updatingId === seller.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            <span>Approve</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setPendingAction(null);
                            setReasonInput("");
                            setSelectedId(seller.id);
                          }}
                          aria-label={`View ${seller.name}`}
                          title="Review details"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
                        >
                          <Eye
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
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

      {/* Seller Details & Review Modal */}
      {selectedSeller && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedSeller.name}
          onClick={closeModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden bg-primary text-[15px] font-semibold text-on-primary">
                  {selectedSeller.logoUrl ? (
                    <Image
                      src={selectedSeller.logoUrl}
                      alt={selectedSeller.name}
                      fill
                      unoptimized
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : (
                    selectedSeller.initials
                  )}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                      {selectedSeller.name}
                    </h2>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${STATUS_BADGE_CLASSES[selectedSeller.status]}`}
                    >
                      {STATUS_LABELS[selectedSeller.status]}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    {selectedSeller.ownerName} &middot; Joined{" "}
                    {formatDate(selectedSeller.joinedAt)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-border text-on-surface-muted transition-colors hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
              {/* KPI Strip */}
              <div className="grid grid-cols-3 divide-x divide-border border border-border bg-background tabular-nums">
                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Products
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selectedSeller.productCount}
                  </p>
                </div>
                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Rating
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selectedSeller.rating > 0
                      ? `${selectedSeller.rating.toFixed(1)} ★`
                      : "—"}
                  </p>
                </div>
                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Email Status
                  </p>
                  <p
                    className={`mt-1 text-[13px] font-semibold ${
                      selectedSeller.ownerVerified
                        ? "text-success-text"
                        : "text-on-accent-container"
                    }`}
                  >
                    {selectedSeller.ownerVerified ? "Verified" : "Unverified"}
                  </p>
                </div>
              </div>

              {selectedSeller.rejectionReason && (
                <div className="border border-error/25 bg-error-container px-4 py-3 text-[13px] text-error-text">
                  <span className="font-semibold">Previous reason:</span>{" "}
                  {selectedSeller.rejectionReason}
                </div>
              )}

              {/* Store Contact Details */}
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 border-b border-border pb-5 text-[13px] sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="break-all font-medium text-primary">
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
                    {selectedSeller.businessHours ? (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {selectedSeller.businessHours
                        ? "Business Hours"
                        : "Store Slug"}
                    </span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedSeller.businessHours || selectedSeller.slug}
                  </dd>
                </div>
              </dl>

              {/* Products Summary */}
              <div className="flex flex-col gap-2.5">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
                  Store Products
                </h3>
                {selectedSeller.topProducts.length === 0 ? (
                  <p className="border border-border bg-background px-4 py-4 text-[13px] text-on-surface-muted">
                    No products listed yet.
                  </p>
                ) : (
                  <div className="overflow-hidden border border-border">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                        <tr>
                          <th className="px-4 py-2.5">Product</th>
                          <th className="px-3 py-2.5 text-center">Stock</th>
                          <th className="px-4 py-2.5 text-right">Sold</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {selectedSeller.topProducts.map((prod) => (
                          <tr key={prod.id}>
                            <td className="px-4 py-2.5 font-medium text-primary">
                              {prod.title}
                            </td>
                            <td className="px-3 py-2.5 text-center text-on-surface-muted">
                              {prod.stock}
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold text-primary">
                              {prod.sold}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Optional Reason Box for Reject / Suspend */}
              {pendingAction && (
                <div className="flex flex-col gap-2.5 border border-error/30 bg-error-container/60 p-4">
                  <p className="text-[12px] font-semibold text-error-text">
                    {pendingAction === "REJECTED"
                      ? "Reason for rejection (optional — sent via email):"
                      : "Reason for suspension (optional — sent via email):"}
                  </p>
                  <input
                    type="text"
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    placeholder="e.g. Please provide a valid business address and phone number."
                    className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-error focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={updatingId === selectedSeller.id}
                      onClick={() => {
                        setPendingAction(null);
                        setReasonInput("");
                      }}
                      className="h-8 cursor-pointer border border-border-strong bg-surface px-3 text-[12px] font-medium text-primary"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === selectedSeller.id}
                      onClick={() =>
                        void updateStatus(
                          selectedSeller.id,
                          pendingAction,
                          reasonInput
                        )
                      }
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-error px-3 text-[12px] font-semibold text-on-primary disabled:opacity-60"
                    >
                      {updatingId === selectedSeller.id && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      <span>
                        Confirm{" "}
                        {pendingAction === "REJECTED" ? "Reject" : "Suspend"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Pinned Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                {selectedSeller.status !== "APPROVED" && (
                  <button
                    type="button"
                    disabled={updatingId === selectedSeller.id}
                    onClick={() =>
                      void updateStatus(selectedSeller.id, "APPROVED")
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-success px-4 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {updatingId === selectedSeller.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Approve</span>
                  </button>
                )}

                {selectedSeller.status === "PENDING" && !pendingAction && (
                  <button
                    type="button"
                    disabled={updatingId === selectedSeller.id}
                    onClick={() => {
                      setPendingAction("REJECTED");
                      setReasonInput("");
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-error px-4 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                )}

                {selectedSeller.status === "APPROVED" && !pendingAction && (
                  <button
                    type="button"
                    disabled={updatingId === selectedSeller.id}
                    onClick={() => {
                      setPendingAction("SUSPENDED");
                      setReasonInput("");
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-error/40 bg-error-container px-4 text-[12px] font-semibold text-error-text hover:border-error disabled:opacity-60"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Suspend</span>
                  </button>
                )}

                {!pendingAction && (
                  <button
                    type="button"
                    disabled={updatingId === selectedSeller.id}
                    onClick={() => void toggleOfficial(selectedSeller)}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 border px-3.5 text-[12px] font-semibold transition-colors disabled:opacity-60 ${
                      selectedSeller.isOfficial
                        ? "border-accent bg-accent-container text-on-accent-container hover:opacity-90"
                        : "border-border-strong bg-surface text-primary hover:border-accent"
                    }`}
                  >
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {selectedSeller.isOfficial
                        ? "Remove Official"
                        : "Mark as Official (0% Fee)"}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeModal}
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
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : "border-error/20 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.tone === "success" ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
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
