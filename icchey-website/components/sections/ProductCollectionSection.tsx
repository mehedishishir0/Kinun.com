"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductCardSkeleton } from "@/components/ui/ProductCardSkeleton";
import { COLLECTION_PRODUCTS, COLLECTION_TABS } from "@/data/home";
import { PRODUCTS_CATALOG } from "@/data/products";
import type { CollectionProduct, CollectionTabKey } from "@/types/marketplace";

const INITIAL_BATCH_SIZE = 8;
const LOAD_MORE_BATCH_SIZE = 4;
const LOAD_DELAY_MS = 650;
const TAB_SWITCH_DELAY_MS = 320;

const CATALOG_POOL: CollectionProduct[] = PRODUCTS_CATALOG.map((product) => ({
  id: product.slug,
  seller: product.seller.name,
  title: product.title,
  image: product.images[0].src,
  images: product.images.map((img) => img.src),
  price: product.price,
  soldCount: product.soldCount,
  href: `/products/${product.slug}`,
}));

function getFeedSource(tab: CollectionTabKey): CollectionProduct[] {
  const curated = COLLECTION_PRODUCTS[tab];
  const seen = new Set<string>();
  const unique: CollectionProduct[] = [];

  for (const item of [...curated, ...CATALOG_POOL]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }

  return unique;
}

export function ProductCollectionSection() {
  const [activeTab, setActiveTab] = useState<CollectionTabKey>("trending");
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH_SIZE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSwitchingTab, setIsSwitchingTab] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const source = useMemo(() => getFeedSource(activeTab), [activeTab]);
  const items = source.slice(0, visibleCount);
  const hasMore = visibleCount < source.length;
  const pendingSkeletonCount = Math.min(
    LOAD_MORE_BATCH_SIZE,
    Math.max(0, source.length - visibleCount)
  );

  const clearPendingTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleTabChange = (nextTab: CollectionTabKey) => {
    if (nextTab === activeTab) return;
    clearPendingTimer();
    setActiveTab(nextTab);
    setVisibleCount(INITIAL_BATCH_SIZE);
    setIsLoadingMore(false);
    setIsSwitchingTab(true);

    timerRef.current = window.setTimeout(() => {
      setIsSwitchingTab(false);
      timerRef.current = null;
    }, TAB_SWITCH_DELAY_MS);
  };

  const loadMore = useCallback(() => {
    if (!hasMore || isLoadingMore || isSwitchingTab) return;
    setIsLoadingMore(true);

    clearPendingTimer();
    timerRef.current = window.setTimeout(() => {
      setVisibleCount((prev) =>
        Math.min(prev + LOAD_MORE_BATCH_SIZE, source.length)
      );
      setIsLoadingMore(false);
      timerRef.current = null;
    }, LOAD_DELAY_MS);
  }, [hasMore, isLoadingMore, isSwitchingTab, source.length]);

  useEffect(() => {
    if (!hasMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "240px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  useEffect(() => {
    return () => clearPendingTimer();
  }, []);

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
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div
          role="tabpanel"
          aria-busy={isSwitchingTab || isLoadingMore}
          className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4"
        >
          {isSwitchingTab
            ? Array.from({ length: INITIAL_BATCH_SIZE }).map((_, index) => (
                <ProductCardSkeleton key={`switch-skeleton-${index}`} />
              ))
            : items.map((product, index) => (
                <ProductCard
                  key={`${activeTab}-${product.id}`}
                  product={product}
                  index={index}
                />
              ))}

          {isLoadingMore &&
            !isSwitchingTab &&
            Array.from({ length: pendingSkeletonCount }).map((_, index) => (
              <ProductCardSkeleton key={`more-skeleton-${index}`} />
            ))}
        </div>

        {hasMore ? (
          <div ref={sentinelRef} aria-hidden="true" className="h-4 w-full" />
        ) : (
          !isSwitchingTab && (
            <p className="mt-6 text-center text-[13px] font-normal leading-[18px] text-on-surface-muted tabular-nums">
              You&apos;ve seen all {source.length} products.
            </p>
          )
        )}
      </Container>
    </section>
  );
}
