"use client";

import { useEffect, useState } from "react";
import { Bell, Mail, RefreshCw, Send, ShoppingCart, X } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

export interface AbandonedCartItemPreview {
  productId: string;
  slug: string;
  title: string;
  image: string | null;
  qty: number;
  unitPrice: number;
}

export interface AbandonedCartSummary {
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  customerInitials: string;
  itemCount: number;
  totalQuantity: number;
  cartTotal: number;
  items: AbandonedCartItemPreview[];
  oldestAt: string;
  lastActivityAt: string;
  lastReminderAt: string | null;
  canRemind: boolean;
}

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

function buildCartTemplates(itemCount: number) {
  const noun = itemCount > 1 ? "items" : "item";
  return [
    {
      id: "gentle",
      label: "Friendly Nudge",
      text: `You left ${itemCount} ${noun} waiting in your Icchey cart. Complete your order now before stock runs out!`,
    },
    {
      id: "discount",
      label: "Offer Discount",
      text: `Still deciding on your cart? Use the promo code below at checkout to enjoy a special discount on your order today.`,
    },
    {
      id: "help",
      label: "Need Help?",
      text: `We noticed you didn't finish checking out your ${itemCount} ${noun}. Let us know via live chat if you have any questions about sizing, delivery, or payment.`,
    },
  ];
}

interface AbandonedCartsPanelProps {
  onToast: (message: string) => void;
}

