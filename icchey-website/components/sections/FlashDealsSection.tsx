"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { FlashDealCard } from "@/components/ui/FlashDealCard";
import type { FlashDealProduct } from "@/types/marketplace";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

const AUTO_SLIDE_INTERVAL_MS = 3200;
const CARD_GAP_PX = 10; // matches gap-2.5

interface ApiPublicFlashDealProduct {
  id: string;
  productId: string;
  slug: string;
  title: string;
  storeName: string;
  images: string[];
  flashPrice: number;
  originalPrice: number;
  discountPercent: number;
  discountLabel: string;
  rating: number;
  reviewCount: number;
  totalStock: number;
}

interface ApiActiveFlashDealsResponse {
  campaign: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    remainingSeconds: number;
  } | null;
  products: ApiPublicFlashDealProduct[];
}

function formatTaka(amount: number): string {
  return `৳${new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(amount)))}`;
}

export function FlashDealsSection() {
  const [data, setData] = useState<ApiActiveFlashDealsResponse | null>(null);
  const [canScroll, setCanScroll] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const loadActiveDeals = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`${API_BASE_URL}/flash-deals/active`, {
        method: "GET",
        signal,
      });
      if (!response.ok) {
        setData({ campaign: null, products: [] });
        return;
      }
      const payload = (await response.json()) as ApiActiveFlashDealsResponse;
      setData(payload);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setData({ campaign: null, products: [] });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      await loadActiveDeals(controller.signal);
    })();
    return () => controller.abort();
  }, [loadActiveDeals]);

  const deals = useMemo<FlashDealProduct[]>(() => {
    if (!data?.products) return [];
    return data.products.map((item) => ({
      id: item.id,
      title: item.title,
      image: item.images[0] ?? "",
      images: item.images,
      discountLabel: item.discountLabel,
      rating: Number(item.rating || 0).toFixed(1),
      reviewCount: item.reviewCount ?? 0,
      price: formatTaka(item.flashPrice),
      originalPrice: formatTaka(item.originalPrice),
      href: `/products/${item.slug}`,
    }));
  }, [data]);

  const updateScrollable = useCallback(() => {
    const track = trackRef.current;
    if (!track) {
      setCanScroll(false);
      return;
    }
    setCanScroll(track.scrollWidth > track.clientWidth + 4);
  }, []);

  useEffect(() => {
    updateScrollable();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScrollable);
    observer.observe(track);
    return () => observer.disconnect();
  }, [deals.length, updateScrollable]);

  const slideBy = useCallback((direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const firstItem = track.firstElementChild as HTMLElement | null;
    const step = (firstItem?.offsetWidth ?? 180) + CARD_GAP_PX;
    const maxScrollLeft = track.scrollWidth - track.clientWidth;
    if (maxScrollLeft <= 4) return;

    if (direction === 1) {
      if (track.scrollLeft >= maxScrollLeft - 8) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: step, behavior: "smooth" });
      }
    } else {
      if (track.scrollLeft <= 8) {
        track.scrollTo({ left: maxScrollLeft, behavior: "smooth" });
      } else {
        track.scrollBy({ left: -step, behavior: "smooth" });
      }
    }
  }, []);

  useEffect(() => {
    if (!canScroll || isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      slideBy(1);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [canScroll, isPaused, slideBy]);

  const handleExpire = useCallback(() => {
    void loadActiveDeals();
  }, [loadActiveDeals]);

  if (!data?.campaign || deals.length === 0) {
    return null;
  }

  return (
    <section
      id="flash-deals"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <Container>
        <div className="border border-border bg-surface p-3 shadow-card sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border pb-2.5">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center bg-accent-container text-on-accent-container">
                  <Zap
                    className="h-4 w-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.02em] text-primary md:text-[20px]">
                  {data.campaign.title || "Flash Deals"}
                </h2>
              </div>

              <CountdownTimer
                key={data.campaign.id}
                endAt={data.campaign.endAt}
                onExpire={handleExpire}
              />
            </div>

            <div className="flex items-center gap-2">
              {canScroll && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => slideBy(-1)}
                    aria-label="Previous flash deals"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary hover:text-on-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => slideBy(1)}
                    aria-label="Next flash deals"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-border bg-surface text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary hover:text-on-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <Link
                href="/products"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pl-1 text-[13px] font-semibold leading-5 text-primary transition-opacity duration-150 ease-out hover:opacity-75"
              >
                <span>Shop All</span>
                <ArrowRight
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          <div
            ref={trackRef}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-[10px] overflow-x-auto scroll-smooth"
          >
            {deals.map((deal, index) => (
              <div
                key={deal.id}
                className="w-[calc((100%-10px)/2)] shrink-0 snap-start sm:w-[calc((100%-20px)/3)] md:w-[calc((100%-30px)/4)] lg:w-[calc((100%-50px)/6)]"
              >
                <FlashDealCard product={deal} index={index} />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
