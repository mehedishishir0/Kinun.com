"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PromoBanner } from "@/types/marketplace";

interface PromoShowcaseBannerProps {
  banner: PromoBanner;
  staggerMs?: number;
}

export function PromoShowcaseBanner({
  banner,
  staggerMs = 0,
}: PromoShowcaseBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const count = banner.products.length;

  useEffect(() => {
    if (isPaused || count <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let intervalId: number | null = null;
    const timeoutId = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % count);
      intervalId = window.setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % count);
      }, banner.intervalMs);
    }, banner.intervalMs + staggerMs);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [isPaused, count, banner.intervalMs, staggerMs]);

  const activeProduct = banner.products[activeIndex] ?? banner.products[0];

  return (
    <Link
      href={banner.href}
      aria-label={banner.alt}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="group relative block aspect-[16/9] w-full overflow-hidden border border-accent/40 bg-primary shadow-card transition-shadow duration-200 hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:aspect-auto lg:h-full"
    >
      {/* Full Graphic Banner Image (text, offer & CTA baked inside) */}
      <Image
        src={banner.image}
        alt={banner.alt}
        fill
        quality={90}
        sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
        className="object-cover transition-transform duration-500 ease-enter group-hover:scale-[1.03]"
      />

      {/* Diagonal animated golden light sheen */}
      <div
        aria-hidden="true"
        className="animate-promo-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-accent-container/25 to-transparent"
      />

      {/* Floating Cycling Product Cutout centered directly above left 3D gold pedestal */}
      <div className="pointer-events-none absolute bottom-[15%] left-0 top-[6%] flex w-[48%] items-center justify-center">
        <div className="animate-promo-float relative h-full w-full p-2 sm:p-3">
          <div
            key={`${banner.id}-${activeIndex}`}
            className="animate-promo-in relative h-full w-full"
          >
            <Image
              src={activeProduct.src}
              alt={activeProduct.alt}
              fill
              loading="eager"
              sizes="(max-width: 639px) 45vw, 18vw"
              className="object-contain drop-shadow-[0_14px_20px_rgba(15,23,42,0.65)]"
            />
          </div>
        </div>
      </div>

      {/* Tiny product rotation indicator dots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-4 z-10 flex items-center gap-1"
      >
        {banner.products.map((product, index) => (
          <span
            key={product.src}
            className={`h-1 rounded-full transition-all duration-300 ${
              index === activeIndex
                ? "w-3.5 bg-accent"
                : "w-1 bg-on-primary/45"
            }`}
          />
        ))}
      </div>
    </Link>
  );
}
