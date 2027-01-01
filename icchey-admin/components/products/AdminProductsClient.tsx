"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  BadgeCheck,
  ChevronDown,
  Clock,
  Eye,
  Loader2,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Search,
  Star,
  Store,
  User,
  X,
} from "lucide-react";
import { AdminEditProductModal } from "@/components/products/AdminEditProductModal";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type {
  AdminCategory,
  AdminProduct,
  AdminStoreLifecycleStatus,
} from "@/types/admin";

type FilterTab = "All" | "Active" | "Draft" | "Out of Stock";

const FILTER_TABS: FilterTab[] = ["All", "Active", "Draft", "Out of Stock"];

const STORE_STATUS_META: Record<
  AdminStoreLifecycleStatus,
  { label: string; className: string; verified: boolean }
> = {
  APPROVED: {
    label: "Verified",
    className: "bg-success-container text-success-text",
    verified: true,
  },
  PENDING: {
    label: "Pending",
    className: "bg-accent-container text-on-accent-container",
    verified: false,
  },
  SUSPENDED: {
    label: "Suspended",
    className: "bg-error-container text-error-text",
    verified: false,
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-error-container text-error-text",
    verified: false,
  },
};

function getTotalStock(product: AdminProduct): number {
  return product.variants.reduce((sum, v) => sum + v.stock, 0);
}

