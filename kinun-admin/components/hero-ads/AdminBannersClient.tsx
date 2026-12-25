"use client";

import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  ImagePlus,
  Link2,
  Pause,
  Play,
  Trash2,
  X,
} from "lucide-react";

type AdminBannerStatus = "Live" | "Paused";

interface AdminBannerItem {
  id: string;
  imageUrl: string;
  targetUrl: string;
  status: AdminBannerStatus;
  createdAt: string;
}

const INITIAL_BANNERS: AdminBannerItem[] = [
  {
    id: "ab-1",
    imageUrl: "/images/hero/hero-fashion.jpg",
    targetUrl: "/products?category=fashion",
    status: "Live",
    createdAt: "Dec 24, 2026",
  },
  {
    id: "ab-2",
    imageUrl: "/images/hero/hero-watch.jpg",
    targetUrl: "/products?category=watches",
    status: "Live",
    createdAt: "Dec 20, 2026",
  },
];

export function AdminBannersClient() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [banners, setBanners] = useState<AdminBannerItem[]>(INITIAL_BANNERS);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [targetUrl, setTargetUrl] = useState("");
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 2600);
  };

  const handleImageSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!imageUrl) {
      notify("error", "Upload a banner image first.");
      return;
    }
    const cleanUrl = targetUrl.trim();
    if (!cleanUrl) {
      notify("error", "Enter a target link URL.");
      return;
    }

    const today = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const next: AdminBannerItem = {
      id: `ab-${Date.now()}`,
      imageUrl,
      targetUrl: cleanUrl,
      status: "Live",
      createdAt: today,
    };

    setBanners((prev) => [next, ...prev]);
    setImageUrl(null);
    setTargetUrl("");
    notify("success", "Banner published to homepage hero.");
  };

  const toggleStatus = (id: string) => {
    setBanners((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === "Live" ? "Paused" : "Live" }
          : item
      )
    );
  };

  const moveBanner = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= banners.length) return;
    setBanners((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  const deleteBanner = (id: string) => {
    setBanners((prev) => prev.filter((item) => item.id !== id));
    notify("success", "Banner deleted.");
  };

  const liveCount = banners.filter((b) => b.status === "Live").length;

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Admin Banners
        </h1>
        <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
          {liveCount} Live
        </span>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:items-start">
        {/* Upload Form */}
        <form
          onSubmit={handlePublish}
          className="flex flex-col gap-4 border border-border border-t-2 border-t-primary bg-surface p-5 shadow-card sm:p-6"
        >
          <h2 className="border-b border-border pb-3 text-[15px] font-semibold text-primary">
            Add Homepage Hero Banner
          </h2>

          {/* Banner Image */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-primary">
              Banner Image (1280&times;480)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="sr-only"
            />
            <div className="flex flex-col gap-2.5 border border-dashed border-border-strong bg-surface-subtle/50 p-3">
              {imageUrl ? (
                <div className="relative aspect-[16/6] w-full overflow-hidden border border-border bg-surface">
                  <Image
                    src={imageUrl}
                    alt="Admin banner preview"
                    fill
                    unoptimized
                    sizes="400px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-1.5 bg-surface text-on-surface-muted">
                  <ImagePlus
                    className="h-5 w-5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="text-[12px]">1280 &times; 480 recommended</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mx-auto inline-flex h-8 cursor-pointer items-center border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary"
              >
                {imageUrl ? "Change Banner" : "Upload Banner"}
              </button>
            </div>
          </div>

          {/* Target Link */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-banner-link"
              className="text-[13px] font-medium text-primary"
            >
              Link URL
            </label>
            <div className="flex h-11 items-center border border-border-strong bg-surface px-3.5 focus-within:border-primary">
              <Link2
                className="h-4 w-4 shrink-0 text-on-surface-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="admin-banner-link"
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/products or /products/item-slug"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            Publish to Hero Section
          </button>
        </form>

        {/* Active Banners List */}
        <section className="overflow-hidden border border-border bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-primary">
              Uploaded Banners
            </h2>
            <span className="text-[12px] font-semibold text-on-surface-muted tabular-nums">
              {banners.length} Total
            </span>
          </div>

          {banners.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <ImagePlus
                className="h-6 w-6 text-on-surface-muted"
                strokeWidth={1.75}
              />
              <p className="text-[14px] text-on-surface-muted">
                No admin banners yet.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {banners.map((banner, index) => (
                <li
                  key={banner.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="relative aspect-[16/6] w-36 shrink-0 overflow-hidden border border-border bg-surface-subtle sm:w-44">
                      <Image
                        src={banner.imageUrl}
                        alt={banner.targetUrl}
                        fill
                        unoptimized={banner.imageUrl.startsWith("data:")}
                        sizes="176px"
                        className="object-cover"
                      />
                    </div>

                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-on-surface-muted tabular-nums">
                          #{index + 1}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${
                            banner.status === "Live"
                              ? "bg-success-container text-success-text"
                              : "bg-accent-container text-on-accent-container"
                          }`}
                        >
                          {banner.status}
                        </span>
                      </div>

                      <p className="inline-flex items-center gap-1.5 truncate text-[13px] font-semibold text-primary">
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0 text-on-surface-muted"
                          aria-hidden="true"
                        />
                        <span className="truncate">{banner.targetUrl}</span>
                      </p>

                      <p className="text-[12px] text-on-surface-muted tabular-nums">
                        Added {banner.createdAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveBanner(index, -1)}
                      disabled={index === 0}
                      aria-label="Move banner up"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => moveBanner(index, 1)}
                      disabled={index === banners.length - 1}
                      aria-label="Move banner down"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleStatus(banner.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
                    >
                      {banner.status === "Live" ? (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Live</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteBanner(banner.id)}
                      aria-label={`Delete banner ${banner.targetUrl}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : "border-error/20 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
