"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Heart,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { formatTaka, useCart } from "@/components/cart/CartContext";
import { ProductCardSkeleton } from "@/components/ui/ProductCardSkeleton";
import { recordSearchInterest } from "@/lib/interest-tracker";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

const PAGE_LIMIT = 12;

type SortKey =
  | "featured"
  | "new-arrivals"
  | "price-asc"
  | "price-desc"
  | "rating-desc"
  | "sold-desc";

const RATING_OPTIONS = [
  { value: 4.5, label: "4.5 & up" },
  { value: 4, label: "4.0 & up" },
  { value: 3, label: "3.0 & up" },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "new-arrivals", label: "New Arrivals" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating-desc", label: "Highest Rated" },
  { value: "sold-desc", label: "Best Selling" },
];

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
}

interface ApiFeedItem {
  id: string;
  slug: string;
  title: string;
  seller: string;
  categoryName: string;
  categorySlug: string;
  images: string[];
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  soldCount: number;
  totalStock: number;
}

interface ApiFeedResponse {
  items: ApiFeedItem[];
  page: number;
  limit: number;
  nextPage: number | null;
  hasMore: boolean;
  total?: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function parseCategoryParam(raw: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

interface FilterPanelProps {
  categories: ApiCategory[];
  isCategoriesLoading: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  selectedSlugs: string[];
  onToggleCategory: (slug: string) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  minRating: number | null;
  onMinRatingChange: (value: number | null) => void;
  activeFilterCount: number;
  onReset: () => void;
}

function FilterPanel({
  categories,
  isCategoriesLoading,
  query,
  onQueryChange,
  selectedSlugs,
  onToggleCategory,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  minRating,
  onMinRatingChange,
  activeFilterCount,
  onReset,
}: FilterPanelProps) {
  return (
    <div className="flex flex-col divide-y divide-border">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-4">
        <div className="flex items-center gap-2">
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
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="cursor-pointer text-[12px] font-medium text-on-surface-muted underline underline-offset-2 hover:text-primary"
          >
            Clear
          </button>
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
        {isCategoriesLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={`cat-sk-${i}`}
                className="h-5 w-3/4 animate-pulse bg-surface-subtle"
              />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <p className="text-[12px] text-on-surface-muted">
            No categories available.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {categories.map((cat) => {
              const checked = selectedSlugs.includes(cat.slug);
              return (
                <label
                  key={cat.id}
                  className="flex cursor-pointer items-center gap-2 text-[13px] leading-5 text-on-surface hover:text-primary"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCategory(cat.slug)}
                    className="h-4 w-4 shrink-0 cursor-pointer border-border-strong accent-primary"
                  />
                  <span className={checked ? "font-semibold text-primary" : ""}>
                    {cat.name}
                  </span>
                </label>
              );
            })}
          </div>
        )}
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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") ?? "";
  const initialCategorySlugs = useMemo(
    () => parseCategoryParam(searchParams.get("category")),
    [searchParams]
  );
  const initialSortParam = searchParams.get("sort");
  const validInitialSort: SortKey = SORT_OPTIONS.some(
    (opt) => opt.value === initialSortParam
  )
    ? (initialSortParam as SortKey)
    : "featured";

  const { addItem, savedSlugs, toggleWishlist } = useCart();

  // Categories from backend
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);

