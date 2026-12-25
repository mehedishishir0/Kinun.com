"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Heart,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { parseTaka, useCart } from "@/components/cart/CartContext";
import { PRODUCTS_CATALOG } from "@/data/products";
import type { ProductDetail } from "@/types/marketplace";

type SortKey =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "rating-desc"
  | "sold-desc";

const RATING_OPTIONS = [
  { value: 4.8, label: "4.8 & up" },
  { value: 4.7, label: "4.7 & up" },
  { value: 4.5, label: "4.5 & up" },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating-desc", label: "Highest Rated" },
  { value: "sold-desc", label: "Best Selling" },
];

function parseSoldCount(sold: string): number {
  const digits = sold.replace(/[^\d]/g, "");
  return digits ? Number.parseInt(digits, 10) : 0;
}

function parseDiscountPercent(badge: string): number {
  const match = badge.match(/(\d+)/);
  return match ? Number.parseInt(match[1], 10) : 0;
}

function getDefaultVariants(product: ProductDetail): Record<string, string> {
  return Object.fromEntries(
    product.variants.map((group) => [
      group.name,
      group.options[0]?.displayLabel ?? group.options[0]?.label ?? "",
    ])
  );
}

interface IndexedProduct {
  product: ProductDetail;
  priceNum: number;
  ratingNum: number;
  soldNum: number;
  discountNum: number;
}

const INDEXED_PRODUCTS: IndexedProduct[] = PRODUCTS_CATALOG.map((product) => ({
  product,
  priceNum: parseTaka(product.price),
  ratingNum: Number.parseFloat(product.rating),
  soldNum: parseSoldCount(product.soldCount),
  discountNum: parseDiscountPercent(product.discountBadge),
}));

const CATEGORY_FACETS = Array.from(
  INDEXED_PRODUCTS.reduce((map, entry) => {
    map.set(entry.product.category, (map.get(entry.product.category) ?? 0) + 1);
    return map;
  }, new Map<string, number>())
)
  .map(([name, count]) => ({ name, count }))
  .sort((a, b) => a.name.localeCompare(b.name));

interface FilterPanelProps {
  query: string;
  onQueryChange: (value: string) => void;
  selectedCategories: string[];
  onToggleCategory: (category: string) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  minRating: number | null;
  onMinRatingChange: (value: number | null) => void;
  activeFilterCount: number;
}

