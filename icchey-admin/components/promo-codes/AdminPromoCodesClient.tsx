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
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type { AdminProduct } from "@/types/admin";

type ApiDiscountType = "PERCENT" | "FIXED" | "FREESHIP";
type ApiApplyScope = "ALL_PRODUCTS" | "SPECIFIC_PRODUCTS";
type ApiPromoStatus = "ACTIVE" | "PAUSED";

interface ApiPromoCode {
  id: string;
  code: string;
  ownerType: "PLATFORM" | "SELLER";
  storeName: string | null;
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
  if (promo.discountType === "FREESHIP") return "Free Delivery";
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

export function AdminPromoCodesClient() {
  const [promos, setPromos] = useState<ApiPromoCode[]>([]);
  const [allProducts, setAllProducts] = useState<AdminProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Form state
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<ApiDiscountType>("PERCENT");
  const [value, setValue] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("100");
  const [expiresAt, setExpiresAt] = useState("");
  const [applyScope, setApplyScope] = useState<ApiApplyScope>("ALL_PRODUCTS");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState("");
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

  const loadData = useCallback(async () => {
    try {
      const [promoRes, prodRes] = await Promise.all([
        apiRequest<{ promoCodes: ApiPromoCode[] }>("/admin/promo-codes", {
          method: "GET",
        }),
        apiRequest<{ products: AdminProduct[] }>("/admin/products", {
          method: "GET",
        }).catch(() => ({ products: [] as AdminProduct[] })),
      ]);
      return {
        promoCodes: promoRes.promoCodes ?? [],
        products: prodRes.products ?? [],
        error: null as string | null,
      };
    } catch (err) {
      return {
        promoCodes: [] as ApiPromoCode[],
        products: [] as AdminProduct[],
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
      const result = await loadData();
      if (!active) return;
      setPromos(result.promoCodes);
      setAllProducts(result.products);
      setLoadError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleRetry = async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await loadData();
    setPromos(result.promoCodes);
    setAllProducts(result.products);
    setLoadError(result.error);
    setIsLoading(false);
  };

  const resetForm = () => {
    setCode("");
    setDiscountType("PERCENT");
    setValue("");
    setMinOrder("");
    setMaxDiscount("");
    setUsageLimit("100");
    setExpiresAt("");
    setApplyScope("ALL_PRODUCTS");
    setSelectedProductIds([]);
    setProductSearch("");
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.seller.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
    );
  }, [allProducts, productSearch]);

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
    if (discountType !== "FREESHIP" && valNum <= 0) {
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
      notify("error", "Select at least one product.");
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await apiRequest<{ promoCode: ApiPromoCode }>(
        "/admin/promo-codes",
        {
          method: "POST",
          body: JSON.stringify({
            code: cleanCode,
            discountType,
            value: discountType === "FREESHIP" ? 0 : valNum,
            minOrder: Number.parseFloat(minOrder) || 0,
            maxDiscount:
              discountType === "PERCENT" && Number.parseFloat(maxDiscount) > 0
                ? Number.parseFloat(maxDiscount)
                : null,
            usageLimit: Number.parseInt(usageLimit, 10) || 100,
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
      notify(
        "success",
        applyScope === "ALL_PRODUCTS"
          ? `${data.promoCode.code} added for all platform products.`
          : `${data.promoCode.code} added for ${data.promoCode.products.length} product(s).`
      );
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
        `/admin/promo-codes/${promo.id}`,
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
      await apiRequest<{ message: string }>(`/admin/promo-codes/${promo.id}`, {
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

      {/* Add Promo Form */}
      {isFormOpen && (
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-[15px] font-semibold text-primary">
              New Platform Promo Code
            </h2>
            <span className="bg-primary-container px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {applyScope === "ALL_PRODUCTS"
                ? "Applies to All Platform Products"
                : `${selectedProductIds.length} Specific Product(s)`}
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
                  onChange={(e) =>
                    setDiscountType(e.target.value as ApiDiscountType)
                  }
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (৳)</option>
                  <option value="FREESHIP">Free Delivery</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            {discountType !== "FREESHIP" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-promo-val"
                  className="text-[13px] font-medium text-primary"
                >
                  {discountType === "PERCENT" ? "Percentage (%)" : "Amount (৳)"}
                </label>
                <input
                  id="admin-promo-val"
                  type="number"
                  min={1}
                  max={discountType === "PERCENT" ? 100 : undefined}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={discountType === "PERCENT" ? "e.g. 15" : "e.g. 500"}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            )}

            {discountType === "PERCENT" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-promo-max"
                  className="text-[13px] font-medium text-primary"
                >
                  Max Discount (৳, Optional)
                </label>
                <input
                  id="admin-promo-max"
                  type="number"
                  min={0}
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="e.g. 5000"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-min"
                className="text-[13px] font-medium text-primary"
              >
                Minimum Order (৳)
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
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-promo-expiry"
                className="text-[13px] font-medium text-primary"
              >
                Expiry Date (Optional)
              </label>
              <input
                id="admin-promo-expiry"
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
                All Platform Products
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
                  <div className="flex h-9 flex-1 items-center border border-border-strong bg-surface px-3 sm:max-w-sm">
                    <Search className="h-3.5 w-3.5 text-on-surface-muted" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search product or seller..."
                      className="h-full flex-1 bg-transparent px-2 text-[12px] focus:outline-none"
                    />
                  </div>
                  <span className="text-[12px] font-medium text-on-surface-muted tabular-nums">
                    {selectedProductIds.length} selected
                  </span>
                </div>

                {allProducts.length === 0 ? (
                  <p className="py-3 text-[12px] text-on-surface-muted">
                    No seller products available yet.
                  </p>
                ) : filteredProducts.length === 0 ? (
                  <p className="py-3 text-[12px] text-on-surface-muted">
                    No matching products found.
                  </p>
                ) : (
                  <div className="grid max-h-[220px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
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
                              {product.seller.name} &middot;{" "}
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
          <table className="w-full min-w-[780px] text-left text-[13px]">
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
                    No platform promo codes yet. Click Add Promo Code to create
                    one.
                  </td>
                </tr>
              ) : (
                promos.map((promo) => {
                  const isBusy = busyId === promo.id;
                  const targetSummary =
                    promo.applyScope === "ALL_PRODUCTS"
                      ? "All Platform Products"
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
                      <td className="max-w-[220px] px-5 py-3.5">
                        <span
                          title={
                            promo.applyScope === "SPECIFIC_PRODUCTS"
                              ? promo.products.map((p) => p.title).join(", ")
                              : "All Platform Products"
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