export function AbandonedCartsPanel({ onToast }: AbandonedCartsPanelProps) {
  const [carts, setCarts] = useState<AbandonedCartSummary[]>([]);
  const [minHours, setMinHours] = useState<number>(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<AbandonedCartSummary | null>(null);
  const [channel, setChannel] = useState<FollowUpChannel>("BOTH");
  const [message, setMessage] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [sending, setSending] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ carts: AbandonedCartSummary[] }>(
          `/admin/insights/abandoned-carts?minHours=${minHours}&limit=60`
        );
        if (!active) return;
        setCarts(res.carts ?? []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load abandoned carts."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [minHours, refreshTick]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleChangeMinHours = (next: number) => {
    setLoading(true);
    setMinHours(next);
  };

  const openModal = (cart: AbandonedCartSummary) => {
    setSelected(cart);
    setChannel("BOTH");
    setMessage(buildCartTemplates(cart.itemCount)[0].text);
    setPromoCode("");
    setModalError(null);
  };

  const handleSend = async () => {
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
        lastReminderAt: string;
      }>("/admin/insights/abandoned-carts/follow-up", {
        method: "POST",
        body: JSON.stringify({
          userId: selected.userId,
          channel,
          message: message.trim(),
          promoCode: promoCode.trim() || undefined,
        }),
      });

      setCarts((prev) =>
        prev.map((row) =>
          row.userId === selected.userId
            ? {
                ...row,
                lastReminderAt: res.lastReminderAt,
                canRemind: false,
              }
            : row
        )
      );

      const via =
        res.sentEmail && res.sentInApp
          ? "email & app notification"
          : res.sentEmail
            ? "email"
            : "app notification";
      onToast(`Cart reminder sent to ${selected.customerName} via ${via}.`);
      setSelected(null);
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : "Failed to send reminder."
      );
    } finally {
      setSending(false);
    }
  };

  const totalValue = carts.reduce((sum, c) => sum + c.cartTotal, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-[12px] text-on-surface-muted">
          <span>
            Recoverable value:{" "}
            <strong className="font-semibold text-primary tabular-nums">
              {formatTaka(totalValue)}
            </strong>
          </span>
          <span>·</span>
          <span className="tabular-nums">{carts.length} active carts</span>
        </div>

        <div className="flex items-center gap-2 text-[12px]">
          <label className="flex items-center gap-1.5 text-on-surface-muted">
            Idle for:
            <select
              value={minHours}
              onChange={(e) => handleChangeMinHours(Number(e.target.value))}
              className="h-8 border border-border bg-surface px-2 text-[12px] text-primary focus:border-primary focus:outline-none"
            >
              <option value={0}>All carts</option>
              <option value={1}>1+ hour</option>
              <option value={6}>6+ hours</option>
              <option value={24}>24+ hours</option>
            </select>
          </label>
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
      </div>

      {error && (
        <div className="border border-error bg-error-container px-4 py-3 text-[13px] text-error-text">
          {error}
        </div>
      )}

      <div className="overflow-x-auto border border-border bg-surface shadow-card">
        {loading ? (
          <div className="p-10 text-center text-[13px] text-on-surface-muted">
            Loading abandoned carts...
          </div>
        ) : carts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-[13px] text-on-surface-muted">
            <ShoppingCart className="h-6 w-6 text-on-surface-muted/60" strokeWidth={1.5} />
            <p>No abandoned carts match this idle time filter.</p>
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Cart Items</th>
                <th className="px-4 py-3 text-right">Value</th>
                <th className="px-4 py-3">Last Active</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carts.map((cart) => (
                <tr
                  key={cart.userId}
                  className="transition-colors hover:bg-surface-subtle/60"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                        {cart.customerInitials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-primary">
                          {cart.customerName}
                        </p>
                        <p className="truncate text-[12px] text-on-surface-muted">
                          {cart.customerEmail}
                        </p>
                        {cart.customerPhone && (
                          <p className="text-[11px] text-on-surface-muted tabular-nums">
                            {cart.customerPhone}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        {cart.items.slice(0, 3).map((item) => (
                          <div
                            key={`${cart.userId}-${item.productId}`}
                            className="h-9 w-9 shrink-0 overflow-hidden border border-border bg-surface-subtle"
                            title={`${item.title} × ${item.qty}`}
                          >
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                        ))}
                        {cart.itemCount > 3 && (
                          <span className="flex h-9 w-9 items-center justify-center border border-border bg-surface-subtle text-[11px] font-semibold text-primary tabular-nums">
                            +{cart.itemCount - 3}
                          </span>
                        )}
                      </div>
                      <p className="line-clamp-1 max-w-[230px] text-[12px] text-on-surface-muted">
                        {cart.items[0]?.title}
                        {cart.itemCount > 1 ? ` + ${cart.itemCount - 1} more` : ""}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <p className="font-semibold text-primary tabular-nums">
                      {formatTaka(cart.cartTotal)}
                    </p>
                    <p className="text-[11px] text-on-surface-muted tabular-nums">
                      {cart.totalQuantity} qty
                    </p>
                  </td>
                  <td className="px-4 py-3 text-on-surface-muted tabular-nums">
                    {formatRelativeTime(cart.lastActivityAt)}
                  </td>
                  <td className="px-4 py-3">
                    {cart.lastReminderAt ? (
                      <span className="text-[12px] text-on-surface-muted">
                        Sent {formatRelativeTime(cart.lastReminderAt)}
                      </span>
                    ) : (
                      <span className="inline-flex border border-accent/50 bg-accent-container px-2 py-0.5 text-[11px] font-medium text-primary">
                        Needs nudge
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openModal(cart)}
                      disabled={!cart.canRemind}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-[12px] font-medium text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-on-surface-muted"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      {cart.canRemind ? "Remind" : "Sent (24h)"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Reminder Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg border border-border bg-surface shadow-card-hover">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-primary">
                  Send Cart Recovery Reminder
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
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between border border-border bg-surface-subtle p-3 text-[13px]">
                <span className="text-on-surface-muted">
                  {selected.itemCount} items ({selected.totalQuantity} qty)
                </span>
                <span className="font-semibold text-primary tabular-nums">
                  {formatTaka(selected.cartTotal)}
                </span>
              </div>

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
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-[12px] font-semibold text-primary">
                  Quick Templates
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {buildCartTemplates(selected.itemCount).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setMessage(tpl.text)}
                      className="cursor-pointer border border-border bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-primary hover:border-accent"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-primary">
                  Message
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={800}
                  className="mt-1.5 w-full resize-none border border-border bg-surface p-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-primary">
                  Promo Code{" "}
                  <span className="font-normal text-on-surface-muted">
                    (Optional)
                  </span>
                </label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  maxLength={40}
                  placeholder="e.g. SAVE5"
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
                className="h-9 cursor-pointer border border-border bg-surface px-4 text-[13px] font-medium text-on-surface hover:border-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={sending}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send Reminder"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
