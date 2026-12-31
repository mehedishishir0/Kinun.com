"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { PromoShowcaseBanner } from "@/components/ui/PromoShowcaseBanner";
import { apiRequest } from "@/lib/api";
import { HERO_SLIDES, SIDE_PROMO_BANNERS } from "@/data/home";

interface LiveHeroSlide {
  id: string;
  source?: "ADMIN" | "SELLER";
  image: string;
  href: string;
  alt: string;
  label: string;
}

const FALLBACK_SLIDES: LiveHeroSlide[] = HERO_SLIDES.map((s) => ({
  id: s.id,
  source: "ADMIN",
  image: s.image,
  href: s.href,
  alt: s.alt,
  label: s.label,
}));

const AUTO_SLIDE_MS = 4500;
const DRAG_THRESHOLD_PX = 50;
const CLICK_CANCEL_PX = 8;

export function HeroSection() {
  const [slides, setSlides] = useState<LiveHeroSlide[]>(FALLBACK_SLIDES);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);

  const startXRef = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);
  const didDragRef = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          slides: Array<{
            id: string;
            source: "ADMIN" | "SELLER";
            imageUrl: string;
            targetUrl: string;
            alt: string;
          }>;
        }>("/banners/public", { method: "GET", cache: "no-store" });
        if (!active || !res.slides || res.slides.length === 0) return;
        setSlides(
          res.slides.map((item, idx) => ({
            id: item.id,
            source: item.source,
            image: item.imageUrl,
            href: item.targetUrl,
            alt: item.alt || `Featured banner ${idx + 1}`,
            label: `Go to slide ${idx + 1}`,
          }))
        );
        setActiveIndex(0);
      } catch {
        // Keep static fallback slides if backend is unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const slideCount = slides.length;

  useEffect(() => {
    if (isPaused || isDragging) return;
    if (
      typeof window !== "undefined" && 
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_SLIDE_MS);

    return () => window.clearInterval(id);
  }, [isPaused, isDragging, slideCount]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[role='tablist']")) return;

    startXRef.current = event.clientX;
    dragOffsetRef.current = 0;
    didDragRef.current = false;
    setIsDragging(true);
    setDragOffset(0);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const deltaX = event.clientX - startXRef.current;

    if (Math.abs(deltaX) > CLICK_CANCEL_PX && !didDragRef.current) {
      didDragRef.current = true;
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    }

    // Add gentle resistance at the first and last slide edges
    const isPullingPastStart = activeIndex === 0 && deltaX > 0;
    const isPullingPastEnd = activeIndex === slideCount - 1 && deltaX < 0;
    const adjustedDelta =
      isPullingPastStart || isPullingPastEnd ? deltaX * 0.35 : deltaX;

    dragOffsetRef.current = adjustedDelta;
    setDragOffset(adjustedDelta);
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const delta = dragOffsetRef.current;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (delta <= -DRAG_THRESHOLD_PX) {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    } else if (delta >= DRAG_THRESHOLD_PX) {
      setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
    }

    startXRef.current = null;
    dragOffsetRef.current = 0;
    setDragOffset(0);
    setIsDragging(false);
  };

  const handleLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    slide: LiveHeroSlide
  ) => {
    if (didDragRef.current) {
      event.preventDefault();
      didDragRef.current = false;
      return;
    }
    if (slide.source === "SELLER") {
      void apiRequest(`/banners/public/${slide.id}/click`, {
        method: "POST",
      }).catch(() => undefined);
    }
  };

  return (
    <section aria-label="Featured promotions">
      <Container className="pt-4 md:pt-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2.035fr)_minmax(0,1fr)]">
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            className={`relative aspect-[16/9] w-full touch-pan-y select-none overflow-hidden border border-border bg-surface-subtle lg:aspect-auto lg:h-[460px] ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            <div
              className={`flex h-full w-full ${
                isDragging
                  ? "transition-none"
                  : "transition-transform duration-500 ease-enter"
              }`}
              style={{
                transform: `translate3d(calc(-${activeIndex * 100}% + ${dragOffset}px), 0, 0)`,
              }}
            >
              {slides.map((slide, index) => (
                <Link
                  key={slide.id}
                  href={slide.href}
                  draggable={false}
                  onClick={(e) => handleLinkClick(e, slide)}
                  aria-label={slide.alt}
                  tabIndex={index === activeIndex ? 0 : -1}
                  className="relative block h-full w-full shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  <Image
                    src={slide.image}
                    alt={slide.alt}
                    fill
                    unoptimized={slide.image.startsWith("http")}
                    draggable={false}
                    priority={index === 0}
                    quality={90}
                    sizes="(max-width: 1023px) 100vw, 66vw"
                    className="pointer-events-none object-cover"
                  />
                </Link>
              ))}
            </div>

            <div
              className="absolute bottom-4 left-4 z-10 flex items-center gap-2"
              role="tablist"
              aria-label="Banner slides"
            >
              {slides.map((slide, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={slide.label}
                    onClick={() => setActiveIndex(index)}
                    className={`h-2 cursor-pointer transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-on-primary ${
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
            {SIDE_PROMO_BANNERS.map((banner, index) => (
              <PromoShowcaseBanner
                key={banner.id}
                banner={banner}
                staggerMs={index * 1100}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
