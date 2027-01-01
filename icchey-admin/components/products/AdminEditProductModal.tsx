"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import { Check, Loader2, Upload, X } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import type { AdminCategory, AdminProduct } from "@/types/admin";

interface AdminEditProductModalProps {
  product: AdminProduct;
  categories: AdminCategory[];
  onClose: () => void;
  onSaved: (updated: AdminProduct) => void;
}

const MAX_IMAGES = 6;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export function AdminEditProductModal({
  product,
  categories,
  onClose,
  onSaved,
}: AdminEditProductModalProps) {
  const [title, setTitle] = useState(product.title);
  const [brand, setBrand] = useState(product.brand ?? "");
  const [categoryId, setCategoryId] = useState(product.categoryId);
  const [status, setStatus] = useState<"ACTIVE" | "DRAFT">(product.status);
  const [description, setDescription] = useState(product.description ?? "");
  const [images, setImages] = useState<
    { url: string; publicId?: string | null }[]
  >(
    (product.images ?? []).map((img) => ({
      url: img.url,
      publicId: img.publicId ?? null,
    }))
  );
  const [variants, setVariants] = useState(() =>
    (product.variants ?? []).map((v) => ({
      id: v.id,
      attrs: v.attrs ?? {},
      price: String(v.price),
      salePrice: v.salePrice && v.salePrice > 0 ? String(v.salePrice) : "",
      stock: String(v.stock),
      sku: v.sku,
    }))
  );

  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, isSaving]);

  const uploadFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0 || isUploading) return;
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_IMAGES} images per product.`);
      return;
    }

    const allowedExts = /\.(jpe?g|png|webp|avif|gif)$/i;
    const validFiles: File[] = [];
    for (const file of rawFiles.slice(0, remaining)) {
      const isAvifByExt = /\.avif$/i.test(file.name);
      const ok =
        file.type === "image/jpeg" ||
        file.type === "image/png" ||
        file.type === "image/webp" ||
        file.type === "image/avif" ||
        file.type === "image/gif" ||
        (!file.type && allowedExts.test(file.name));

      if (!ok) {
        setError(
          "Only valid image files (JPEG, PNG, WebP, AVIF, GIF) are allowed."
        );
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError("Each image must be 5 MB or less.");
        continue;
      }
      validFiles.push(
        !file.type && isAvifByExt
          ? new File([file], file.name, { type: "image/avif" })
          : file
      );
    }

    if (validFiles.length === 0) return;

    setError(null);
    setIsUploading(true);
    try {
      const uploaded: { url: string; publicId?: string | null }[] = [];
      for (const file of validFiles) {
        const body = new FormData();
        body.append("file", file);
        const res = await apiRequest<{ url: string; publicId: string }>(
          "/upload/image?folder=products",
          { method: "POST", body }
        );
        uploaded.push({ url: res.url, publicId: res.publicId });
      }
      setImages((prev) => [...prev, ...uploaded].slice(0, MAX_IMAGES));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not upload image."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    await uploadFiles(files);
  };

  const handleDrop = async (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    await uploadFiles(Array.from(e.dataTransfer.files ?? []));
  };

  const updateVariant = (
    idx: number,
    field: "price" | "salePrice" | "stock" | "sku",
    value: string
  ) => {
    setVariants((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError("Product title must be at least 2 characters.");
      return;
    }

    const builtVariants = variants.map((v) => {
      const price = Number.parseFloat(v.price) || 0;
      const saleNum = Number.parseFloat(v.salePrice);
      const salePrice = saleNum > 0 ? saleNum : null;
      return {
        id: v.id,
        attrs: v.attrs,
        price,
        salePrice,
        stock: Math.max(0, Number.parseInt(v.stock, 10) || 0),
        sku: v.sku.trim() || `SKU-${Date.now()}`,
      };
    });

    if (builtVariants.length === 0 || builtVariants.some((v) => v.price <= 0)) {
      setError("Every variant must have a valid price greater than 0.");
      return;
    }
    if (
      builtVariants.some(
        (v) => v.salePrice !== null && v.salePrice >= v.price
      )
    ) {
      setError("Sale price must be lower than regular price.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiRequest<{ product: AdminProduct }>(
        `/admin/products/${product.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: title.trim(),
            brand: brand.trim(),
            categoryId,
            status,
            description,
            images,
            variants: builtVariants,
          }),
        }
      );
      onSaved(res.product);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update product."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Edit product"
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border border-border bg-surface shadow-card-hover"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-primary">
              Edit Product
            </h2>
            <p className="truncate text-[12px] text-on-surface-muted">
              Store: {product.seller.name}
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {error && (
              <div
                role="alert"
                className="border border-error/25 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="admin-edit-title"
                  className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted"
                >
                  Product Title
                </label>
                <input
                  id="admin-edit-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-edit-brand"
                  className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted"
                >
                  Brand
                </label>
                <input
                  id="admin-edit-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="admin-edit-category"
                    className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted"
                  >
                    Category
                  </label>
                  <select
                    id="admin-edit-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="h-10 border border-border-strong bg-surface px-2.5 text-[13px] text-primary focus:border-primary focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="admin-edit-status"
                    className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted"
                  >
                    Status
                  </label>
                  <select
                    id="admin-edit-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as "ACTIVE" | "DRAFT")
                    }
                    className="h-10 border border-border-strong bg-surface px-2.5 text-[13px] text-primary focus:border-primary focus:outline-none"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="DRAFT">Draft</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-edit-desc"
                className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted"
              >
                Description (HTML supported)
              </label>
              <textarea
                id="admin-edit-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="border border-border-strong bg-surface px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            {/* Images */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                  Images
                </span>
                <span className="text-[12px] text-on-surface-muted tabular-nums">
                  {images.length} / {MAX_IMAGES}
                </span>
              </div>

              {images.length < MAX_IMAGES && (
                <label
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setIsDragging(false);
                    }
                  }}
                  onDrop={(e) => void handleDrop(e)}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed px-4 py-4 text-center text-[12px] transition-colors ${
                    isDragging
                      ? "border-primary bg-accent-container/30 text-primary"
                      : "border-border-strong bg-surface-subtle/50 text-on-surface-muted hover:border-primary hover:text-primary"
                  }`}
                >
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif,.avif"
                    multiple
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                  />
                  {isUploading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <Upload className="h-4 w-4" strokeWidth={1.75} />
                  )}
                  <span>
                    {isUploading
                      ? "Uploading..."
                      : "Drag & drop images here, or click to upload (JPEG, PNG, WebP, AVIF, GIF)"}
                  </span>
                </label>
              )}

              {images.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="relative aspect-square overflow-hidden border border-border bg-surface-subtle"
                    >
                      <Image
                        src={img.url}
                        alt={`Image ${idx + 1}`}
                        fill
                        unoptimized
                        sizes="96px"
                        className="object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute left-0 top-0 bg-primary px-1.5 py-0.5 text-[9px] font-semibold uppercase text-on-primary">
                          Main
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove image ${idx + 1}`}
                        className="absolute right-1 top-1 flex h-5 w-5 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface hover:text-error"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Variants */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                Pricing, Stock &amp; Variants
              </span>
              <div className="overflow-x-auto border border-border">
                <table className="w-full min-w-[540px] text-left text-[12px]">
                  <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase text-on-surface-muted">
                    <tr>
                      <th className="px-3 py-2">Variant</th>
                      <th className="px-3 py-2">Price (৳)</th>
                      <th className="px-3 py-2">Sale Price (৳)</th>
                      <th className="px-3 py-2">Stock</th>
                      <th className="px-3 py-2">SKU</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {variants.map((v, idx) => {
                      const label =
                        Object.entries(v.attrs)
                          .map(([k, val]) => `${k}: ${val}`)
                          .join(" · ") || "Default";
                      return (
                        <tr key={v.id}>
                          <td className="px-3 py-2 font-medium text-primary">
                            {label}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={v.price}
                              onChange={(e) =>
                                updateVariant(idx, "price", e.target.value)
                              }
                              className="h-8 w-24 border border-border-strong bg-surface px-2 tabular-nums focus:border-primary focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={v.salePrice}
                              onChange={(e) =>
                                updateVariant(idx, "salePrice", e.target.value)
                              }
                              placeholder="Optional"
                              className="h-8 w-24 border border-border-strong bg-surface px-2 tabular-nums focus:border-primary focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={v.stock}
                              onChange={(e) =>
                                updateVariant(idx, "stock", e.target.value)
                              }
                              className="h-8 w-20 border border-border-strong bg-surface px-2 tabular-nums focus:border-primary focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={v.sku}
                              onChange={(e) =>
                                updateVariant(idx, "sku", e.target.value)
                              }
                              className="h-8 w-32 border border-border-strong bg-surface px-2 focus:border-primary focus:outline-none"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-subtle/40 px-5 py-3.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploading}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>{isSaving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
