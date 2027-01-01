"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Eye,
  Mail,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  ShoppingCart,
  Users,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { AbandonedCartsPanel } from "./AbandonedCartsPanel";
import { IncompleteCheckoutsPanel } from "./IncompleteCheckoutsPanel";
import { SearchAnalyticsPanel } from "./SearchAnalyticsPanel";

interface MostViewedProductItem {
  id: string;
  slug: string;
  title: string;
  image: string | null;
  storeName: string;
  price: number;
  stock: number;
  soldCount: number;
  viewCount: number;
  interestedCustomers: number;
}

interface InterestedCustomerItem {
  id: string;
  userId: string;
  customerName: string;
  customerFirstName: string;
  customerEmail: string;
  customerInitials: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  productImage: string | null;
  price: number;
  viewCount: number;
  lastViewedAt: string;
  lastFollowUpAt: string | null;
  hasOrdered: boolean;
  canFollowUp: boolean;
}

type ActiveTab =
  | "products"
  | "customers"
  | "abandoned"
  | "incomplete"
  | "searches";
type FollowUpChannel = "BOTH" | "EMAIL" | "IN_APP";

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

function buildTemplates(productTitle: string) {
  return [
    {
      id: "reminder",
      label: "Friendly Reminder",
      text: `Still thinking about ${productTitle}? It is available right now and ready to ship to your doorstep. Let us know if you have any questions!`,
    },
    {
      id: "stock",
      label: "Limited Stock",
      text: `${productTitle} is getting a lot of attention right now and stock is moving fast. Complete your order while it is still available.`,
    },
    {
      id: "offer",
      label: "Special Offer",
      text: `We have a special offer on ${productTitle} just for you. Use the promo code below at checkout to save on your order!`,
    },
  ];
}

