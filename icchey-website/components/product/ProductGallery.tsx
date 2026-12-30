"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Package,
  PlayCircle,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ProductMediaImage } from "@/types/marketplace";

interface ProductGalleryProps {
  images: ProductMediaImage[];
  videoUrl: string;
  videoPoster: string;
  discountBadge: string;
  productTitle: string;
}

export function ProductGallery({
  images,
  videoUrl,
  videoPoster,
  discountBadge,
  productTitle,
}: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isVideoActive, setIsVideoActive] = useState(false);
  const [isHoverZoomed, setIsHoverZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);

  const activeImage = images[selectedIndex] ?? images[0];
  const hasVideo = Boolean(videoUrl);
  const hasImages = images.length > 0;

  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsLightboxOpen(false);
        setLightboxZoom(1);
      } else if (event.key === "ArrowRight") {
        setSelectedIndex((prev) => (prev + 1) % images.length);
      } else if (event.key === "ArrowLeft") {
        setSelectedIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLightboxOpen, images.length]);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  };

  const openLightbox = () => {
    if (isVideoActive) return;
    setLightboxZoom(1);
    setIsLightboxOpen(true);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full overflow-hidden border border-border bg-surface">
        {isVideoActive && hasVideo ? (
          <video
            key={videoUrl}
            src={videoUrl}
            poster={videoPoster}
            controls
            autoPlay
            playsInline
            className="h-full w-full bg-primary object-cover"
            aria-label={`${productTitle} product video`}
          />
        ) : !hasImages ? (
          <div className="flex h-full w-full items-center justify-center bg-surface-subtle text-on-surface-muted">
            <Package className="h-12 w-12" strokeWidth={1.35} aria-hidden="true" />
          </div>
        ) : (
          <div
            onMouseEnter={() => setIsHoverZoomed(true)}
            onMouseLeave={() => setIsHoverZoomed(false)}
            onMouseMove={handleMouseMove}
            onClick={openLightbox}
            className="relative h-full w-full cursor-zoom-in overflow-hidden"
            role="button"
            tabIndex={0}
            aria-label="Click to open zoomed image view"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openLightbox();
              }
            }}
          >
            <Image
              src={activeImage.src}
              alt={activeImage.alt}
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 48vw"
              style={{
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              }}
              className={`object-contain p-2 transition-transform duration-150 ease-out sm:p-0 sm:object-cover ${
                isHoverZoomed ? "lg:scale-[2.15]" : "scale-100"
              }`}
            />
          </div>
        )}

        {discountBadge && (
          <span className="pointer-events-none absolute left-3 top-3 bg-error-container px-2.5 py-1 text-[12px] font-semibold leading-4 tracking-[0.25px] text-error-text tabular-nums">
            {discountBadge}
          </span>
        )}

        {!isVideoActive && hasImages && (
          <button
            type="button"
            onClick={openLightbox}
            aria-label="Zoom product image"
            className="absolute bottom-3 right-3 flex h-10 w-10 cursor-pointer items-center justify-center border border-border bg-surface text-primary shadow-card transition-colors duration-150 ease-out hover:bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {images.map((image, index) => {
          const isSelected = !isVideoActive && selectedIndex === index;
          return (
            <button
              key={`${image.src}-${index}`}
              type="button"
              onClick={() => {
                setIsVideoActive(false);
                setSelectedIndex(index);
              }}
              aria-label={`View image ${index + 1}`}
              aria-pressed={isSelected}
              className={`relative aspect-square w-full cursor-pointer overflow-hidden bg-surface transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isSelected
                  ? "border-2 border-primary"
                  : "border border-border hover:border-primary"
              }`}
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(max-width: 1023px) 25vw, 12vw"
                className="object-cover"
              />
            </button>
          );
        })}

        {hasVideo && (
          <button
            type="button"
            onClick={() => setIsVideoActive(true)}
            aria-label="Play product video"
            aria-pressed={isVideoActive}
            className={`flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 bg-surface-subtle text-primary transition-colors duration-150 ease-out hover:bg-primary-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              isVideoActive
                ? "border-2 border-primary"
                : "border border-border hover:border-primary"
            }`}
          >
            <PlayCircle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12px] font-medium leading-4">Video</span>
          </button>
        )}
      </div>

      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${productTitle} zoomed gallery`}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-primary/90 p-4"
          onClick={() => {
            setIsLightboxOpen(false);
            setLightboxZoom(1);
          }}
        >
          <div
            className="relative flex h-[78vh] w-full max-w-[900px] items-center justify-center overflow-hidden bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-full w-full overflow-auto">
              <div
                className="relative mx-auto flex h-full w-full items-center justify-center transition-transform duration-200 ease-out"
                style={{ transform: `scale(${lightboxZoom})` }}
              >
                <Image
                  src={activeImage.src}
                  alt={activeImage.alt}
                  fill
                  sizes="90vw"
                  className="object-contain p-4"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setSelectedIndex(
                  (prev) => (prev - 1 + images.length) % images.length
                )
              }
              aria-label="Previous image"
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:bg-surface-subtle"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedIndex((prev) => (prev + 1) % images.length)
              }
              aria-label="Next image"
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:bg-surface-subtle"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="mt-4 flex items-center gap-2 bg-surface p-2 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxZoom((z) => Math.max(1, z - 0.5))}
              aria-label="Zoom out"
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-border text-primary hover:bg-surface-subtle"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-12 text-center text-[13px] font-medium text-primary tabular-nums">
              {Math.round(lightboxZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setLightboxZoom((z) => Math.min(3, z + 0.5))}
              aria-label="Zoom in"
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-border text-primary hover:bg-surface-subtle"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLightboxOpen(false);
                setLightboxZoom(1);
              }}
              aria-label="Close zoom view"
              className="ml-2 flex h-9 cursor-pointer items-center gap-1 bg-primary px-3 text-[13px] font-medium text-on-primary hover:bg-primary-hover"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