function FilterPanel({
  query,
  onQueryChange,
  selectedCategories,
  onToggleCategory,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  minRating,
  onMinRatingChange,
  activeFilterCount,
}: FilterPanelProps) {
  return (
    <div className="flex flex-col divide-y divide-border">
      {/* Header */}
      <div className="flex items-center gap-2 pb-4">
        <SlidersHorizontal
          className="h-4 w-4 text-primary"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="text-[14px] font-semibold text-primary">Filters</span>
        {activeFilterCount > 0 && (
          <span className="bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-[14px] text-on-primary tabular-nums">
            {activeFilterCount}
          </span>
        )}
      </div>

      {/* Search */}
      <div className="py-4">
        <label
          htmlFor="filter-search"
          className="mb-2 block text-[12px] font-semibold uppercase tracking-[0.04em] text-primary"
        >
          Search
        </label>
        <div className="flex h-9 items-center border border-border bg-surface-subtle px-2.5 focus-within:border-primary">
          <Search
            className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            id="filter-search"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Keyword..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Category */}
      <fieldset className="py-4">
        <legend className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
          Category
        </legend>
        <div className="flex flex-col gap-2">
          {CATEGORY_FACETS.map((facet) => {
            const checked = selectedCategories.includes(facet.name);
            return (
              <label
                key={facet.name}
                className="flex cursor-pointer items-center justify-between gap-2 text-[13px] leading-5 text-on-surface hover:text-primary"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCategory(facet.name)}
                    className="h-4 w-4 shrink-0 cursor-pointer border-border-strong accent-primary"
                  />
                  <span className={checked ? "font-semibold text-primary" : ""}>
                    {facet.name}
                  </span>
                </span>
                <span className="text-[12px] text-on-surface-muted tabular-nums">
                  {facet.count}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Price Range */}
      <div className="py-4">
        <span className="mb-2.5 block text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
          Price Range (৳)
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={minPrice}
            onChange={(event) => onMinPriceChange(event.target.value)}
            placeholder="Min"
            aria-label="Minimum price"
            className="h-9 w-full border border-border bg-surface-subtle px-2.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none tabular-nums"
          />
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={maxPrice}
            onChange={(event) => onMaxPriceChange(event.target.value)}
            placeholder="Max"
            aria-label="Maximum price"
            className="h-9 w-full border border-border bg-surface-subtle px-2.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none tabular-nums"
          />
        </div>
      </div>

      {/* Customer Review */}
      <fieldset className="pt-4">
        <legend className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-primary">
          Customer Review
        </legend>
        <div className="flex flex-col gap-1.5">
          {RATING_OPTIONS.map((option) => {
            const isActive = minRating === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  onMinRatingChange(isActive ? null : option.value)
                }
                aria-pressed={isActive}
                className={`flex cursor-pointer items-center justify-between border px-3 py-2 text-[13px] leading-4 transition-colors duration-150 ease-out ${
                  isActive
                    ? "border-primary bg-primary-container font-semibold text-primary"
                    : "border-border bg-surface text-on-surface hover:border-primary"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-0.5"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className="h-3.5 w-3.5 fill-accent text-accent"
                        strokeWidth={1.5}
                      />
                    ))}
                  </span>
                  <span className="tabular-nums">{option.label}</span>
                </span>
                {isActive && (
                  <Check
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

interface ToastState {
  id: number;
  message: string;
}

export function AllProductsClient() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const initialCategory = searchParams.get("category") ?? "";
  const initialSortParam = searchParams.get("sort");

  const validInitialSort: SortKey = SORT_OPTIONS.some(
    (opt) => opt.value === initialSortParam
  )
    ? (initialSortParam as SortKey)
    : "featured";

  const { addItem, savedSlugs, toggleWishlist } = useCart();

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() => {
    if (!initialCategory) return [];
    const match = CATEGORY_FACETS.find(
      (f) => f.name.toLowerCase() === initialCategory.toLowerCase()
    );
    return match ? [match.name] : [];
  });
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>(validInitialSort);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [recentlyAddedSlug, setRecentlyAddedSlug] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const toggleCategory = useCallback((category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  }, []);

  const resetFilters = useCallback(() => {
    setQuery("");
    setSelectedCategories([]);
    setMinPrice("");
    setMaxPrice("");
    setMinRating(null);
  }, []);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    selectedCategories.length +
    (minPrice.trim() || maxPrice.trim() ? 1 : 0) +
    (minRating !== null ? 1 : 0);

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const minNum = minPrice.trim() ? Number.parseInt(minPrice, 10) : null;
    const maxNum = maxPrice.trim() ? Number.parseInt(maxPrice, 10) : null;

    const list = INDEXED_PRODUCTS.filter((entry) => {
      if (needle) {
        const haystack =
          `${entry.product.title} ${entry.product.shortTitle} ${entry.product.category} ${entry.product.seller.name}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(entry.product.category)
      ) {
        return false;
      }
      if (minNum !== null && !Number.isNaN(minNum) && entry.priceNum < minNum) {
        return false;
      }
      if (maxNum !== null && !Number.isNaN(maxNum) && entry.priceNum > maxNum) {
        return false;
      }
      if (minRating !== null && entry.ratingNum < minRating) {
        return false;
      }
      return true;
    });

    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => a.priceNum - b.priceNum);
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => b.priceNum - a.priceNum);
    }
    if (sortBy === "rating-desc") {
      return [...list].sort(
        (a, b) =>
          b.ratingNum - a.ratingNum ||
          b.product.reviewCount - a.product.reviewCount
      );
    }
    if (sortBy === "sold-desc") {
      return [...list].sort((a, b) => b.soldNum - a.soldNum);
    }
    return list;
  }, [query, selectedCategories, minPrice, maxPrice, minRating, sortBy]);

  const handleQuickAdd = (product: ProductDetail) => {
    addItem({
      product,
      variants: getDefaultVariants(product),
      quantity: 1,
    });
    setRecentlyAddedSlug(product.slug);
    showToast(`${product.shortTitle} added to cart.`);
    window.setTimeout(() => {
      setRecentlyAddedSlug((current) =>
        current === product.slug ? null : current
      );
    }, 1500);
  };

  const handleToggleWishlist = (product: ProductDetail) => {
    const exists = savedSlugs.includes(product.slug);
    toggleWishlist(product.slug);
    showToast(
      exists
        ? `${product.shortTitle} removed from wishlist.`
        : `${product.shortTitle} saved to wishlist.`
    );
  };

  const filterPanelProps: FilterPanelProps = {
    query,
    onQueryChange: setQuery,
    selectedCategories,
    onToggleCategory: toggleCategory,
    minPrice,
    maxPrice,
    onMinPriceChange: setMinPrice,
    onMaxPriceChange: setMaxPrice,
    minRating,
    onMinRatingChange: setMinRating,
    activeFilterCount,
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[13px] leading-[18px] text-on-surface-muted"
      >
        <Link
          href="/"
          className="transition-colors duration-150 ease-out hover:text-primary"
        >
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="font-medium text-on-surface">All Products</span>
      </nav>

      {/* Top Header & Sort Bar */}
      <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px] sm:leading-9">
          All Products
        </h1>

        <div className="flex items-center gap-2">
          {/* Mobile Filter Trigger */}
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(true)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 border border-border bg-surface px-3.5 text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary lg:hidden"
          >
            <SlidersHorizontal
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-[14px] text-on-primary tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Sort Select */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="products-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="products-sort"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortKey)}
              className="h-10 w-full cursor-pointer appearance-none border border-border bg-surface pl-3.5 pr-9 text-[13px] font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus:border-primary focus:outline-none sm:w-[200px]"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Desktop Filter Sidebar */}
        <aside
          aria-label="Product filters"
          className="hidden border border-border bg-surface p-5 shadow-card lg:sticky lg:top-[96px] lg:block lg:self-start"
        >
          <FilterPanel {...filterPanelProps} />
        </aside>

        {/* Results Column */}
        <div className="min-w-0">
          {filteredProducts.length === 0 ? (
            <section className="flex flex-col items-center justify-center gap-4 border border-border bg-surface px-6 py-16 text-center shadow-card">
              <span className="flex h-14 w-14 items-center justify-center bg-surface-subtle text-primary">
                <SlidersHorizontal
                  className="h-6 w-6"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <h2 className="text-[18px] font-semibold text-primary">
                No Matching Products
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 cursor-pointer items-center justify-center bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover"
              >
                Reset Filters
              </button>
            </section>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map(({ product, discountNum }) => {
                const isWishlisted = savedSlugs.includes(product.slug);
                const isJustAdded = recentlyAddedSlug === product.slug;

                return (
                  <article
                    key={product.slug}
                    className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-surface-subtle">
                      <Link
                        href={`/products/${product.slug}`}
                        className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <Image
                          src={product.images[0].src}
                          alt={product.shortTitle}
                          fill
                          sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                          className="object-cover transition-transform duration-200 ease-enter group-hover:scale-[1.03]"
                        />
                      </Link>

                      {discountNum > 0 && (
                        <span className="absolute left-2 top-2 bg-error-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-error-text tabular-nums">
                          -{discountNum}%
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(product)}
                        aria-pressed={isWishlisted}
                        aria-label={
                          isWishlisted
                            ? `Remove ${product.shortTitle} from wishlist`
                            : `Save ${product.shortTitle} to wishlist`
                        }
                        className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface/95 text-on-surface-muted transition-colors duration-150 ease-out hover:border-primary hover:text-primary"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            isWishlisted ? "fill-error text-error" : ""
                          }`}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <span className="mt-2.5 truncate text-[11px] font-semibold leading-[14px] tracking-[0.25px] text-on-surface-muted">
                      {product.seller.name}
                    </span>

                    <h2 className="mt-0.5 truncate text-[14px] font-medium leading-5 text-on-surface">
                      <Link
                        href={`/products/${product.slug}`}
                        className="hover:text-primary"
                      >
                        {product.shortTitle}
                      </Link>
                    </h2>

                    <div className="mt-auto flex flex-col gap-2.5 pt-2">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <span className="text-[16px] font-semibold leading-6 text-primary">
                          {product.price}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-on-surface-muted">
                          <Star
                            className="h-3.5 w-3.5 fill-accent text-accent"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>{product.rating}</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleQuickAdd(product)}
                        className={`inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 px-3 text-[13px] font-semibold transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isJustAdded
                            ? "bg-success-container text-success-text"
                            : "bg-primary-container text-primary hover:bg-primary hover:text-on-primary"
                        }`}
                      >
                        {isJustAdded ? (
                          <>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Add to Cart</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {isMobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Product filters"
        >
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setIsMobileFiltersOpen(false)}
            className="flex-1 bg-primary/40"
          />
          <div className="flex h-full w-full max-w-[320px] flex-col bg-surface shadow-card-hover">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <span className="text-[15px] font-semibold text-primary">
                Filters
              </span>
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <FilterPanel {...filterPanelProps} />
            </div>
            <div className="border-t border-border p-4">
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(false)}
                className="h-10 w-full cursor-pointer bg-primary text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover tabular-nums"
              >
                Show {filteredProducts.length}{" "}
                {filteredProducts.length === 1 ? "Product" : "Products"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border border-success/20 bg-success-container px-4 py-3 text-[13px] font-medium leading-5 text-success-text shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm"
        >
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="shrink-0 cursor-pointer opacity-70 transition-opacity hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
