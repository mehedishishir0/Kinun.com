"use client";

import { useState, type FormEvent } from "react";
import { Check, ChevronDown, Plus, Trash2, X } from "lucide-react";
import { formatTaka } from "@/lib/format";

type DiscountType = "percent" | "fixed" | "freeship";
type PromoStatus = "Active" | "Paused";

interface AdminPromoCode {
  id: string;
  code: string;
  discountType: DiscountType;
  value: number;
  minOrder: number;
  maxDiscount?: number;
  used: number;
  limit: number;
  expiresAt: string;
  status: PromoStatus;
}

const INITIAL_PROMOS: AdminPromoCode[] = [
  {
    id: "ap-1",
    code: "VELOCE10",
    discountType: "percent",
    value: 10,
    minOrder: 2000,
    maxDiscount: 5000,
    used: 342,
    limit: 1000,
    expiresAt: "Jan 31, 2027",
    status: "Active",
  },
  {
    id: "ap-2",
    code: "SAVE500",
    discountType: "fixed",
    value: 500,
    minOrder: 3000,
    used: 184,
    limit: 500,
    expiresAt: "Jan 15, 2027",
    status: "Active",
  },
  {
    id: "ap-3",
    code: "FREESHIP",
    discountType: "freeship",
    value: 0,
    minOrder: 0,
    used: 620,
    limit: 1000,
    expiresAt: "Dec 31, 2026",
    status: "Paused",
  },
];

function formatDiscount(promo: AdminPromoCode): string {
  if (promo.discountType === "freeship") return "Free Delivery";
  if (promo.discountType === "fixed") return `${formatTaka(promo.value)} Off`;
  return promo.maxDiscount
    ? `${promo.value}% (max ${formatTaka(promo.maxDiscount)})`
    : `${promo.value}% Off`;
}

export function AdminPromoCodesClient() {
  const [promos, setPromos] = useState<AdminPromoCode[]>(INITIAL_PROMOS);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percent");
  const [value, setValue] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [limit, setLimit] = useState("100");
  const [expiresAt, setExpiresAt] = useState("");
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 2600);
  };

  const resetForm = () => {
    setCode("");
    setDiscountType("percent");
    setValue("");
    setMinOrder("");
    setMaxDiscount("");
    setLimit("100");
    setExpiresAt("");
  };

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanCode) {
      notify("error", "Enter a promo code.");
      return;
    }
    if (promos.some((p) => p.code === cleanCode)) {
      notify("error", `${cleanCode} already exists.`);
      return;
    }
    const valNum = Number.parseFloat(value) || 0;
    if (discountType !== "freeship" && valNum <= 0) {
      notify("error", "Enter a valid discount value.");
      return;
    }

    const formattedExpiry = expiresAt
      ? new Date(expiresAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "No expiry";

    const next: AdminPromoCode = {
      id: `ap-${Date.now()}`,
      code: cleanCode,
      discountType,
      value: discountType === "freeship" ? 0 : valNum,
      minOrder: Number.parseFloat(minOrder) || 0,
      maxDiscount:
        discountType === "percent"
          ? Number.parseFloat(maxDiscount) || undefined
          : undefined,
      used: 0,
      limit: Number.parseInt(limit, 10) || 100,
      expiresAt: formattedExpiry,
      status: "Active",
    };

    setPromos((prev) => [next, ...prev]);
    resetForm();
    setIsFormOpen(false);
    notify("success", `${cleanCode} added for all products.`);
  };

  const toggleStatus = (id: string) => {
    setPromos((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, status: p.status === "Active" ? "Paused" : "Active" }
          : p
      )
    );
  };

  const deletePromo = (id: string) => {
    setPromos((prev) => prev.filter((p) => p.id !== id));
    notify("success", "Promo code removed.");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Promo Codes
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
            {promos.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsFormOpen((v) => !v)}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          {isFormOpen ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Promo Code</span>
            </>
          )}
        </button>
      </div>

      {/* Add Promo Form */}
      {isFormOpen && (
        <form
          onSubmit={handleAdd}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-[15px] font-semibold text-primary">
              New Global Promo Code
            </h2>
            <span className="bg-primary-container px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              Applies to All Products
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-code"
                className="text-[13px] font-medium text-primary"
              >
                Code
              </label>
              <input
                id="admin-promo-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. WINTER15"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] font-semibold uppercase tracking-[0.04em] focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-type"
                className="text-[13px] font-medium text-primary"
              >
                Discount Type
              </label>
              <div className="relative">
                <select
                  id="admin-promo-type"
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (৳)</option>
                  <option value="freeship">Free Delivery</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            {discountType !== "freeship" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-promo-val"
                  className="text-[13px] font-medium text-primary"
                >
                  {discountType === "percent" ? "Percentage (%)" : "Amount (৳)"}
                </label>
                <input
                  id="admin-promo-val"
                  type="number"
                  min={1}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={discountType === "percent" ? "10" : "500"}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-min"
                className="text-[13px] font-medium text-primary"
              >
                Min Order (৳)
              </label>
              <input
                id="admin-promo-min"
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="0"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            {discountType === "percent" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-promo-max"
                  className="text-[13px] font-medium text-primary"
                >
                  Max Discount (৳)
                </label>
                <input
                  id="admin-promo-max"
                  type="number"
                  min={0}
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="Optional"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-limit"
                className="text-[13px] font-medium text-primary"
              >
                Usage Limit
              </label>
              <input
                id="admin-promo-limit"
                type="number"
                min={1}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-expiry"
                className="text-[13px] font-medium text-primary"
              >
                Expiry Date
              </label>
              <input
                id="admin-promo-expiry"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Save Promo Code</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="h-10 cursor-pointer border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Promo Codes Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Discount</th>
                <th className="px-5 py-3.5">Scope</th>
                <th className="px-5 py-3.5">Min Order</th>
                <th className="px-5 py-3.5">Used</th>
                <th className="px-5 py-3.5">Expiry</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {promos.map((promo) => (
                <tr key={promo.id} className="hover:bg-surface-subtle/40">
                  <td className="px-5 py-4 font-semibold tracking-[0.03em] text-primary">
                    {promo.code}
                  </td>
                  <td className="px-5 py-4 font-medium text-on-surface">
                    {formatDiscount(promo)}
                  </td>
                  <td className="px-5 py-4">
                    <span className="bg-primary-container px-2 py-0.5 text-[11px] font-semibold text-primary">
                      All Products
                    </span>
                  </td>
                  <td className="px-5 py-4 text-on-surface-muted">
                    {promo.minOrder > 0 ? formatTaka(promo.minOrder) : "None"}
                  </td>
                  <td className="px-5 py-4 text-on-surface">
                    {promo.used} / {promo.limit}
                  </td>
                  <td className="px-5 py-4 text-on-surface-muted">
                    {promo.expiresAt}
                  </td>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => toggleStatus(promo.id)}
                      className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] transition-opacity hover:opacity-80 ${
                        promo.status === "Active"
                          ? "bg-success-container text-success-text"
                          : "bg-accent-container text-on-accent-container"
                      }`}
                    >
                      {promo.status}
                    </button>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => deletePromo(promo.id)}
                      aria-label={`Delete ${promo.code}`}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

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
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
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
