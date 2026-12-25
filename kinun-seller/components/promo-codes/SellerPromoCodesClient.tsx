"use client";

import { useState, type FormEvent } from "react";
import { Check, ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { formatTaka } from "@/lib/format";

type DiscountType = "percent" | "fixed";
type PromoStatus = "Active" | "Paused";

interface SellerPromoCode {
  id: string;
  code: string;
  discountType: DiscountType;
  value: number;
  productLabel: string;
  minOrder: number;
  used: number;
  limit: number;
  expiresAt: string;
  status: PromoStatus;
}

const INITIAL_PROMOS: SellerPromoCode[] = [
  {
    id: "sp-1",
    code: "AUDIO10",
    discountType: "percent",
    value: 10,
    productLabel: "Studio Wireless ANC Headphones",
    minOrder: 5000,
    used: 24,
    limit: 100,
    expiresAt: "Jan 25, 2027",
    status: "Active",
  },
  {
    id: "sp-2",
    code: "NORDIC300",
    discountType: "fixed",
    value: 300,
    productLabel: "All My Products",
    minOrder: 2500,
    used: 12,
    limit: 50,
    expiresAt: "Jan 10, 2027",
    status: "Active",
  },
];

export function SellerPromoCodesClient() {
  const { products } = useSellerProducts();
  const [promos, setPromos] = useState<SellerPromoCode[]>(INITIAL_PROMOS);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percent");
  const [value, setValue] = useState("");
  const [productScope, setProductScope] = useState("all");
  const [minOrder, setMinOrder] = useState("");
  const [limit, setLimit] = useState("50");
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
    setProductScope("all");
    setMinOrder("");
    setLimit("50");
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
    if (valNum <= 0) {
      notify("error", "Enter a valid discount value.");
      return;
    }

    const selectedProduct = products.find((p) => p.id === productScope);
    const productLabel = selectedProduct
      ? selectedProduct.title
      : "All My Products";

    const formattedExpiry = expiresAt
      ? new Date(expiresAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "No expiry";

    const next: SellerPromoCode = {
      id: `sp-${Date.now()}`,
      code: cleanCode,
      discountType,
      value: valNum,
      productLabel,
      minOrder: Number.parseFloat(minOrder) || 0,
      used: 0,
      limit: Number.parseInt(limit, 10) || 50,
      expiresAt: formattedExpiry,
      status: "Active",
    };

    setPromos((prev) => [next, ...prev]);
    resetForm();
    setIsFormOpen(false);
    notify("success", `${cleanCode} created.`);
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
          <h2 className="border-b border-border pb-3 text-[15px] font-semibold text-primary">
            New Product Promo Code
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-code"
                className="text-[13px] font-medium text-primary"
              >
                Code
              </label>
              <input
                id="seller-promo-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. SAVE15"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] font-semibold uppercase tracking-[0.04em] focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-product"
                className="text-[13px] font-medium text-primary"
              >
                Apply To Product
              </label>
              <div className="relative">
                <select
                  id="seller-promo-product"
                  value={productScope}
                  onChange={(e) => setProductScope(e.target.value)}
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="all">All My Products</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-type"
                className="text-[13px] font-medium text-primary"
              >
                Discount Type
              </label>
              <div className="relative">
                <select
                  id="seller-promo-type"
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (৳)</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-val"
                className="text-[13px] font-medium text-primary"
              >
                {discountType === "percent" ? "Percentage (%)" : "Amount (৳)"}
              </label>
              <input
                id="seller-promo-val"
                type="number"
                min={1}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={discountType === "percent" ? "10" : "300"}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-min"
                className="text-[13px] font-medium text-primary"
              >
                Min Order (৳)
              </label>
              <input
                id="seller-promo-min"
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="0"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-limit"
                className="text-[13px] font-medium text-primary"
              >
                Usage Limit
              </label>
              <input
                id="seller-promo-limit"
                type="number"
                min={1}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-expiry"
                className="text-[13px] font-medium text-primary"
              >
                Expiry Date
              </label>
              <input
                id="seller-promo-expiry"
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
                <th className="px-5 py-3.5">Applies To</th>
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
                    {promo.discountType === "percent"
                      ? `${promo.value}% Off`
                      : `${formatTaka(promo.value)} Off`}
                  </td>
                  <td className="px-5 py-4">
                    <span className="max-w-[220px] truncate block text-on-surface-muted">
                      {promo.productLabel}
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
