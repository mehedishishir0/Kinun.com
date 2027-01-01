"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Package, RefreshCw } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductCardSkeleton } from "@/components/ui/ProductCardSkeleton";
import { getGuestInterestQueryParams } from "@/lib/interest-tracker";
import type { CollectionProduct, CollectionTabKey } from "@/types/marketplace";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

const COLLECTION_TABS: { key: CollectionTabKey; label: string }[] = [
  { key: "trending", label: "Trending Products" },
  { key: "best-sellers", label: "Best Sellers" },
  { key: "new-arrivals", label: "New Arrivals" },
];

function buildFeedUrl(tab: CollectionTabKey, page: number, limit: number): string {
  if (tab === "trending") {
    const params = getGuestInterestQueryParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return `${API_BASE_URL}/products/for-you?${params.toString()}`;
  }
  return `${API_BASE_URL}/products/feed?tab=${tab}&page=${page}&limit=${limit}`;
}

const INITIAL_BATCH_SIZE = 8;
const LOAD_MORE_BATCH_SIZE = 8;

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

function formatTaka(amount: number): string {
  return `৳${new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(amount)))}`;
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

export function ProductCollectionSection() {
  const [activeTab, setActiveTab] = useState<CollectionTabKey>("trending");
  const [items, setItems] = useState<CollectionProduct[]>([]);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const fetchBatch = useCallback(
    async (tab: CollectionTabKey, page: number, reset: boolean) => {
      if (reset) {
        abortRef.current?.abort();
        seenIdsRef.current = new Set();
        inFlightRef.current = false;
      } else if (inFlightRef.current) {
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;

      if (reset) {
        setIsInitialLoading(true);
        setError(null);
      } else {
        setIsLoadingMore(true);
      }

      const limit = reset ? INITIAL_BATCH_SIZE : LOAD_MORE_BATCH_SIZE;

      try {
        const response = await fetch(buildFeedUrl(tab, page, limit), {
          method: "GET",
          credentials: tab === "trending" ? "include" : "omit",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("Could not load products.");
        }
        const data = (await response.json()) as ApiFeedResponse;
        if (controller.signal.aborted) return;

        const mapped: CollectionProduct[] = [];
        for (const raw of data.items ?? []) {
          if (seenIdsRef.current.has(raw.id)) continue;
          seenIdsRef.current.add(raw.id);
          mapped.push(mapFeedItem(raw));
        }

        if (reset) {
          setItems(mapped);
          setTotal(typeof data.total === "number" ? data.total : mapped.length);
        } else {
          setItems((prev) => [...prev, ...mapped]);
        }
        setNextPage(data.nextPage);
        setHasMore(Boolean(data.hasMore && data.nextPage !== null));
        setError(null);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError("Unable to load products right now.");
        if (reset) {
          setItems([]);
          setHasMore(false);
          setNextPage(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          inFlightRef.current = false;
          setIsInitialLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    seenIdsRef.current = new Set();
    inFlightRef.current = true;

    (async () => {
      try {
        const response = await fetch(
          buildFeedUrl(activeTab, 1, INITIAL_BATCH_SIZE),
          {
            method: "GET",
            credentials: activeTab === "trending" ? "include" : "omit",
            signal: controller.signal,
          }
        );
        if (!response.ok) {
          throw new Error("Could not load products.");
        }
        const data = (await response.json()) as ApiFeedResponse;
        if (controller.signal.aborted) return;

        const mapped: CollectionProduct[] = [];
        for (const raw of data.items ?? []) {
          if (seenIdsRef.current.has(raw.id)) continue;
          seenIdsRef.current.add(raw.id);
          mapped.push(mapFeedItem(raw));
        }

        setItems(mapped);
        setTotal(typeof data.total === "number" ? data.total : mapped.length);
        setNextPage(data.nextPage);
        setHasMore(Boolean(data.hasMore && data.nextPage !== null));
        setError(null);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError("Unable to load products right now.");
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

    return () => {
      controller.abort();
    };
  }, [activeTab]);

  const loadMore = useCallback(() => {
    if (!hasMore || nextPage === null || isInitialLoading || isLoadingMore) {
      return;
    }
    void fetchBatch(activeTab, nextPage, false);
  }, [activeTab, fetchBatch, hasMore, isInitialLoading, isLoadingMore, nextPage]);

  const handleTabChange = (nextTab: CollectionTabKey) => {
    if (nextTab === activeTab) return;
    setIsInitialLoading(true);
    setIsLoadingMore(false);
    setError(null);
    setActiveTab(nextTab);
  };

  return (
    <section id="collections">
      <Container className="py-10 md:py-12">
        <div className="flex items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Product collections"
            className="no-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto"
          >
            {COLLECTION_TABS.map((tab) => {
              const isActive = tab.key === activeTab;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(tab.key)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap border px-4 py-2 text-[14px] font-medium leading-5 transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface text-on-surface hover:border-primary"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/products"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:text-accent"
          >
            <span>View All</span>
            <ArrowRight
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        </div>

        {error && items.length === 0 ? (
          <div className="mt-6 flex flex-col items-center gap-3 border border-border bg-surface px-6 py-12 text-center shadow-card">
            <p className="text-[13px] text-on-surface-muted">{error}</p>
            <button
              type="button"
              onClick={() => void fetchBatch(activeTab, 1, true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : !isInitialLoading && items.length === 0 ? (
          <div className="mt-6 flex flex-col items-center gap-2 border border-border bg-surface px-6 py-14 text-center shadow-card">
            <Package
              className="h-7 w-7 text-on-surface-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-[14px] font-medium text-primary">
              No products available yet
            </p>
            <p className="text-[13px] text-on-surface-muted">
              Approved seller products will appear here automatically.
            </p>
          </div>
        ) : (
          <div
            role="tabpanel"
            aria-busy={isInitialLoading || isLoadingMore}
            className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4"
          >
            {isInitialLoading
              ? Array.from({ length: INITIAL_BATCH_SIZE }).map((_, index) => (
                  <ProductCardSkeleton key={`init-skeleton-${index}`} />
                ))
              : items.map((product, index) => (
                  <ProductCard
                    key={`${activeTab}-${product.id}`}
                    product={product}
                    index={index}
                  />
                ))}

            {isLoadingMore &&
              !isInitialLoading &&
              Array.from({ length: LOAD_MORE_BATCH_SIZE }).map((_, index) => (
                <ProductCardSkeleton key={`more-skeleton-${index}`} />
              ))}
          </div>
        )}

        {hasMore ? (
          <div className="mt-8 flex flex-col items-center gap-2">
            {error && (
              <p className="text-[12px] text-error">{error}</p>
            )}
            <button
              type="button"
              onClick={loadMore}
              disabled={isLoadingMore}
              className="inline-flex h-10 min-w-[140px] cursor-pointer items-center justify-center gap-2 border border-primary bg-surface px-7 text-[14px] font-medium leading-5 text-primary transition-colors duration-150 ease-out hover:bg-primary hover:text-on-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingMore ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Loading...</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        ) : (
          !isInitialLoading &&
          items.length > 0 && (
            <p className="mt-6 text-center text-[13px] font-normal leading-[18px] text-on-surface-muted tabular-nums">
              You&apos;ve seen all {total ?? items.length}{" "}
              {(total ?? items.length) === 1 ? "product" : "products"}.
            </p>
          )
        )}
      </Container>
    </section>
  );
}