function getPriceRangeLabel(product: AdminProduct): string {
  const prices = product.variants
    .map((v) => (v.salePrice && v.salePrice > 0 ? v.salePrice : v.price))
    .filter((p) => p > 0);
  if (prices.length === 0) return formatTaka(0);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatTaka(min) : `${formatTaka(min)} – ${formatTaka(max)}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatSpecLabel(rawKey: string): string {
  return rawKey
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}

/**
 * Extra client-side safety guard in addition to backend HTML sanitization.
 */
function sanitizePreviewHtml(raw: string): string {
  return raw
    .replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*\/?>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+(href)\s*=\s*(['"])\s*(?:javascript|vbscript|data):[^'"]*\2/gi, "");
}

export function AdminProductsClient() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [tab, setTab] = useState<FilterTab>("All");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // View & Edit Modals
  const [selectedProduct, setSelectedProduct] = useState<AdminProduct | null>(
    null
  );
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(
    null
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const loadData = useCallback(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        apiRequest<{ products: AdminProduct[] }>("/admin/products", {
          method: "GET",
        }),
        apiRequest<{ categories: AdminCategory[] }>("/admin/categories", {
          method: "GET",
        }).catch(() => ({ categories: [] as AdminCategory[] })),
      ]);
      return {
        products: prodRes.products ?? [],
        categories: catRes.categories ?? [],
        error: null as string | null,
      };
    } catch (err) {
      return {
        products: [] as AdminProduct[],
        categories: [] as AdminCategory[],
        error:
          err instanceof ApiError ? err.message : "Could not load products.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadData();
      if (!active) return;
      setProducts(result.products);
      setCategories(result.categories);
      setLoadError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  useEffect(() => {
    if (!selectedProduct) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedProduct(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedProduct]);

  const handleRetry = async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await loadData();
    setProducts(result.products);
    setCategories(result.categories);
    setLoadError(result.error);
    setIsLoading(false);
  };

  const openDetailModal = (product: AdminProduct) => {
    setSelectedProduct(product);
    setActiveImageIdx(0);
  };

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products.filter((product) => {
      const totalStock = getTotalStock(product);
      if (tab === "Active" && product.status !== "ACTIVE") return false;
      if (tab === "Draft" && product.status !== "DRAFT") return false;
      if (tab === "Out of Stock" && totalStock > 0) return false;
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) {
        return false;
      }
      if (needle) {
        const skus = product.variants.map((v) => v.sku).join(" ");
        const hay =
          `${product.title} ${product.brand} ${product.categoryName} ${product.seller.name} ${product.seller.ownerName} ${skus}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [products, tab, query, categoryFilter]);

  const activeCount = products.filter((p) => p.status === "ACTIVE").length;
  const draftCount = products.filter((p) => p.status === "DRAFT").length;
  const outOfStockCount = products.filter((p) => getTotalStock(p) === 0).length;

  const selectedImages = selectedProduct?.images ?? [];
  const activeImage = selectedImages[activeImageIdx] ?? selectedImages[0] ?? null;
  const sellerStatusMeta = selectedProduct
    ? STORE_STATUS_META[selectedProduct.seller.status]
    : null;
  const specEntries = selectedProduct
    ? Object.entries(selectedProduct.specs ?? {}).filter(([, val]) =>
        String(val ?? "").trim()
      )
    : [];

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Products
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
            {products.length}
          </span>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Total Products
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {products.length}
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
          <p className="text-[12px] font-medium text-on-surface-muted">Draft</p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {draftCount}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Out of Stock
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-error-text tabular-nums">
            {outOfStockCount}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                tab === item
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
              placeholder="Search product, SKU, or seller..."
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
          </div>

          <div className="relative sm:w-[210px]">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="h-9 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] font-medium text-primary focus:border-primary focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
              aria-hidden="true"
            />
          </div>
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

      {/* Products Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5">Seller / Store</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Stock</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Added</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-[13px] text-on-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Loading products...</span>
                    </span>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    {products.length === 0
                      ? "No seller products have been added yet."
                      : "No products match your filter."}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const totalStock = getTotalStock(product);
                  const cover = product.images[0]?.url;
                  const meta = STORE_STATUS_META[product.seller.status];

                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle text-on-surface-muted">
                            {cover ? (
                              <Image
                                src={cover}
                                alt={product.title}
                                fill
                                unoptimized
                                sizes="44px"
                                className="object-cover"
                              />
                            ) : (
                              <Package
                                className="h-4 w-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[240px] truncate font-semibold text-primary">
                              {product.title}
                            </p>
                            <p className="text-[12px] text-on-surface-muted">
                              {product.brand || "—"}
                              {product.hasVariants
                                ? ` · ${product.variants.length} variants`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex flex-col gap-1">
                          <span className="max-w-[180px] truncate font-medium text-primary">
                            {product.seller.name}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold leading-[13px] ${meta.className}`}
                            >
                              {meta.label}
                            </span>
                            {product.seller.isPaused && (
                              <span className="bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold leading-[13px] text-on-surface-muted">
                                Paused
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-on-surface-muted">
                        {product.categoryName}
                      </td>

                      <td className="px-5 py-3.5 font-semibold text-primary tabular-nums">
                        {getPriceRangeLabel(product)}
                      </td>

                      <td className="px-5 py-3.5 tabular-nums">
                        {totalStock === 0 ? (
                          <span className="bg-error-container px-2 py-0.5 text-[11px] font-semibold text-error-text">
                            Out of Stock
                          </span>
                        ) : (
                          <span className="font-medium text-primary">
                            {totalStock}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${
                            product.status === "ACTIVE"
                              ? "bg-success-container text-success-text"
                              : "bg-primary-container text-primary"
                          }`}
                        >
                          {product.status === "ACTIVE" ? "Active" : "Draft"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-[12px] text-on-surface-muted tabular-nums">
                        {formatDate(product.createdAt)}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingProduct(product)}
                            aria-label={`Edit ${product.title}`}
                            title="Edit product"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted transition-colors hover:border-primary hover:text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDetailModal(product)}
                            aria-label={`View ${product.title}`}
                            title="View full details"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
                          >
                            <Eye className="h-4 w-4" strokeWidth={1.75} />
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

      {/* Product & Seller Details Modal */}
      {selectedProduct && sellerStatusMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Product details"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[1060px] flex-col overflow-hidden border border-border bg-background shadow-card-hover"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border bg-surface px-5 py-4 sm:px-6">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${
                      selectedProduct.status === "ACTIVE"
                        ? "bg-success-container text-success-text"
                        : "bg-primary-container text-primary"
                    }`}
                  >
                    {selectedProduct.status === "ACTIVE" ? "Active" : "Draft"}
                  </span>
                  <span className="border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-on-surface-muted">
                    {selectedProduct.categoryName}
                  </span>
                  {selectedProduct.brand && (
                    <span className="text-[12px] font-medium text-on-surface-muted">
                      Brand: {selectedProduct.brand}
                    </span>
                  )}
                </div>
                <h2 className="truncate text-[18px] font-semibold leading-6 text-primary sm:text-[20px]">
                  {selectedProduct.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close details"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                {/* Left: Product Details */}
                <div className="flex flex-col gap-5">
                  {/* Images + Core Stats */}
                  <div className="grid grid-cols-1 gap-4 border border-border bg-surface p-4 shadow-card sm:grid-cols-[240px_minmax(0,1fr)]">
                    <div className="flex flex-col gap-2">
                      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden border border-border bg-surface-subtle text-on-surface-muted">
                        {activeImage ? (
                          <Image
                            src={activeImage.url}
                            alt={selectedProduct.title}
                            fill
                            unoptimized
                            sizes="240px"
                            className="object-cover"
                          />
                        ) : (
                          <Package className="h-10 w-10" strokeWidth={1.5} />
                        )}
                      </div>

                      {selectedImages.length > 1 && (
                        <div className="grid grid-cols-6 gap-1.5">
                          {selectedImages.map((img, idx) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => setActiveImageIdx(idx)}
                              aria-label={`View image ${idx + 1}`}
                              className={`relative aspect-square cursor-pointer overflow-hidden border ${
                                idx === activeImageIdx
                                  ? "border-primary"
                                  : "border-border opacity-75 hover:opacity-100"
                              }`}
                            >
                              <Image
                                src={img.url}
                                alt={`Thumbnail ${idx + 1}`}
                                fill
                                unoptimized
                                sizes="48px"
                                className="object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col justify-between gap-4">
                      <div className="grid grid-cols-2 gap-3 tabular-nums">
                        <div className="border border-border bg-surface-subtle/50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                            Price Range
                          </p>
                          <p className="mt-1 text-[16px] font-semibold text-primary">
                            {getPriceRangeLabel(selectedProduct)}
                          </p>
                        </div>
                        <div className="border border-border bg-surface-subtle/50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                            Total Stock
                          </p>
                          <p className="mt-1 text-[16px] font-semibold text-primary">
                            {getTotalStock(selectedProduct)}
                          </p>
                        </div>
                        <div className="border border-border bg-surface-subtle/50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                            Rating
                          </p>
                          <p className="mt-1 inline-flex items-center gap-1 text-[15px] font-semibold text-primary">
                            <span>
                              {selectedProduct.rating > 0
                                ? selectedProduct.rating.toFixed(1)
                                : "—"}
                            </span>
                            <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                            <span className="text-[12px] font-normal text-on-surface-muted">
                              ({selectedProduct.reviewCount})
                            </span>
                          </p>
                        </div>
                        <div className="border border-border bg-surface-subtle/50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                            Total Sold
                          </p>
                          <p className="mt-1 text-[16px] font-semibold text-primary">
                            {selectedProduct.soldCount}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3 text-[12px] text-on-surface-muted tabular-nums">
                        <span>Slug: {selectedProduct.slug}</span>
                        <span>
                          Created: {formatDate(selectedProduct.createdAt)}
                        </span>
                        <span>
                          Updated: {formatDate(selectedProduct.updatedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <section className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card sm:p-5">
                    <h3 className="border-b border-border pb-2.5 text-[14px] font-semibold text-primary">
                      Description
                    </h3>
                    {selectedProduct.description ? (
                      <div
                        className="text-[13px] leading-6 text-on-surface [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-on-surface-muted [&_h3]:my-2 [&_h3]:text-[15px] [&_h3]:font-semibold [&_h3]:text-primary [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizePreviewHtml(
                            selectedProduct.description
                          ),
                        }}
                      />
                    ) : (
                      <p className="text-[13px] text-on-surface-muted">
                        No description provided.
                      </p>
                    )}
                  </section>

                  {/* Dynamic Specifications */}
                  {specEntries.length > 0 && (
                    <section className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card sm:p-5">
                      <h3 className="border-b border-border pb-2.5 text-[14px] font-semibold text-primary">
                        Specifications
                      </h3>
                      <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {specEntries.map(([key, value]) => (
                          <div
                            key={key}
                            className="flex flex-col border border-border bg-surface-subtle/40 px-3 py-2"
                          >
                            <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                              {formatSpecLabel(key)}
                            </dt>
                            <dd className="mt-0.5 text-[13px] font-medium text-primary">
                              {value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}

                  {/* Variants & Pricing Table */}
                  <section className="overflow-hidden border border-border bg-surface shadow-card">
                    <div className="border-b border-border px-4 py-3 sm:px-5">
                      <h3 className="text-[14px] font-semibold text-primary">
                        Variants &amp; Inventory (
                        {selectedProduct.variants.length})
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[460px] text-left text-[12px]">
                        <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                          <tr>
                            <th className="px-4 py-2.5">Variant</th>
                            <th className="px-4 py-2.5">SKU</th>
                            <th className="px-4 py-2.5">Price</th>
                            <th className="px-4 py-2.5">Sale Price</th>
                            <th className="px-4 py-2.5 text-right">Stock</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border tabular-nums">
                          {selectedProduct.variants.map((variant) => {
                            const attrs = Object.entries(variant.attrs ?? {});
                            return (
                              <tr key={variant.id}>
                                <td className="px-4 py-2.5 font-medium text-primary">
                                  {attrs.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                      {attrs.map(([k, v]) => (
                                        <span
                                          key={k}
                                          className="border border-border bg-surface-subtle px-1.5 py-0.5 text-[11px]"
                                        >
                                          {k}: {v}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    "Default"
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-on-surface-muted">
                                  {variant.sku}
                                </td>
                                <td className="px-4 py-2.5 font-semibold text-primary">
                                  {formatTaka(variant.price)}
                                </td>
                                <td className="px-4 py-2.5 text-success-text">
                                  {variant.salePrice && variant.salePrice > 0
                                    ? formatTaka(variant.salePrice)
                                    : "—"}
                                </td>
                                <td className="px-4 py-2.5 text-right">
                                  {variant.stock === 0 ? (
                                    <span className="bg-error-container px-1.5 py-0.5 text-[10px] font-semibold text-error-text">
                                      Out
                                    </span>
                                  ) : (
                                    <span className="font-semibold text-primary">
                                      {variant.stock}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>

                {/* Right: Important Seller / Store Details */}
                <aside className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card lg:sticky lg:top-0">
                  <div className="flex items-center gap-2 border-b border-border pb-3">
                    <Store
                      className="h-4 w-4 text-accent"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h3 className="text-[14px] font-semibold text-primary">
                      Seller Details
                    </h3>
                  </div>

                  {/* Store Identity */}
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[14px] font-semibold text-on-primary">
                      {selectedProduct.seller.logoUrl ? (
                        <Image
                          src={selectedProduct.seller.logoUrl}
                          alt={selectedProduct.seller.name}
                          fill
                          unoptimized
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : (
                        getInitials(selectedProduct.seller.name)
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="truncate text-[15px] font-semibold text-primary">
                        {selectedProduct.seller.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold leading-[14px] ${sellerStatusMeta.className}`}
                        >
                          {sellerStatusMeta.verified ? (
                            <BadgeCheck className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          <span>{sellerStatusMeta.label}</span>
                        </span>
                        {selectedProduct.seller.isPaused && (
                          <span className="bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold leading-[14px] text-on-surface-muted">
                            Store Paused
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Store Rating */}
                  <div className="flex items-center justify-between border border-border bg-surface-subtle/50 px-3 py-2 text-[12px] tabular-nums">
                    <span className="text-on-surface-muted">Store Rating</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <span>
                        {selectedProduct.seller.rating > 0
                          ? selectedProduct.seller.rating.toFixed(1)
                          : "—"}
                      </span>
                      <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                      <span className="font-normal text-on-surface-muted">
                        ({selectedProduct.seller.reviewCount})
                      </span>
                    </span>
                  </div>

                  {/* Contact Info */}
                  <div className="flex flex-col gap-3 border-t border-border pt-3 text-[13px]">
                    <div className="flex items-start gap-2.5">
                      <User
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        strokeWidth={1.75}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                          Owner
                        </p>
                        <p className="font-medium text-primary">
                          {selectedProduct.seller.ownerName}
                        </p>
                        <p className="text-[11px] text-on-surface-muted">
                          {selectedProduct.seller.ownerVerified
                            ? "Email verified"
                            : "Email not verified"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Phone
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        strokeWidth={1.75}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                          Phone
                        </p>
                        <p className="font-medium text-primary tabular-nums">
                          {selectedProduct.seller.phone ||
                            selectedProduct.seller.ownerPhone ||
                            "Not set"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Mail
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        strokeWidth={1.75}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                          Email
                        </p>
                        <p className="break-all font-medium text-primary">
                          {selectedProduct.seller.email ||
                            selectedProduct.seller.ownerEmail}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        strokeWidth={1.75}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                          Address
                        </p>
                        <p className="font-medium text-primary">
                          {selectedProduct.seller.address || "Not set"}
                        </p>
                        {selectedProduct.seller.city && (
                          <p className="text-[12px] text-on-surface-muted">
                            {selectedProduct.seller.city}
                          </p>
                        )}
                      </div>
                    </div>

                    {selectedProduct.seller.businessHours && (
                      <div className="flex items-start gap-2.5">
                        <Clock
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                          strokeWidth={1.75}
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                            Business Hours
                          </p>
                          <p className="font-medium text-primary">
                            {selectedProduct.seller.businessHours}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <AdminEditProductModal
          product={editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(null)}
          onSaved={(updated) => {
            setProducts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            setSelectedProduct((prev) =>
              prev && prev.id === updated.id ? updated : prev
            );
            setEditingProduct(null);
          }}
        />
      )}
    </div>
  );
}
