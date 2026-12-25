"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { HERO_SLIDES, SIDE_PROMO_BANNERS } from "@/data/home";

const AUTO_SLIDE_MS = 5000;

export function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const handlePrev = () => {
    setActiveIndex(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, AUTO_SLIDE_MS);

    return () => window.clearInterval(id);
  }, [isPaused]);

  const activeSlide = HERO_SLIDES[activeIndex];

  return (
    <section aria-label="Featured promotions">
      <Container className="pt-4 md:pt-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2.035fr)_minmax(0,1fr)]">
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-border bg-surface-subtle lg:aspect-auto lg:h-[460px]"
          >
            <Link
              href={activeSlide.href}
              aria-label={activeSlide.alt}
              className="relative block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              {HERO_SLIDES.map((slide, index) => {
                const isActive = index === activeIndex;
                return (
                  <Image
                    key={slide.id}
                    src={slide.image}
                    alt={slide.alt}
                    fill
                    priority={index === 0}
                    quality={90}
                    sizes="(max-width: 1023px) 100vw, 66vw"
                    className={`object-cover transition-opacity duration-700 ease-enter ${
                      isActive ? "opacity-100" : "pointer-events-none opacity-0"
                    }`}
                  />
                );
              })}
            </Link>

            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg bg-surface/90 text-primary shadow-card transition-colors duration-150 ease-out hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ChevronLeft
                className="h-5 w-5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg bg-surface/90 text-primary shadow-card transition-colors duration-150 ease-out hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ChevronRight
                className="h-5 w-5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <div
              className="absolute bottom-4 left-4 z-10 flex items-center gap-2"
              role="tablist"
              aria-label="Banner slides"
            >
              {HERO_SLIDES.map((slide, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={slide.label}
                    onClick={() => setActiveIndex(index)}
                    className={`h-2 cursor-pointer rounded-full transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-on-primary ${
                      isActive
                        ? "w-6 bg-accent"
                        : "w-2 bg-surface/70 hover:bg-surface"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:h-[460px] lg:grid-cols-1 lg:grid-rows-2">
            {SIDE_PROMO_BANNERS.map((banner) => (
              <Link
                key={banner.id}
                href={banner.href}
                aria-label={banner.alt}
                className="group relative block aspect-[16/9] w-full overflow-hidden rounded-lg border border-border bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary lg:aspect-auto lg:h-full"
              >
                <Image
                  src={banner.image}
                  alt={banner.alt}
                  fill
                  quality={90}
                  sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                  className="object-cover transition-transform duration-300 ease-enter group-hover:scale-[1.02]"
                />
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
