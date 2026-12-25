"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { HERO_SLIDES, SIDE_PROMO_BANNERS } from "@/data/home";

const AUTO_SLIDE_MS = 4500;
const DRAG_THRESHOLD_PX = 50;
const CLICK_CANCEL_PX = 8;

export function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);

  const startXRef = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);
  const didDragRef = useRef(false);

  const slideCount = HERO_SLIDES.length;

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

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (didDragRef.current) {
      event.preventDefault();
      didDragRef.current = false;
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
              {HERO_SLIDES.map((slide, index) => (
                <Link
                  key={slide.id}
                  href={slide.href}
                  draggable={false}
                  onClick={handleLinkClick}
                  aria-label={slide.alt}
                  tabIndex={index === activeIndex ? 0 : -1}
                  className="relative block h-full w-full shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  <Image
                    src={slide.image}
                    alt={slide.alt}
                    fill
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
            {SIDE_PROMO_BANNERS.map((banner) => (
              <Link
                key={banner.id}
                href={banner.href}
                aria-label={banner.alt}
                className="group relative block aspect-[16/9] w-full overflow-hidden border border-border bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary lg:aspect-auto lg:h-full"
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
