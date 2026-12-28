"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  Calendar,
  Check,
  Eye,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { INITIAL_ADMIN_CUSTOMERS } from "@/data/customers";
import { formatTaka } from "@/lib/format";
import type {
  AdminCustomer,
  AdminCustomerStatus,
  AdminOrderStatus,
} from "@/types/admin";

const STATUS_TABS: ("All" | AdminCustomerStatus)[] = [
  "All",
  "Active",
  "Blocked",
];

const CUSTOMER_BADGE: Record<AdminCustomerStatus, string> = {
  Active: "bg-success-container text-success-text",
  Blocked: "bg-error-container text-error-text",
};

const ORDER_BADGE: Record<AdminOrderStatus, string> = {
  Pending: "bg-surface-subtle text-on-surface-muted border border-border",
  Processing: "bg-primary-container text-primary",
  "Handed to Delivery": "bg-accent-container text-on-accent-container",
  Completed: "bg-success-container text-success-text",
  Cancelled: "bg-error-container text-error-text",
};

export function AdminCustomersClient() {
  const [customers, setCustomers] = useState<AdminCustomer[]>(
    INITIAL_ADMIN_CUSTOMERS
  );
  const [activeTab, setActiveTab] = useState<"All" | AdminCustomerStatus>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return customers.filter((customer) => {
      if (activeTab !== "All" && customer.status !== activeTab) return false;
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

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const toggleBlock = (id: string) => {
    const target = customers.find((c) => c.id === id);
    if (!target) return;
    const nextStatus: AdminCustomerStatus =
      target.status === "Active" ? "Blocked" : "Active";

    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c))
    );
    notify(
      nextStatus === "Blocked"
        ? `${target.name} has been blocked.`
        : `${target.name} has been unblocked.`
    );
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Customers
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {customers.length}
        </span>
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
            placeholder="Search name, email, phone..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Customers Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5 text-center">Orders</th>
                <th className="px-5 py-3.5 text-center">Confirmed</th>
                <th className="px-5 py-3.5 text-center">Cancelled</th>
                <th className="px-5 py-3.5">Total Spent</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No customers found.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="transition-colors hover:bg-surface-subtle/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                          {customer.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-primary">
                            {customer.name}
                          </p>
                          <p className="truncate text-[12px] text-on-surface-muted">
                            {customer.email}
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

                    <td className="px-5 py-3.5 text-center font-medium text-success-text tabular-nums">
                      {customer.confirmedOrders}
                    </td>

                    <td className="px-5 py-3.5 text-center font-medium text-error-text tabular-nums">
                      {customer.cancelledOrders}
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-primary tabular-nums">
                      {formatTaka(customer.totalSpent)}
                    </td>

                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${CUSTOMER_BADGE[customer.status]}`}
                      >
                        {customer.status}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleBlock(customer.id)}
                          aria-label={
                            customer.status === "Active"
                              ? `Block ${customer.name}`
                              : `Unblock ${customer.name}`
                          }
                          title={
                            customer.status === "Active" ? "Block" : "Unblock"
                          }
                          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center border bg-surface transition-colors ${
                            customer.status === "Active"
                              ? "border-border text-on-surface-muted hover:border-error/40 hover:text-error"
                              : "border-success/40 text-success hover:bg-success-container"
                          }`}
                        >
                          {customer.status === "Active" ? (
                            <Ban className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedCustomer.name}
        >
          <div className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden border border-border border-t-2 border-t-primary bg-surface shadow-card-hover">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-primary text-[15px] font-semibold text-on-primary">
                  {selectedCustomer.initials}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[18px] font-semibold leading-6 tracking-[-0.01em] text-primary">
                      {selectedCustomer.name}
                    </h2>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${CUSTOMER_BADGE[selectedCustomer.status]}`}
                    >
                      {selectedCustomer.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    {selectedCustomer.email} &middot; Joined{" "}
                    {selectedCustomer.joinedAt}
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
                    Total Spent
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {formatTaka(selectedCustomer.totalSpent)}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Orders
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-primary">
                    {selectedCustomer.totalOrders}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Confirmed
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-success-text">
                    {selectedCustomer.confirmedOrders}
                  </p>
                </div>

                <div className="px-4 py-3.5 tabular-nums">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Cancelled
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-error-text">
                    {selectedCustomer.cancelledOrders}
                  </p>
                </div>
              </div>

              {/* Essential Info */}
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 border-b border-border pb-5 text-[13px] sm:grid-cols-2">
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
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedCustomer.email}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Address</span>
                  </dt>
                  <dd className="font-medium text-primary">
                    {selectedCustomer.address}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Joined</span>
                  </dt>
                  <dd className="font-medium text-primary tabular-nums">
                    {selectedCustomer.joinedAt}
                  </dd>
                </div>
              </dl>

              {/* Recent Purchases */}
              <div className="flex flex-col gap-2.5">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
                  Recent Purchases
                </h3>
                <div className="overflow-hidden border border-border">
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                      <tr>
                        <th className="px-4 py-2.5">Order</th>
                        <th className="px-3 py-2.5">Product</th>
                        <th className="px-3 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {selectedCustomer.recentOrders.map((order) => (
                        <tr key={order.orderId}>
                          <td className="px-4 py-2.5 font-semibold text-primary">
                            {order.orderId}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-primary">
                              {order.productTitle}
                            </p>
                            <p className="text-[11px] text-on-surface-muted">
                              {order.date}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-primary">
                            {formatTaka(order.total)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-semibold leading-[14px] ${ORDER_BADGE[order.status]}`}
                            >
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Pinned Footer Actions */}
            <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-subtle/50 px-6 py-4">
              <button
                type="button"
                onClick={() => toggleBlock(selectedCustomer.id)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 px-4 text-[12px] font-semibold transition-opacity hover:opacity-90 ${
                  selectedCustomer.status === "Active"
                    ? "bg-error text-on-primary"
                    : "bg-success text-on-primary"
                }`}
              >
                {selectedCustomer.status === "Active" ? (
                  <>
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Block Customer</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unblock Customer</span>
                  </>
                )}
              </button>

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
