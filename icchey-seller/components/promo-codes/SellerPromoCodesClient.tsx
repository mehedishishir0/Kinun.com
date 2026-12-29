"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

type ApiDiscountType = "PERCENT" | "FIXED" | "FREESHIP";
type ApiApplyScope = "ALL_PRODUCTS" | "SPECIFIC_PRODUCTS";
type ApiPromoStatus = "ACTIVE" | "PAUSED";

interface ApiPromoCode {
  id: string;
  code: string;
  discountType: ApiDiscountType;
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  usageLimit: number;
  usedCount: number;
  applyScope: ApiApplyScope;
  products: { id: string; title: string }[];
  expiresAt: string | null;
  status: ApiPromoStatus;
  createdAt: string;
}

function formatDiscount(promo: ApiPromoCode): string {
  if (promo.discountType === "FIXED") return `${formatTaka(promo.value)} Off`;
  if (promo.maxDiscount && promo.maxDiscount > 0) {
    return `${promo.value}% (max ${formatTaka(promo.maxDiscount)})`;
  }
  return `${promo.value}% Off`;
}

function formatExpiry(iso: string | null): string {
  if (!iso) return "No expiry";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function SellerPromoCodesClient() {
  const { products } = useSellerProducts();

  const [promos, setPromos] = useState<ApiPromoCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Form state
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(
    "PERCENT"
  );
  const [value, setValue] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [applyScope, setApplyScope] = useState<ApiApplyScope>("ALL_PRODUCTS");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [usageLimit, setUsageLimit] = useState("50");
  const [expiresAt, setExpiresAt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadPromos = useCallback(async () => {
    try {
      const data = await apiRequest<{ promoCodes: ApiPromoCode[] }>(
        "/seller/promo-codes",
        { method: "GET" }
      );
      return { promoCodes: data.promoCodes ?? [], error: null as string | null };
    } catch (err) {
      return {
        promoCodes: [] as ApiPromoCode[],
        error:
          err instanceof ApiError
            ? err.message
            : "Could not load promo codes.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadPromos();
      if (!active) return;
      setPromos(result.promoCodes);
      setLoadError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadPromos]);

  const handleRetry = async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await loadPromos();
    setPromos(result.promoCodes);
    setLoadError(result.error);
    setIsLoading(false);
  };

  const resetForm = () => {
    setCode("");
    setDiscountType("PERCENT");
    setValue("");
    setMaxDiscount("");
    setApplyScope("ALL_PRODUCTS");
    setSelectedProductIds([]);
    setProductSearch("");
    setMinOrder("");
    setUsageLimit("50");
    setExpiresAt("");
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const toggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanCode) {
      notify("error", "Enter a promo code.");
      return;
    }

    const valNum = Number.parseFloat(value) || 0;
    if (valNum <= 0) {
      notify("error", "Enter a valid discount value.");
      return;
    }
    if (discountType === "PERCENT" && valNum > 100) {
      notify("error", "Percentage discount cannot exceed 100%.");
      return;
    }
    if (
      applyScope === "SPECIFIC_PRODUCTS" &&
      selectedProductIds.length === 0
    ) {
      notify("error", "Select at least one of your products.");
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await apiRequest<{ promoCode: ApiPromoCode }>(
        "/seller/promo-codes",
        {
          method: "POST",
          body: JSON.stringify({
            code: cleanCode,
            discountType,
            value: valNum,
            maxDiscount:
              discountType === "PERCENT" && Number.parseFloat(maxDiscount) > 0
                ? Number.parseFloat(maxDiscount)
                : null,
            minOrder: Number.parseFloat(minOrder) || 0,
            usageLimit: Number.parseInt(usageLimit, 10) || 50,
            applyScope,
            productIds:
              applyScope === "SPECIFIC_PRODUCTS" ? selectedProductIds : [],
            expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          }),
        }
      );

      setPromos((prev) => [data.promoCode, ...prev]);
      resetForm();
      setIsFormOpen(false);
      notify("success", `${data.promoCode.code} created.`);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not create promo code."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (promo: ApiPromoCode) => {
    setBusyId(promo.id);
    try {
      const nextStatus: ApiPromoStatus =
        promo.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
      const data = await apiRequest<{ promoCode: ApiPromoCode }>(
        `/seller/promo-codes/${promo.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setPromos((prev) =>
        prev.map((p) => (p.id === promo.id ? data.promoCode : p))
      );
      notify(
        "success",
        `${promo.code} set to ${nextStatus === "ACTIVE" ? "Active" : "Paused"}.`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update promo code."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (promo: ApiPromoCode) => {
    setBusyId(promo.id);
    try {
      await apiRequest<{ message: string }>(`/seller/promo-codes/${promo.id}`, {
        method: "DELETE",
      });
      setPromos((prev) => prev.filter((p) => p.id !== promo.id));
      notify("success", `${promo.code} removed.`);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete promo code."
      );
    } finally {
      setBusyId(null);
    }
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
          onClick={() => {
            if (isFormOpen) resetForm();
            setIsFormOpen((v) => !v);
          }}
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

      {/* Create Promo Form */}
      {isFormOpen && (
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-[15px] font-semibold text-primary">
              New Store Promo Code
            </h2>
            {/* <span className="bg-accent-container px-2.5 py-0.5 text-[11px] font-semibold text-on-accent-container">
              Only applies to your store products
            </span> */}
          </div>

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
                placeholder="e.g. AUDIO10"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] font-semibold uppercase tracking-[0.04em] focus:border-primary focus:outline-none"
              />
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
                  onChange={(e) =>
                    setDiscountType(e.target.value as "PERCENT" | "FIXED")
                  }
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (৳)</option>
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
                {discountType === "PERCENT" ? "Percentage (%)" : "Amount (৳)"}
              </label>
              <input
                id="seller-promo-val"
                type="number"
                min={1}
                max={discountType === "PERCENT" ? 100 : undefined}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={discountType === "PERCENT" ? "e.g. 10" : "e.g. 300"}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            {discountType === "PERCENT" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="seller-promo-max"
                  className="text-[13px] font-medium text-primary"
                >
                  Max Discount (৳, Optional)
                </label>
                <input
                  id="seller-promo-max"
                  type="number"
                  min={0}
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="e.g. 1500"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-min"
                className="text-[13px] font-medium text-primary"
              >
                Minimum Order (৳)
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
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="seller-promo-expiry"
                className="text-[13px] font-medium text-primary"
              >
                Expiry Date (Optional)
              </label>
              <input
                id="seller-promo-expiry"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Product Scope Selector */}
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <span className="text-[13px] font-semibold text-primary">
              Apply Promo Code To
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setApplyScope("ALL_PRODUCTS")}
                className={`h-9 cursor-pointer border px-4 text-[12px] font-semibold transition-colors ${
                  applyScope === "ALL_PRODUCTS"
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface text-primary hover:border-primary"
                }`}
              >
                All My Products
              </button>
              <button
                type="button"
                onClick={() => setApplyScope("SPECIFIC_PRODUCTS")}
                className={`h-9 cursor-pointer border px-4 text-[12px] font-semibold transition-colors ${
                  applyScope === "SPECIFIC_PRODUCTS"
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface text-primary hover:border-primary"
                }`}
              >
                Specific Product(s)
              </button>
            </div>

            {applyScope === "SPECIFIC_PRODUCTS" && (
              <div className="flex flex-col gap-2.5 border border-border bg-surface-subtle/40 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex h-9 flex-1 items-center border border-border-strong bg-surface px-3 sm:max-w-xs">
                    <Search className="h-3.5 w-3.5 text-on-surface-muted" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search your products..."
                      className="h-full flex-1 bg-transparent px-2 text-[12px] focus:outline-none"
                    />
                  </div>
                  <span className="text-[12px] font-medium text-on-surface-muted tabular-nums">
                    {selectedProductIds.length} selected
                  </span>
                </div>

                {products.length === 0 ? (
                  <p className="py-3 text-[12px] text-on-surface-muted">
                    You have no products yet. Add products first to target
                    individual listings.
                  </p>
                ) : filteredProducts.length === 0 ? (
                  <p className="py-3 text-[12px] text-on-surface-muted">
                    No matching products found.
                  </p>
                ) : (
                  <div className="grid max-h-[210px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                    {filteredProducts.map((product) => {
                      const checked = selectedProductIds.includes(product.id);
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => toggleProductSelection(product.id)}
                          className={`flex cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-left text-[12px] transition-colors ${
                            checked
                              ? "border-primary bg-primary-container/60 text-primary"
                              : "border-border bg-surface text-on-surface hover:border-primary"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-primary">
                              {product.title}
                            </p>
                            <p className="truncate text-[11px] text-on-surface-muted">
                              {product.categoryName}
                            </p>
                          </div>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                              checked
                                ? "border-primary bg-primary text-on-primary"
                                : "border-border-strong bg-surface"
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 border-t border-border pt-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>{isSubmitting ? "Saving..." : "Create Promo Code"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-error/30 bg-error-container px-4 py-3 text-[13px] text-error-text">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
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

      {/* Promo Codes Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Discount</th>
                <th className="px-5 py-3.5">Applies To</th>
                <th className="px-5 py-3.5">Min Order</th>
                <th className="px-5 py-3.5">Usage</th>
                <th className="px-5 py-3.5">Expires</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-[13px] text-on-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading promo codes...</span>
                    </span>
                  </td>
                </tr>
              ) : promos.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No promo codes yet. Click Add Promo Code to create one.
                  </td>
                </tr>
              ) : (
                promos.map((promo) => {
                  const isBusy = busyId === promo.id;
                  const targetSummary =
                    promo.applyScope === "ALL_PRODUCTS"
                      ? "All My Products"
                      : promo.products.length === 1
                        ? promo.products[0].title
                        : `${promo.products.length} Selected Products`;

                  return (
                    <tr
                      key={promo.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      <td className="px-5 py-3.5 font-semibold tracking-[0.04em] text-primary">
                        {promo.code}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-primary">
                        {formatDiscount(promo)}
                      </td>
                      <td className="max-w-[210px] px-5 py-3.5 text-on-surface-muted">
                        <span
                          title={
                            promo.applyScope === "SPECIFIC_PRODUCTS"
                              ? promo.products.map((p) => p.title).join(", ")
                              : "All My Products"
                          }
                          className={`inline-block max-w-full truncate px-2 py-0.5 text-[11px] font-semibold ${
                            promo.applyScope === "ALL_PRODUCTS"
                              ? "bg-primary-container text-primary"
                              : "bg-accent-container text-on-accent-container"
                          }`}
                        >
                          {targetSummary}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-on-surface">
                        {promo.minOrder > 0 ? formatTaka(promo.minOrder) : "None"}
                      </td>
                      <td className="px-5 py-3.5 text-on-surface-muted">
                        {promo.usedCount} / {promo.usageLimit}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-on-surface-muted">
                        {formatExpiry(promo.expiresAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleStatus(promo)}
                          className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] disabled:opacity-60 ${
                            promo.status === "ACTIVE"
                              ? "bg-success-container text-success-text"
                              : "bg-surface-subtle text-on-surface-muted border border-border"
                          }`}
                        >
                          {promo.status === "ACTIVE" ? "Active" : "Paused"}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(promo)}
                          aria-label={`Delete ${promo.code}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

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
