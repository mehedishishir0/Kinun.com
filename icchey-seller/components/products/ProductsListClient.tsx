"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronDown,
  Copy,
  Package,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { CATEGORY_SCHEMAS } from "@/data/products";
import { formatTaka } from "@/lib/format";
import type { SellerProduct } from "@/types/seller";

type FilterTab = "All" | "Active" | "Draft" | "Out of Stock";

const FILTER_TABS: FilterTab[] = ["All", "Active", "Draft", "Out of Stock"];

function getTotalStock(product: SellerProduct): number {
  return product.variants.reduce((sum, v) => sum + v.stock, 0);
}

function getPriceRangeLabel(product: SellerProduct): string {
  const prices = product.variants
    .map((v) => v.salePrice && v.salePrice > 0 ? v.salePrice : v.price)
    .filter((p) => p > 0);
  if (prices.length === 0) return formatTaka(0);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatTaka(min) : `${formatTaka(min)} – ${formatTaka(max)}`;
}

export function ProductsListClient() {
  const { products, toggleStatus, duplicateProduct, deleteProduct } =
    useSellerProducts();

  const [tab, setTab] = useState<FilterTab>("All");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products.filter((product) => {
      const totalStock = getTotalStock(product);
      if (tab === "Active" && product.status !== "Active") return false;
      if (tab === "Draft" && product.status !== "Draft") return false;
      if (tab === "Out of Stock" && totalStock > 0) return false;
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) {
        return false;
      }
      if (needle) {
        const hay =
          `${product.title} ${product.brand} ${product.categoryName}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [products, tab, query, categoryFilter]);

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Products
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
            {products.length}
          </span>
        </div>

        <Link
          href="/products/new"
          className="inline-flex h-10 items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Add Product</span>
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {FILTER_TABS.map((item) => {
            const isActive = tab === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`shrink-0 cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  isActive
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex h-9 items-center border border-border-strong bg-surface-subtle px-3 focus-within:border-primary sm:w-[240px]">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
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
              {CATEGORY_SCHEMAS.map((cat) => (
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

      {/* Product Table */}
      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-[13px]">
            <thead className="border-b border-border bg-surface-subtle/60 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              <tr>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Variants</th>
                <th className="px-5 py-3.5">Stock</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center text-[14px] text-on-surface-muted"
                  >
                    No products match your filter.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const totalStock = getTotalStock(product);
                  const cover = product.images[0];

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
                              <Package className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[260px] truncate font-semibold text-primary">
                              {product.title}
                            </p>
                            <p className="text-[12px] text-on-surface-muted">
                              {product.brand || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-on-surface-muted">
                        {product.categoryName}
                      </td>

                      <td className="px-5 py-3.5 font-semibold text-primary tabular-nums">
                        {getPriceRangeLabel(product)}
                      </td>

                      <td className="px-5 py-3.5 text-on-surface tabular-nums">
                        {product.hasVariants
                          ? `${product.variants.length} variants`
                          : "Single"}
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
                        <button
                          type="button"
                          onClick={() => toggleStatus(product.id)}
                          title="Click to toggle Active / Draft"
                          className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] transition-opacity hover:opacity-80 ${
                            product.status === "Active"
                              ? "bg-success-container text-success-text"
                              : "bg-primary-container text-primary"
                          }`}
                        >
                          {product.status}
                        </button>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => duplicateProduct(product.id)}
                            aria-label={`Duplicate ${product.title}`}
                            title="Duplicate"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(product.id)}
                            aria-label={`Delete ${product.title}`}
                            title="Delete"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
    </div>
  );
}
