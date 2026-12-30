"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Package } from "lucide-react";

interface ProductImageCyclerProps {
  images: string[];
  alt: string;
  staggerIndex?: number;
  intervalMs?: number;
}

export function ProductImageCycler({
  images,
  alt,
  staggerIndex = 0,
  intervalMs = 4600,
}: ProductImageCyclerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const hasMultiple = images.length > 1;

  useEffect(() => {
    if (!hasMultiple || isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let intervalId: number | null = null;
    const initialDelay = (staggerIndex % 6) * 750;

    const timeoutId = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
      intervalId = window.setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % images.length);
      }, intervalMs);
    }, intervalMs + initialDelay);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [hasMultiple, isPaused, images.length, intervalMs, staggerIndex]);

  if (images.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface-subtle text-on-surface-muted">
        <Package className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {images.map((src, index) => {
        const isActive = index === activeIndex;
        return (
          <Image
            key={`${src}-${index}`}
            src={src}
            alt={index === 0 ? alt : `${alt} view ${index + 1}`}
            fill
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
            className={`object-cover transition-all duration-700 ease-enter group-hover:scale-[1.03] ${
              isActive ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          />
        );
      })}

      {hasMultiple && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1"
        >
          {images.map((src, index) => (
            <span
              key={`${src}-dot-${index}`}
              className={`h-1.5 transition-all duration-300 ${
                index === activeIndex
                  ? "w-3.5 bg-primary"
                  : "w-1.5 bg-surface/80"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
