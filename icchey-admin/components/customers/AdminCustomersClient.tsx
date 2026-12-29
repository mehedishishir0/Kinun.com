"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  Eye,
  Loader2,
  Lock,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Unlock,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

type ApiCustomerStatus = "ACTIVE" | "BLOCKED";

interface ApiAdminCustomer {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  initials: string;
  avatarUrl: string | null;
  email: string;
  phone: string;
  isVerified: boolean;
  isActive: boolean;
  status: ApiCustomerStatus;
  isLocked: boolean;
  lockedUntil: string | null;
  failedLoginAttempts: number;
  joinedAt: string;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrders: number;
  totalSpent: number;
}

const STATUS_TABS: ("ALL" | ApiCustomerStatus)[] = ["ALL", "ACTIVE", "BLOCKED"];

const STATUS_LABELS: Record<"ALL" | ApiCustomerStatus, string> = {
  ALL: "All",
  ACTIVE: "Active",
  BLOCKED: "Blocked",
};

const CUSTOMER_BADGE: Record<ApiCustomerStatus, string> = {
  ACTIVE: "bg-success-container text-success-text",
  BLOCKED: "bg-error-container text-error-text",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AdminCustomersClient() {
  const [customers, setCustomers] = useState<ApiAdminCustomer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"ALL" | ApiCustomerStatus>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadCustomers = useCallback(async () => {
    try {
      const data = await apiRequest<{ customers: ApiAdminCustomer[] }>(
        "/admin/customers",
        { method: "GET" }
      );
      return { customers: data.customers ?? [], error: null as string | null };
    } catch (err) {
      return {
        customers: [] as ApiAdminCustomer[],
        error:
          err instanceof ApiError ? err.message : "Could not load customers.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadCustomers();
      if (!active) return;
      setCustomers(result.customers);
      setLoadError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadCustomers]);

  const handleRetry = async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await loadCustomers();
    setCustomers(result.customers);
    setLoadError(result.error);
    setIsLoading(false);
  };

  const filteredCustomers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return customers.filter((customer) => {
      if (activeTab !== "ALL" && customer.status !== activeTab) return false;
      if (needle) {
        const hay =
          `${customer.name} ${customer.email} ${customer.phone}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [customers, activeTab, query]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) ?? null,
    [customers, selectedId]
  );

  const toggleBlock = async (customer: ApiAdminCustomer) => {
    const nextIsActive = !customer.isActive;
    setBusyId(customer.id);
    try {
      const data = await apiRequest<{ customer: ApiAdminCustomer }>(
        `/admin/customers/${customer.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: nextIsActive }),
        }
      );
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? data.customer : c))
      );
      notify(
        "success",
        nextIsActive
          ? `${customer.name} has been unblocked.`
          : `${customer.name} has been blocked and signed out.`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not update customer status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlock = async (customer: ApiAdminCustomer) => {
    setBusyId(customer.id);
    try {
      const data = await apiRequest<{ customer: ApiAdminCustomer }>(
        `/admin/customers/${customer.id}/unlock`,
        { method: "PATCH" }
      );
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? data.customer : c))
      );
      notify("success", `${customer.name}'s account lock has been removed.`);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not unlock customer."
      );
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = customers.filter((c) => c.isActive).length;
  const blockedCount = customers.length - activeCount;

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Customers
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {customers.length}
        </span>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Total Customers
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {customers.length}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Active
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-success-text tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Blocked
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-error-text tabular-nums">
            {blockedCount}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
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
                {STATUS_LABELS[tab]}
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
            placeholder="Search name, email, phone..."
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

      {/* Customers Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5 text-center">Orders</th>
                <th className="px-5 py-3.5">Total Spent</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5">Status</th>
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
                      <span>Loading customers...</span>
                    </span>
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    {customers.length === 0
                      ? "No customers have registered yet."
                      : "No customers found for this filter."}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => {
                  const isBusy = busyId === customer.id;
                  return (
                    <tr
                      key={customer.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden bg-primary text-[12px] font-semibold text-on-primary">
                            {customer.avatarUrl ? (
                              <Image
                                src={customer.avatarUrl}
                                alt={customer.name}
                                fill
                                unoptimized
                                sizes="40px"
                                className="object-cover"
                              />
                            ) : (
                              customer.initials
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-primary">
                              {customer.name}
                            </p>
                            <p className="truncate text-[12px] text-on-surface-muted">
                              {customer.email}
                              {!customer.isVerified ? " · Unverified" : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-on-surface tabular-nums">
                        {customer.phone}
                      </td>

                      <td className="px-5 py-3.5 text-center font-medium text-primary tabular-nums">
                        {customer.totalOrders}
                      </td>

                      <td className="px-5 py-3.5 font-semibold text-primary tabular-nums">
                        {formatTaka(customer.totalSpent)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-[12px] text-on-surface-muted tabular-nums">
                        {formatDate(customer.joinedAt)}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${CUSTOMER_BADGE[customer.status]}`}
                          >
                            {STATUS_LABELS[customer.status]}
                          </span>
                          {customer.isLocked && (
                            <span className="inline-flex items-center gap-1 bg-accent-container px-2 py-0.5 text-[10px] font-semibold leading-[14px] text-on-accent-container">
                              <Lock className="h-3 w-3" />
                              <span>Locked</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {customer.isLocked && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUnlock(customer)}
                              aria-label={`Unlock ${customer.name}`}
                              title="Unlock temporary login lock"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-accent/50 bg-accent-container text-on-accent-container transition-colors hover:border-primary disabled:opacity-50"
                            >
                              <Unlock className="h-3.5 w-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void toggleBlock(customer)}
                            aria-label={
                              customer.isActive
                                ? `Block ${customer.name}`
                                : `Unblock ${customer.name}`
                            }
                            title={customer.isActive ? "Block" : "Unblock"}
                            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center border bg-surface transition-colors disabled:opacity-50 ${
                              customer.isActive
                                ? "border-border text-on-surface-muted hover:border-error/40 hover:text-error"
                                : "border-success/40 text-success hover:bg-success-container"
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : customer.isActive ? (
                              <Ban
                                className="h-4 w-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            ) : (
                              <ShieldCheck
                                className="h-4 w-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedId(customer.id)}
                            aria-label={`View ${customer.name}`}
                            title="View details"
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedCustomer.name}
          onClick={() => setSelectedId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden bg-primary text-[15px] font-semibold text-on-primary">
                  {selectedCustomer.avatarUrl ? (
                    <Image
                      src={selectedCustomer.avatarUrl}
                      alt={selectedCustomer.name}
                      fill
                      unoptimized
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : (
                    selectedCustomer.initials
                  )}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[18px] font-semibold text-primary">
                      {selectedCustomer.name}
                    </h2>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${CUSTOMER_BADGE[selectedCustomer.status]}`}
                    >
                      {STATUS_LABELS[selectedCustomer.status]}
                    </span>
                    {selectedCustomer.isLocked && (
                      <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-on-accent-container">
                        Locked
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    Joined {formatDate(selectedCustomer.joinedAt)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-border border border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0 tabular-nums">
                <div className="px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Orders
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selectedCustomer.totalOrders}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Confirmed
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-success-text">
                    {selectedCustomer.confirmedOrders}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Cancelled
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-error-text">
                    {selectedCustomer.cancelledOrders}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Spent
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {formatTaka(selectedCustomer.totalSpent)}
                  </p>
                </div>
              </div>

              {/* Contact Info */}
              <dl className="grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="break-all font-medium text-primary">
                    {selectedCustomer.email}
                  </dd>
                  <span
                    className={`text-[11px] ${
                      selectedCustomer.isVerified
                        ? "text-success-text"
                        : "text-on-accent-container"
                    }`}
                  >
                    {selectedCustomer.isVerified ? "Verified" : "Unverified"}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Phone</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selectedCustomer.phone}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Joined</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {formatDate(selectedCustomer.joinedAt)}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Login Lock</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedCustomer.isLocked
                      ? "Temporarily locked (failed logins)"
                      : "Not locked"}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === selectedCustomer.id}
                  onClick={() => void toggleBlock(selectedCustomer)}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 px-4 text-[12px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 ${
                    selectedCustomer.isActive
                      ? "bg-error text-on-primary"
                      : "bg-success text-on-primary"
                  }`}
                >
                  {selectedCustomer.isActive ? (
                    <>
                      <Ban className="h-3.5 w-3.5" />
                      <span>Block Customer</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Unblock Customer</span>
                    </>
                  )}
                </button>

                {selectedCustomer.isLocked && (
                  <button
                    type="button"
                    disabled={busyId === selectedCustomer.id}
                    onClick={() => void handleUnlock(selectedCustomer)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-4 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-60"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Unlock Login</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary hover:border-primary"
              >
                Close
              </button>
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