export function AdminInsightsClient() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("products");
  const [products, setProducts] = useState<MostViewedProductItem[]>([]);
  const [customers, setCustomers] = useState<InterestedCustomerItem[]>([]);
  const [minViews, setMinViews] = useState<number>(1);
  const [hideOrdered, setHideOrdered] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [selected, setSelected] = useState<InterestedCustomerItem | null>(null);
  const [channel, setChannel] = useState<FollowUpChannel>("BOTH");
  const [message, setMessage] = useState<string>("");
  const [promoCode, setPromoCode] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((curr) => (curr === text ? null : curr));
    }, 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, custRes] = await Promise.all([
        apiRequest<{ products: MostViewedProductItem[] }>(
          "/admin/insights/products?limit=40"
        ),
        apiRequest<{ customers: InterestedCustomerItem[] }>(
          `/admin/insights/customers?minViews=${minViews}&hideOrdered=${hideOrdered}&limit=60`
        ),
      ]);
      setProducts(prodRes.products ?? []);
      setCustomers(custRes.customers ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load insights."
      );
    } finally {
      setLoading(false);
    }
  }, [hideOrdered, minViews]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openFollowUpModal = (item: InterestedCustomerItem) => {
    const templates = buildTemplates(item.productTitle);
    setSelected(item);
    setChannel("BOTH");
    setMessage(templates[0].text);
    setPromoCode("");
    setModalError(null);
  };

  const handleSendFollowUp = async () => {
    if (!selected) return;
    if (message.trim().length < 10) {
      setModalError("Please write at least 10 characters.");
      return;
    }

    setSending(true);
    setModalError(null);
    try {
      const res = await apiRequest<{
        sentEmail: boolean;
        sentInApp: boolean;
        lastFollowUpAt: string;
      }>("/admin/insights/follow-up", {
        method: "POST",
        body: JSON.stringify({
          userId: selected.userId,
          productId: selected.productId,
          channel,
          message: message.trim(),
          promoCode: promoCode.trim() || undefined,
        }),
      });

      setCustomers((prev) =>
        prev.map((row) =>
          row.id === selected.id
            ? {
                ...row,
                lastFollowUpAt: res.lastFollowUpAt,
                canFollowUp: false,
              }
            : row
        )
      );

      const deliveredVia =
        res.sentEmail && res.sentInApp
          ? "email & in-app notification"
          : res.sentEmail
            ? "email"
            : "in-app notification";

      showToast(`Follow-up sent to ${selected.customerName} via ${deliveredVia}.`);
      setSelected(null);
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : "Failed to send follow-up."
      );
    } finally {
      setSending(false);
    }
  };

  const totalViews = products.reduce((sum, p) => sum + p.viewCount, 0);
  const totalTrackedCustomers = products.reduce(
    (sum, p) => sum + p.interestedCustomers,
    0
  );
  const hasActiveCustomerFilter = hideOrdered || minViews > 1;

  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 border border-success bg-success-container px-4 py-2.5 text-[13px] font-medium text-success-text shadow-card-hover">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
            Product Insights
          </h1>
          <p className="text-[13px] text-on-surface-muted">
            See which products get the most visits and follow up with interested
            customers via email and app notification.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex h-9 w-fit cursor-pointer items-center gap-1.5 border border-border bg-surface px-3.5 text-[13px] font-medium text-primary transition-colors hover:border-primary disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="border border-border bg-surface p-4 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Total Product Views
          </span>
          <p className="mt-1 text-[22px] font-semibold text-primary tabular-nums">
            {new Intl.NumberFormat("en-IN").format(totalViews)}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Tracked Products
          </span>
          <p className="mt-1 text-[22px] font-semibold text-primary tabular-nums">
            {products.filter((p) => p.viewCount > 0).length}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
            Interested Leads
          </span>
          <p className="mt-1 text-[22px] font-semibold text-primary tabular-nums">
            {customers.filter((c) => !c.hasOrdered).length}
          </p>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 border px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === "products"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Most Viewed
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 border px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === "customers"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Interested Customers
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("abandoned")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 border px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === "abandoned"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            Abandoned Carts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("incomplete")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 border px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === "incomplete"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            Incomplete Checkouts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("searches")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 border px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === "searches"
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-surface text-on-surface hover:border-primary"
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search Demand
          </button>
        </div>

        {activeTab === "customers" && (
          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <label className="flex items-center gap-1.5 text-on-surface-muted">
              Min views:
              <select
                value={minViews}
                onChange={(e) => setMinViews(Number(e.target.value))}
                className="h-8 border border-border bg-surface px-2 text-[12px] text-primary focus:border-primary focus:outline-none"
              >
                <option value={1}>1+</option>
                <option value={2}>2+</option>
                <option value={3}>3+</option>
                <option value={5}>5+</option>
              </select>
            </label>

            <label className="flex cursor-pointer items-center gap-1.5 text-on-surface-muted">
              <input
                type="checkbox"
                checked={hideOrdered}
                onChange={(e) => setHideOrdered(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              Hide already ordered
            </label>
          </div>
        )}
      </div>

      {error && (
        <div className="border border-error bg-error-container px-4 py-3 text-[13px] text-error-text">
          {error}
        </div>
      )}

      {/* Secondary Growth & Recovery Panels */}
      {activeTab === "abandoned" && (
        <AbandonedCartsPanel onToast={showToast} />
      )}
      {activeTab === "incomplete" && (
        <IncompleteCheckoutsPanel onToast={showToast} />
      )}
      {activeTab === "searches" && (
        <SearchAnalyticsPanel onToast={showToast} />
      )}

      {/* Table Area (Products & Interested Customers) */}
      {(activeTab === "products" || activeTab === "customers") && (
      <div className="overflow-x-auto border border-border bg-surface shadow-card">
        {loading ? (
          <div className="p-10 text-center text-[13px] text-on-surface-muted">
            Loading insights...
          </div>
        ) : activeTab === "products" ? (
          products.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-on-surface-muted">
              No product data available yet.
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Views</th>
                  <th className="px-4 py-3 text-right">Customers</th>
                  <th className="px-4 py-3 text-right">Sold</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className="transition-colors hover:bg-surface-subtle/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden border border-border bg-surface-subtle">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.title}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <span className="line-clamp-1 max-w-[260px] font-medium text-primary">
                          {product.title}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-on-surface-muted">
                      {product.storeName}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-primary tabular-nums">
                      {formatTaka(product.price)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-primary tabular-nums">
                      {product.viewCount}
                    </td>
                    <td className="px-4 py-3 text-right text-on-surface-muted tabular-nums">
                      {product.interestedCustomers}
                    </td>
                    <td className="px-4 py-3 text-right text-on-surface-muted tabular-nums">
                      {product.soldCount}
                    </td>
                    <td className="px-4 py-3 text-right text-on-surface-muted tabular-nums">
                      {product.stock}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : customers.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center text-[13px] text-on-surface-muted">
            {totalTrackedCustomers > 0 && hasActiveCustomerFilter ? (
              <>
                <p>
                  No customers match the current filter.{" "}
                  {hideOrdered && minViews > 1
                    ? "Customers who already ordered or have fewer views are currently hidden."
                    : hideOrdered
                      ? "Customers who already ordered these products are currently hidden."
                      : `Only customers with ${minViews}+ views are currently shown.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setHideOrdered(false);
                    setMinViews(1);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center border border-border bg-surface px-3 text-[12px] font-medium text-primary transition-colors hover:border-primary"
                >
                  Show all tracked customers
                </button>
              </>
            ) : (
              <p>
                No logged-in customer product views yet. Views appear here once
                customers stay on a product page for a few seconds.
              </p>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3 text-right">Views</th>
                <th className="px-4 py-3">Last Seen</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-surface-subtle/60"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                        {row.customerInitials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-primary">
                          {row.customerName}
                        </p>
                        <p className="truncate text-[12px] text-on-surface-muted">
                          {row.customerEmail}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 shrink-0 overflow-hidden border border-border bg-surface-subtle">
                        {row.productImage ? (
                          <img
                            src={row.productImage}
                            alt={row.productTitle}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-1 max-w-[220px] font-medium text-primary">
                          {row.productTitle}
                        </p>
                        <p className="text-[12px] text-on-surface-muted tabular-nums">
                          {formatTaka(row.price)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className="inline-flex border border-accent/50 bg-accent-container px-2 py-0.5 text-[12px] font-semibold text-primary">
                      {row.viewCount}×
                    </span>
                  </td>
                  <td className="px-4 py-3 text-on-surface-muted tabular-nums">
                    {formatRelativeTime(row.lastViewedAt)}
                  </td>
                  <td className="px-4 py-3">
                    {row.hasOrdered ? (
                      <span className="inline-flex border border-success/30 bg-success-container px-2 py-0.5 text-[11px] font-medium text-success-text">
                        Ordered
                      </span>
                    ) : row.lastFollowUpAt ? (
                      <span className="text-[12px] text-on-surface-muted">
                        Sent {formatRelativeTime(row.lastFollowUpAt)}
                      </span>
                    ) : (
                      <span className="text-[12px] text-on-surface-muted">
                        Not contacted
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openFollowUpModal(row)}
                      disabled={!row.canFollowUp}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-[12px] font-medium text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-on-surface-muted"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      {row.canFollowUp ? "Follow Up" : "Sent (24h)"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      )}

      {/* Follow-Up Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="followup-modal-title"
        >
          <div className="w-full max-w-lg border border-border bg-surface shadow-card-hover">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2
                  id="followup-modal-title"
                  className="text-[16px] font-semibold text-primary"
                >
                  Send Follow-Up
                </h2>
                <p className="mt-0.5 text-[12px] text-on-surface-muted">
                  To {selected.customerName} ({selected.customerEmail})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-4 p-5">
              {/* Product summary */}
              <div className="flex items-center gap-3 border border-border bg-surface-subtle p-2.5">
                <div className="h-11 w-11 shrink-0 overflow-hidden border border-border bg-surface">
                  {selected.productImage ? (
                    <img
                      src={selected.productImage}
                      alt={selected.productTitle}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-primary">
                    {selected.productTitle}
                  </p>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    {formatTaka(selected.price)} · Viewed {selected.viewCount}×
                  </p>
                </div>
              </div>

              {/* Delivery Channel */}
              <div>
                <span className="text-[12px] font-semibold text-primary">
                  Send via
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: "BOTH", label: "Email + App", icon: Send },
                      { key: "EMAIL", label: "Email Only", icon: Mail },
                      { key: "IN_APP", label: "App Only", icon: Bell },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = channel === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setChannel(opt.key)}
                        className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 border text-[12px] font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-on-primary"
                            : "border-border bg-surface text-on-surface hover:border-primary"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Templates */}
              <div>
                <span className="text-[12px] font-semibold text-primary">
                  Quick Templates
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {buildTemplates(selected.productTitle).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setMessage(tpl.text)}
                      className="cursor-pointer border border-border bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:border-accent"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message */}
              <div>
                <label
                  htmlFor="followup-message"
                  className="text-[12px] font-semibold text-primary"
                >
                  Message
                </label>
                <textarea
                  id="followup-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={800}
                  className="mt-1.5 w-full resize-none border border-border bg-surface p-2.5 text-[13px] leading-5 text-on-surface focus:border-primary focus:outline-none"
                  placeholder="Write a polite, helpful promotional message..."
                />
              </div>

              {/* Optional Promo Code */}
              <div>
                <label
                  htmlFor="followup-promo"
                  className="text-[12px] font-semibold text-primary"
                >
                  Promo Code{" "}
                  <span className="font-normal text-on-surface-muted">
                    (Optional)
                  </span>
                </label>
                <input
                  id="followup-promo"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  maxLength={40}
                  placeholder="e.g. SAVE10"
                  className="mt-1.5 h-9 w-full border border-border bg-surface px-3 text-[13px] text-primary focus:border-primary focus:outline-none"
                />
              </div>

              {modalError && (
                <p className="border border-error bg-error-container px-3 py-2 text-[12px] text-error-text">
                  {modalError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                disabled={sending}
                className="h-9 cursor-pointer border border-border bg-surface px-4 text-[13px] font-medium text-on-surface hover:border-primary disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSendFollowUp()}
                disabled={sending}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {sending ? "Sending..." : "Send Follow-Up"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