  // Filter controls
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedSlugs, setSelectedSlugs] =
    useState<string[]>(initialCategorySlugs);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [debouncedMinPrice, setDebouncedMinPrice] = useState("");
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState("");
  const [minRating, setMinRating] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>(validInitialSort);

  // Products & infinite scroll
  const [items, setItems] = useState<ApiFeedItem[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const lastPushedUrlRef = useRef<string | null>(null);

  // Load real categories from backend once
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/categories`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { categories?: ApiCategory[] };
        setCategories(data.categories ?? []);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
      } finally {
        if (!controller.signal.aborted) setIsCategoriesLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  // Debounce search text & price range so typing doesn't spam API
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedMinPrice(minPrice);
      setDebouncedMaxPrice(maxPrice);
    }, 300);
    return () => window.clearTimeout(id);
  }, [minPrice, maxPrice]);

  // Sync URL query params cleanly (shareable & refresh-safe)
  const categoryKey = useMemo(
    () => selectedSlugs.slice().sort().join(","),
    [selectedSlugs]
  );

  useEffect(() => {
    const params = new URLSearchParams();
    if (categoryKey) params.set("category", categoryKey);
    if (debouncedQuery.trim()) {
      params.set("q", debouncedQuery.trim());
      if (debouncedQuery.trim().length >= 2) {
        recordSearchInterest(debouncedQuery.trim());
      }
    }
    if (sortBy !== "featured") params.set("sort", sortBy);
    const nextUrl = params.toString()
      ? `${pathname}?${params.toString()}`
      : pathname;
    lastPushedUrlRef.current = nextUrl;
    router.replace(nextUrl, { scroll: false });
  }, [categoryKey, debouncedQuery, sortBy, pathname, router]);

  // Sync external URL changes (e.g. searching from Navbar while already on /products)
  useEffect(() => {
    const currentUrl = searchParams.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;
    if (currentUrl === lastPushedUrlRef.current) return;
    lastPushedUrlRef.current = currentUrl;
    const nextQ = searchParams.get("q") ?? "";
    const nextCats = parseCategoryParam(searchParams.get("category"));
    const timer = window.setTimeout(() => {
      setIsInitialLoading(true);
      setQuery(nextQ);
      setDebouncedQuery(nextQ);
      setSelectedSlugs(nextCats);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams, pathname]);

  // Build shared query string for feed API
  const buildFeedUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(PAGE_LIMIT));
      if (categoryKey) params.set("category", categoryKey);
      if (debouncedQuery.trim()) {
      params.set("q", debouncedQuery.trim());
      if (debouncedQuery.trim().length >= 2) {
        recordSearchInterest(debouncedQuery.trim());
      }
    }
      if (debouncedMinPrice.trim())
        params.set("minPrice", debouncedMinPrice.trim());
      if (debouncedMaxPrice.trim())
        params.set("maxPrice", debouncedMaxPrice.trim());
      if (minRating !== null) params.set("minRating", String(minRating));
      if (sortBy && sortBy !== "featured") params.set("sort", sortBy);
      return `${API_BASE_URL}/products/feed?${params.toString()}`;
    },
    [
      categoryKey,
      debouncedQuery,
      debouncedMinPrice,
      debouncedMaxPrice,
      minRating,
      sortBy,
    ]
  );

  // Fetch page 1 whenever filters change
  useEffect(() => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    seenIdsRef.current = new Set();
    inFlightRef.current = true;

    (async () => {
      try {
        const response = await fetch(buildFeedUrl(1), {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("Could not load products.");
        }
        const data = (await response.json()) as ApiFeedResponse;
        if (controller.signal.aborted) return;

        const unique: ApiFeedItem[] = [];
        for (const item of data.items ?? []) {
          if (seenIdsRef.current.has(item.id)) continue;
          seenIdsRef.current.add(item.id);
          unique.push(item);
        }

        setItems(unique);
        setTotal(typeof data.total === "number" ? data.total : unique.length);
        setNextPage(data.nextPage);
        setHasMore(Boolean(data.hasMore && data.nextPage !== null));
        setFetchError(null);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setFetchError("Unable to load products right now.");
        setItems([]);
        setHasMore(false);
        setNextPage(null);
      } finally {
        if (!controller.signal.aborted) {
          inFlightRef.current = false;
          setIsInitialLoading(false);
          setIsLoadingMore(false);
        }
      }
    })();

    return () => controller.abort();
  }, [buildFeedUrl]);

  // Infinite scroll loader
  const loadMore = useCallback(() => {
    if (
      !hasMore ||
      nextPage === null ||
      isInitialLoading ||
      isLoadingMore ||
      inFlightRef.current
    ) {
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;
    setIsLoadingMore(true);

    (async () => {
      try {
        const response = await fetch(buildFeedUrl(nextPage), {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Failed to load more products.");
        const data = (await response.json()) as ApiFeedResponse;
        if (controller.signal.aborted) return;

        const appended: ApiFeedItem[] = [];
        for (const item of data.items ?? []) {
          if (seenIdsRef.current.has(item.id)) continue;
          seenIdsRef.current.add(item.id);
          appended.push(item);
        }
        setItems((prev) => [...prev, ...appended]);
        setNextPage(data.nextPage);
        setHasMore(Boolean(data.hasMore && data.nextPage !== null));
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setHasMore(false);
      } finally {
        if (!controller.signal.aborted) {
          inFlightRef.current = false;
          setIsLoadingMore(false);
        }
      }
    })();
  }, [buildFeedUrl, hasMore, isInitialLoading, isLoadingMore, nextPage]);

  useEffect(() => {
    if (!hasMore || isInitialLoading || fetchError) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "320px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchError, hasMore, isInitialLoading, loadMore]);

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

  const toggleCategory = useCallback((slug: string) => {
    setIsInitialLoading(true);
    setSelectedSlugs((prev) =>
      prev.includes(slug)
        ? prev.filter((item) => item !== slug)
        : [...prev, slug]
    );
  }, []);

  const resetFilters = useCallback(() => {
    setIsInitialLoading(true);
    setQuery("");
    setDebouncedQuery("");
    setSelectedSlugs([]);
    setMinPrice("");
    setMaxPrice("");
    setDebouncedMinPrice("");
    setDebouncedMaxPrice("");
    setMinRating(null);
    setSortBy("featured");
  }, []);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    selectedSlugs.length +
    (minPrice.trim() || maxPrice.trim() ? 1 : 0) +
    (minRating !== null ? 1 : 0);

  // Friendly heading when a single category is selected
  const activeCategoryHeading = useMemo(() => {
    if (selectedSlugs.length !== 1) return null;
    const found = categories.find((c) => c.slug === selectedSlugs[0]);
    return found?.name ?? null;
  }, [categories, selectedSlugs]);

  const pageTitle = activeCategoryHeading ?? "All Products";

  const handleQuickAdd = async (item: ApiFeedItem) => {
    if (item.totalStock <= 0) return;
    try {
      const ok = await addItem({
        product: {
          slug: item.slug,
          title: item.title,
          shortTitle: item.title,
          category: item.categoryName,
          categoryHref: `/products?category=${encodeURIComponent(item.categorySlug)}`,
          price: formatTaka(item.price),
          originalPrice: formatTaka(
            item.originalPrice > 0 ? item.originalPrice : item.price
          ),
          savings: "",
          discountBadge: "",
          rating: Number(item.rating || 0).toFixed(1),
          reviewCount: item.reviewCount,
          soldCount: `${item.soldCount} sold`,
          stockCount: item.totalStock,
          images: item.images.map((src) => ({ src, alt: item.title })),
          videoUrl: "",
          videoPoster: "",
          variants: [],
          description: "",
          highlights: [],
          specifications: [],
          ratingBreakdown: [],
          reviews: [],
          seller: {
            name: item.seller,
            initials: getInitials(item.seller),
            rating: "0.0",
            productCount: 1,
            responseRate: "98%",
            replyTime: "within 1 hr",
            verified: true,
          },
        },
        productId: item.id,
        variants: {},
        quantity: 1,
      });
      if (!ok) return;
      setRecentlyAddedId(item.id);
      showToast(`${item.title} added to cart.`);
      window.setTimeout(() => {
        setRecentlyAddedId((current) => (current === item.id ? null : current));
      }, 1500);
    } catch {
      // handled cleanly in cart context
    }
  };

  const handleToggleWishlist = async (item: ApiFeedItem) => {
    const saved = await toggleWishlist(item.slug);
    if (saved === null) return;
    showToast(
      saved
        ? `${item.title} saved to wishlist.`
        : `${item.title} removed from wishlist.`
    );
  };

  const filterPanelProps: FilterPanelProps = {
    categories,
    isCategoriesLoading,
    query,
    onQueryChange: (v) => {
      setIsInitialLoading(true);
      setQuery(v);
    },
    selectedSlugs,
    onToggleCategory: toggleCategory,
    minPrice,
    maxPrice,
    onMinPriceChange: (v) => {
      setIsInitialLoading(true);
      setMinPrice(v);
    },
    onMaxPriceChange: (v) => {
      setIsInitialLoading(true);
      setMaxPrice(v);
    },
    minRating,
    onMinRatingChange: (v) => {
      setIsInitialLoading(true);
      setMinRating(v);
    },
    activeFilterCount,
    onReset: resetFilters,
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
        {activeCategoryHeading ? (
          <>
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer transition-colors hover:text-primary"
            >
              All Products
            </button>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="font-medium text-on-surface">
              {activeCategoryHeading}
            </span>
          </>
        ) : (
          <span className="font-medium text-on-surface">All Products</span>
        )}
      </nav>

      {/* Top Header & Sort Bar */}
      <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px] sm:leading-9">
            {pageTitle}
          </h1>
          {total !== null && !isInitialLoading && (
            <span className="text-[13px] text-on-surface-muted tabular-nums">
              {total} {total === 1 ? "product" : "products"}
            </span>
          )}
        </div>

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
              onChange={(event) => {
                setIsInitialLoading(true);
                setSortBy(event.target.value as SortKey);
              }}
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
          {fetchError && items.length === 0 ? (
            <section className="flex flex-col items-center justify-center gap-3 border border-border bg-surface px-6 py-16 text-center shadow-card">
              <p className="text-[14px] text-on-surface-muted">{fetchError}</p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </section>
          ) : !isInitialLoading && items.length === 0 ? (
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
              <p className="max-w-sm text-[13px] text-on-surface-muted">
                No products found for your selected filters. Try adjusting or
                clearing filters.
              </p>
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
              {isInitialLoading
                ? Array.from({ length: 8 }).map((_, idx) => (
                    <ProductCardSkeleton key={`init-sk-${idx}`} />
                  ))
                : items.map((item) => {
                    const isWishlisted = savedSlugs.includes(item.slug);
                    const isJustAdded = recentlyAddedId === item.id;
                    const isOutOfStock = item.totalStock <= 0;
                    const hasDiscount =
                      item.originalPrice > 0 &&
                      item.price > 0 &&
                      item.originalPrice > item.price;
                    const discountPercent = hasDiscount
                      ? Math.round(
                          ((item.originalPrice - item.price) /
                            item.originalPrice) *
                            100
                        )
                      : 0;

                    return (
                      <article
                        key={item.id}
                        className="group flex flex-col overflow-hidden border border-border bg-surface p-3 shadow-card transition-shadow duration-150 ease-out hover:shadow-card-hover"
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-surface-subtle">
                          <Link
                            href={`/products/${item.slug}`}
                            className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {item.images[0] ? (
                              <Image
                                src={item.images[0]}
                                alt={item.title}
                                fill
                                sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                                className="object-cover transition-transform duration-200 ease-enter group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-on-surface-muted">
                                <Package
                                  className="h-8 w-8"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              </div>
                            )}
                          </Link>

                          {discountPercent > 0 && (
                            <span className="absolute left-2 top-2 bg-error-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-error-text tabular-nums">
                              -{discountPercent}%
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleToggleWishlist(item)}
                            aria-pressed={isWishlisted}
                            aria-label={
                              isWishlisted
                                ? `Remove ${item.title} from wishlist`
                                : `Save ${item.title} to wishlist`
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

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-semibold leading-[14px] tracking-[0.25px] text-on-surface-muted">
                            {item.seller}
                          </span>
                          <span
                            className={`shrink-0 text-[10px] font-medium tabular-nums ${
                              isOutOfStock
                                ? "text-error-text"
                                : "text-success-text"
                            }`}
                          >
                            {isOutOfStock
                              ? "Out of stock"
                              : `${item.totalStock} left`}
                          </span>
                        </div>

                        <h2 className="mt-1 line-clamp-2 text-[14px] font-medium leading-5 text-on-surface">
                          <Link
                            href={`/products/${item.slug}`}
                            className="hover:text-primary"
                          >
                            {item.title}
                          </Link>
                        </h2>

                        <div className="mt-auto flex flex-col gap-2.5 pt-2">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 tabular-nums">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-[16px] font-semibold leading-6 text-primary">
                                {formatTaka(item.price)}
                              </span>
                              {hasDiscount && (
                                <span className="text-[12px] text-on-surface-muted line-through">
                                  {formatTaka(item.originalPrice)}
                                </span>
                              )}
                            </div>
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-on-surface-muted">
                              <Star
                                className="h-3.5 w-3.5 fill-accent text-accent"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>{Number(item.rating || 0).toFixed(1)}</span>
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => void handleQuickAdd(item)}
                            className={`inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 px-3 text-[13px] font-semibold transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                              isJustAdded
                                ? "bg-success-container text-success-text"
                                : "bg-primary-container text-primary hover:bg-primary hover:text-on-primary"
                            }`}
                          >
                            {isOutOfStock ? (
                              <span>Out of Stock</span>
                            ) : isJustAdded ? (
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

              {isLoadingMore &&
                !isInitialLoading &&
                Array.from({ length: 4 }).map((_, idx) => (
                  <ProductCardSkeleton key={`more-sk-${idx}`} />
                ))}
            </div>
          )}

          {hasMore ? (
            <div ref={sentinelRef} aria-hidden="true" className="h-4 w-full" />
          ) : (
            !isInitialLoading &&
            items.length > 0 && (
              <p className="mt-6 text-center text-[13px] text-on-surface-muted tabular-nums">
                You&apos;ve seen all {total ?? items.length}{" "}
                {(total ?? items.length) === 1 ? "product" : "products"}.
              </p>
            )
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
                Show {total ?? items.length}{" "}
                {(total ?? items.length) === 1 ? "Product" : "Products"}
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
