"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { FlashDealCard } from "@/components/ui/FlashDealCard";
import type { FlashDealProduct } from "@/types/marketplace";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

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

  const handleExpire = useCallback(() => {
    void loadActiveDeals();
  }, [loadActiveDeals]);

  if (!data?.campaign || deals.length === 0) {
    return null;
  }

  return (
    <section id="flash-deals">
      <Container>
        <div className="border border-border bg-surface p-4 shadow-card sm:p-6">
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center bg-accent-container text-on-accent-container">
                  <Zap
                    className="h-5 w-5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary md:text-[26px] md:leading-8">
                  {data.campaign.title || "Flash Deals"}
                </h2>
              </div>

              <CountdownTimer
                key={data.campaign.id}
                endAt={data.campaign.endAt}
                onExpire={handleExpire}
              />
            </div>

            <Link
              href="/products"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px] font-semibold leading-5 text-primary transition-opacity duration-150 ease-out hover:opacity-75"
            >
              <span>Shop All Flash Deals</span>
              <ArrowRight
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {deals.map((deal, index) => (
              <FlashDealCard key={deal.id} product={deal} index={index} />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
