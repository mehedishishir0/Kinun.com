"use client";

import {
  useEffect,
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
  Loader2,
  Pause,
  Play,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

type AdminBannerStatus = "LIVE" | "PAUSED";

interface AdminBannerItem {
  id: string;
  imageUrl: string;
  publicId: string | null;
  targetUrl: string;
  altText: string | null;
  status: AdminBannerStatus;
  sortOrder: number;
  createdAt: string;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AdminBannersClient() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [banners, setBanners] = useState<AdminBannerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [publicId, setPublicId] = useState<string | null>(null);
  const [targetUrl, setTargetUrl] = useState("");
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ banners: AdminBannerItem[] }>(
          "/admin/banners",
          { method: "GET" }
        );
        if (!active) return;
        setBanners(res.banners ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError ? err.message : "Could not load banners."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleImageSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await apiRequest<{ url: string; publicId: string }>(
        "/upload/image?folder=banners",
        {
          method: "POST",
          body: formData,
        }
      );
      setImageUrl(uploaded.url);
      setPublicId(uploaded.publicId);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not upload banner image."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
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

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ banner: AdminBannerItem }>(
        "/admin/banners",
        {
          method: "POST",
          body: JSON.stringify({
            imageUrl,
            publicId: publicId ?? undefined,
            targetUrl: cleanUrl,
          }),
        }
      );
      setBanners((prev) => [res.banner, ...prev]);
      setImageUrl(null);
      setPublicId(null);
      setTargetUrl("");
      notify("success", "Banner published to homepage hero.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not publish banner."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleStatus = async (banner: AdminBannerItem) => {
    const nextStatus: AdminBannerStatus =
      banner.status === "LIVE" ? "PAUSED" : "LIVE";
    setBusyId(banner.id);
    try {
      const res = await apiRequest<{ banner: AdminBannerItem }>(
        `/admin/banners/${banner.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setBanners((prev) =>
        prev.map((item) => (item.id === banner.id ? res.banner : item))
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const moveBanner = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= banners.length) return;
    const next = [...banners];
    const temp = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = temp;
    setBanners(next);

    try {
      const res = await apiRequest<{ banners: AdminBannerItem[] }>(
        "/admin/banners/reorder",
        {
          method: "PATCH",
          body: JSON.stringify({ ids: next.map((b) => b.id) }),
        }
      );
      setBanners(res.banners ?? next);
    } catch (err) {
      setBanners(banners);
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not reorder banners."
      );
    }
  };

  const deleteBanner = async (id: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/admin/banners/${id}`, { method: "DELETE" });
      setBanners((prev) => prev.filter((item) => item.id !== id));
      notify("success", "Banner deleted.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete banner."
      );
    } finally {
      setBusyId(null);
    }
  };

  const liveCount = banners.filter((b) => b.status === "LIVE").length;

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
          onSubmit={(e) => void handlePublish(e)}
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
              onChange={(e) => void handleImageSelect(e)}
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
                  {isUploading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-[12px]">Uploading image...</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus
                        className="h-5 w-5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="text-[12px]">
                        1280 &times; 480 recommended
                      </span>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="mx-auto inline-flex h-8 cursor-pointer items-center border border-border-strong bg-surface px-3.5 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-50"
              >
                {isUploading
                  ? "Uploading..."
                  : imageUrl
                    ? "Change Banner"
                    : "Upload Banner"}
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
            disabled={isSubmitting || isUploading}
            className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Publish to Hero Section</span>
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

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-on-surface-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading banners...</span>
            </div>
          ) : banners.length === 0 ? (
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
                        unoptimized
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
                            banner.status === "LIVE"
                              ? "bg-success-container text-success-text"
                              : "bg-accent-container text-on-accent-container"
                          }`}
                        >
                          {banner.status === "LIVE" ? "Live" : "Paused"}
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
                        Added {formatDate(banner.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void moveBanner(index, -1)}
                      disabled={index === 0 || busyId === banner.id}
                      aria-label="Move banner up"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void moveBanner(index, 1)}
                      disabled={
                        index === banners.length - 1 || busyId === banner.id
                      }
                      aria-label="Move banner down"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={busyId === banner.id}
                      onClick={() => void toggleStatus(banner)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-50"
                    >
                      {banner.status === "LIVE" ? (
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
                      disabled={busyId === banner.id}
                      onClick={() => void deleteBanner(banner.id)}
                      aria-label={`Delete banner ${banner.targetUrl}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text disabled:opacity-50"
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
