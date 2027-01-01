"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  Phone,
  Search,
  Star,
  Store,
} from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductCardSkeleton } from "@/components/ui/ProductCardSkeleton";
import type { CollectionProduct } from "@/types/marketplace";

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

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "new-arrivals", label: "New Arrivals" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating-desc", label: "Highest Rated" },
  { value: "sold-desc", label: "Best Selling" },
];

interface ApiPublicStore {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  businessHours: string | null;
  rating: number;
  reviewCount: number;
  productCount: number;
  verified: boolean;
  isOfficial?: boolean;
  createdAt: string;
}

interface ApiFeedItem {
  id: string;
  slug: string;
  title: string;
  seller: string;
  isOfficial?: boolean;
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

function formatSold(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count % 1000 === 0 ? 0 : 1)}k sold`;
  }
  return `${count} sold`;
}

function mapFeedItem(item: ApiFeedItem): CollectionProduct {
  const hasDiscount =
    item.originalPrice > 0 && item.price > 0 && item.originalPrice > item.price;
  const discountPercent = hasDiscount
    ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
    : 0;

  return {
    id: item.id,
    seller: item.seller,
    isOfficial: item.isOfficial,
    title: item.title,
    image: item.images[0] ?? "",
    images: item.images,
    price: formatTaka(item.price),
    originalPrice: hasDiscount ? formatTaka(item.originalPrice) : undefined,
    discountLabel: discountPercent > 0 ? `-${discountPercent}%` : undefined,
    priceNum: item.price,
    originalPriceNum: item.originalPrice,
    totalStock: item.totalStock,
    soldCount: formatSold(item.soldCount ?? 0),
    href: `/products/${item.slug}`,
  };
}

export function StorefrontClient({ slug }: { slug: string }) {
  const [store, setStore] = useState<ApiPublicStore | null>(null);
  const [isStoreLoading, setIsStoreLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("featured");

  const [products, setProducts] = useState<CollectionProduct[]>([]);
  const [totalProducts, setTotalProducts] = useState<number | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isProductsLoading, setIsProductsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  // Load public store profile
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/stores/${encodeURIComponent(slug)}`,
          { method: "GET", cache: "no-store", signal: controller.signal }
        );
        if (res.status === 404) {
          setNotFoundError(true);
          setStore(null);
          return;
        }
        if (!res.ok) throw new Error("Failed to load store.");
        const data = (await res.json()) as { store: ApiPublicStore };
        setStore(data.store);
        setNotFoundError(false);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setNotFoundError(true);
      } finally {
        if (!controller.signal.aborted) setIsStoreLoading(false);
      }
    })();
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(id);
  }, [query]);

  const buildFeedUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams();
      params.set("store", slug);
      params.set("page", String(page));
      params.set("limit", String(PAGE_LIMIT));
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
      if (sortBy !== "featured") params.set("sort", sortBy);
      return `${API_BASE_URL}/products/feed?${params.toString()}`;
    },
    [slug, debouncedQuery, sortBy]
  );

  // Fetch page 1 of this store's products
  useEffect(() => {
    if (!store) return;
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    seenIdsRef.current = new Set();
    inFlightRef.current = true;

    (async () => {
      try {
        const res = await fetch(buildFeedUrl(1), {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Could not load store products.");
        const data = (await res.json()) as ApiFeedResponse;
        if (controller.signal.aborted) return;

        const mapped: CollectionProduct[] = [];
        for (const raw of data.items ?? []) {
          if (seenIdsRef.current.has(raw.id)) continue;
          seenIdsRef.current.add(raw.id);
          mapped.push(mapFeedItem(raw));
        }

        setProducts(mapped);
        setTotalProducts(
          typeof data.total === "number" ? data.total : mapped.length
        );
        setNextPage(data.nextPage);
        setHasMore(Boolean(data.hasMore && data.nextPage !== null));
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setProducts([]);
        setHasMore(false);
        setNextPage(null);
      } finally {
        if (!controller.signal.aborted) {
          inFlightRef.current = false;
          setIsProductsLoading(false);
          setIsLoadingMore(false);
        }
      }
    })();

    return () => controller.abort();
  }, [store, buildFeedUrl]);

  // Infinite scroll loader
  const loadMore = useCallback(() => {
    if (
      !store ||
      !hasMore ||
      nextPage === null ||
      isProductsLoading ||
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
        const res = await fetch(buildFeedUrl(nextPage), {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Could not load more.");
        const data = (await res.json()) as ApiFeedResponse;
        if (controller.signal.aborted) return;

        const appended: CollectionProduct[] = [];
        for (const raw of data.items ?? []) {
          if (seenIdsRef.current.has(raw.id)) continue;
          seenIdsRef.current.add(raw.id);
          appended.push(mapFeedItem(raw));
        }
        setProducts((prev) => [...prev, ...appended]);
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
  }, [buildFeedUrl, hasMore, isLoadingMore, isProductsLoading, nextPage, store]);

  useEffect(() => {
    if (!hasMore || isProductsLoading) return;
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
  }, [hasMore, isProductsLoading, loadMore]);

  if (isStoreLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-4 w-48 animate-pulse bg-surface-subtle" />
        <div className="h-44 animate-pulse border border-border bg-surface-subtle" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <ProductCardSkeleton key={`sk-${i}`} />
          ))}
        </div>
      </div>
    );
  }

  if (notFoundError || !store) {
    return (
      <div className="flex flex-col items-center gap-3 border border-border bg-surface px-6 py-16 text-center shadow-card">
        <span className="flex h-12 w-12 items-center justify-center bg-surface-subtle text-on-surface-muted">
          <Store className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h1 className="text-[22px] font-semibold text-primary">
          Store Not Found
        </h1>
        <p className="max-w-md text-[14px] text-on-surface-muted">
          This store is currently unavailable, paused, or does not exist.
        </p>
        <Link
          href="/products"
          className="mt-2 inline-flex h-10 items-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Browse Products</span>
        </Link>
      </div>
    );
  }

  const joinedLabel = new Date(store.createdAt).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
  const locationText = [store.address, store.city].filter(Boolean).join(", ");

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[13px] leading-[18px] text-on-surface-muted"
      >
        <Link href="/" className="transition-colors hover:text-primary">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Link href="/products" className="transition-colors hover:text-primary">
          Products
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="font-medium text-on-surface">{store.name}</span>
      </nav>

      {/* Store Header Card */}
      <section className="overflow-hidden border border-border bg-surface shadow-card">
        {store.coverUrl && (
          <div className="relative h-[140px] w-full overflow-hidden border-b border-border bg-surface-subtle sm:h-[200px]">
            <Image
              src={store.coverUrl}
              alt={`${store.name} cover`}
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover"
            />
          </div>
        )}

        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-start gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[18px] font-semibold text-on-primary sm:h-20 sm:w-20">
              {store.logoUrl ? (
                <Image
                  src={store.logoUrl}
                  alt={`${store.name} logo`}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                <span>{getInitials(store.name)}</span>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[26px]">
                  {store.name}
                </h1>
                {store.isOfficial ? (
                  <span className="inline-flex items-center gap-1 rounded bg-accent-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-on-accent-container">
                    <BadgeCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Icchey Official</span>
                  </span>
                ) : (
                  store.verified && (
                    <span className="inline-flex items-center gap-1 bg-success-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-success-text">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Verified</span>
                    </span>
                  )
                )}
              </div>

              {store.tagline && (
                <p className="max-w-2xl text-[14px] text-on-surface-muted">
                  {store.tagline}
                </p>
              )}

              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-on-surface-muted tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Star
                    className="h-3.5 w-3.5 fill-accent text-accent"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <strong className="font-semibold text-primary">
                    {Number(store.rating || 0).toFixed(1)}
                  </strong>
                  <span>({store.reviewCount})</span>
                </span>

                <span className="inline-flex items-center gap-1">
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  <strong className="font-semibold text-primary">
                    {store.productCount}
                  </strong>
                  <span>
                    {store.productCount === 1 ? "Product" : "Products"}
                  </span>
                </span>

                {locationText && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locationText}</span>
                  </span>
                )}

                {store.businessHours && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{store.businessHours}</span>
                  </span>
                )}

                {store.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{store.phone}</span>
                  </span>
                )}

                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Joined {joinedLabel}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Store Products Header + Search + Sort */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-primary">
            Store Products
          </h2>
          {totalProducts !== null && !isProductsLoading && (
            <span className="text-[13px] text-on-surface-muted tabular-nums">
              {totalProducts} {totalProducts === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-10 min-w-[200px] flex-1 items-center border border-border bg-surface px-3 focus-within:border-primary sm:flex-initial">
            <Search
              className="h-4 w-4 shrink-0 text-on-surface-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setIsProductsLoading(true);
                setQuery(e.target.value);
              }}
              placeholder="Search in this store..."
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
          </div>

          <div className="relative">
            <label htmlFor="store-products-sort" className="sr-only">
              Sort store products
            </label>
            <select
              id="store-products-sort"
              value={sortBy}
              onChange={(e) => {
                setIsProductsLoading(true);
                setSortBy(e.target.value as SortKey);
              }}
              className="h-10 cursor-pointer appearance-none border border-border bg-surface pl-3.5 pr-9 text-[13px] font-medium text-primary hover:border-primary focus:border-primary focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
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

      {/* Products Grid */}
      {!isProductsLoading && products.length === 0 ? (
        <section className="flex flex-col items-center gap-2 border border-border bg-surface px-6 py-14 text-center shadow-card">
          <Package
            className="h-7 w-7 text-on-surface-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <p className="text-[15px] font-semibold text-primary">
            No products found
          </p>
          <p className="text-[13px] text-on-surface-muted">
            {debouncedQuery.trim()
              ? "Try a different search keyword in this store."
              : "This store has not published any active products yet."}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {isProductsLoading
            ? Array.from({ length: 8 }).map((_, idx) => (
                <ProductCardSkeleton key={`store-init-sk-${idx}`} />
              ))
            : products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                />
              ))}

          {isLoadingMore &&
            !isProductsLoading &&
            Array.from({ length: 4 }).map((_, idx) => (
              <ProductCardSkeleton key={`store-more-sk-${idx}`} />
            ))}
        </div>
      )}

      {hasMore ? (
        <div ref={sentinelRef} aria-hidden="true" className="h-4 w-full" />
      ) : (
        !isProductsLoading &&
        products.length > 0 && (
          <p className="text-center text-[13px] text-on-surface-muted tabular-nums">
            Showing all {totalProducts ?? products.length}{" "}
            {(totalProducts ?? products.length) === 1 ? "product" : "products"}{" "}
            from {store.name}.
          </p>
        )
      )}
    </div>
  );
}
