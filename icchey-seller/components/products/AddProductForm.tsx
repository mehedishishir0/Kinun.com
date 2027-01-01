"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type {
  CategorySchema,
  EditableSellerProduct,
  ProductImageUpload,
  SellerProductStatus,
} from "@/types/seller";

const MAX_IMAGES = 6;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function buildVariantKey(attrs: Record<string, string>): string {
  return Object.entries(attrs)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join("|");
}

function generateCombinations(
  selectedOptions: Record<string, string[]>
): Record<string, string>[] {
  const entries = Object.entries(selectedOptions).filter(
    ([, values]) => values.length > 0
  );
  if (entries.length === 0) return [];

  return entries.reduce<Record<string, string>[]>(
    (acc, [key, values]) =>
      acc.flatMap((combo) => values.map((val) => ({ ...combo, [key]: val }))),
    [{}]
  );
}

function generateSku(title: string, attrs: Record<string, string>): string {
  const prefix = (title || "PRD")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 3)
    .toUpperCase();
  const suffix = Object.values(attrs)
    .map((v) => v.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase())
    .filter(Boolean)
    .join("-");
  return suffix ? `${prefix}-${suffix}` : prefix;
}

interface AddProductFormProps {
  initialProduct?: EditableSellerProduct;
}

export function AddProductForm({ initialProduct }: AddProductFormProps = {}) {
  const isEditMode = Boolean(initialProduct);
  const router = useRouter();
  const { addProduct, updateProduct } = useSellerProducts();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Build initial variant drafts & single pricing when editing
  const initialDraftMap = useMemo(() => {
    const map: Record<
      string,
      { id?: string; price: string; salePrice: string; stock: string; sku: string }
    > = {};
    if (initialProduct?.hasVariants) {
      for (const v of initialProduct.variants) {
        map[buildVariantKey(v.attrs)] = {
          id: v.id,
          price: String(v.price),
          salePrice: v.salePrice && v.salePrice > 0 ? String(v.salePrice) : "",
          stock: String(v.stock),
          sku: v.sku,
        };
      }
    }
    return map;
  }, [initialProduct]);

  const initialSingleVariant =
    initialProduct && !initialProduct.hasVariants
      ? initialProduct.variants[0]
      : undefined;

  // Basic Info
  const [title, setTitle] = useState(initialProduct?.title ?? "");
  const [brand, setBrand] = useState(initialProduct?.brand ?? "");
  const [description, setDescription] = useState(
    initialProduct?.description ?? ""
  );
  const [images, setImages] = useState<ProductImageUpload[]>(
    initialProduct?.images ?? []
  );
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isDraggingImages, setIsDraggingImages] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Category & Dynamic Schema
  const [categories, setCategories] = useState<CategorySchema[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId ?? "");
  const [specs, setSpecs] = useState<Record<string, string>>(
    initialProduct?.specs ?? {}
  );

  // Variants Toggle & Options
  const [hasVariants, setHasVariants] = useState(
    initialProduct ? initialProduct.hasVariants : true
  );
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string[]>
  >(initialProduct?.variantOptions ?? {});
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [variantDrafts, setVariantDrafts] = useState<
    Record<
      string,
      { id?: string; price: string; salePrice: string; stock: string; sku: string }
    >
  >(initialDraftMap);

  // Bulk Apply inputs
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");

  // Simple Single-Product Pricing (when hasVariants = false)
  const [singlePrice, setSinglePrice] = useState(
    initialSingleVariant ? String(initialSingleVariant.price) : ""
  );
  const [singleSalePrice, setSingleSalePrice] = useState(
    initialSingleVariant?.salePrice && initialSingleVariant.salePrice > 0
      ? String(initialSingleVariant.salePrice)
      : ""
  );
  const [singleStock, setSingleStock] = useState(
    initialSingleVariant ? String(initialSingleVariant.stock) : "10"
  );
  const [singleSku, setSingleSku] = useState(initialSingleVariant?.sku ?? "");

  const [status, setStatus] = useState<SellerProductStatus>(
    initialProduct?.status === "DRAFT" ? "Draft" : "Active"
  );
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const data = await apiRequest<{ categories: CategorySchema[] }>(
        "/categories",
        { method: "GET" }
      );
      return { categories: data.categories, error: null as string | null };
    } catch (err) {
      return {
        categories: [] as CategorySchema[],
        error:
          err instanceof ApiError
            ? err.message
            : "Could not load categories.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadCategories();
      if (!active) return;
      setCategories(result.categories);
      setCategoriesError(result.error);
      if (!initialProduct && result.categories.length > 0) {
        setCategoryId(result.categories[0].id);
      }
      setIsLoadingCategories(false);
    })();
    return () => {
      active = false;
    };
  }, [loadCategories, initialProduct]);

  const handleRetryCategories = async () => {
    setIsLoadingCategories(true);
    setCategoriesError(null);
    const result = await loadCategories();
    setCategories(result.categories);
    setCategoriesError(result.error);
    if (result.categories.length > 0 && !categoryId) {
      setCategoryId(result.categories[0].id);
    }
    setIsLoadingCategories(false);
  };

  const activeCategory: CategorySchema | null = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? categories[0] ?? null,
    [categories, categoryId]
  );

  const combinations = useMemo(() => {
    if (!hasVariants) return [];
    return generateCombinations(selectedOptions);
  }, [hasVariants, selectedOptions]);

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    setSpecs({});
    setSelectedOptions({});
    setCustomInputs({});
    setVariantDrafts({});
    setError(null);
  };

  const uploadFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0 || isUploadingImages) return;

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_IMAGES} images per product.`);
      return;
    }

    const allowedExts = /\.(jpe?g|png|webp|avif|gif)$/i;
    const validFiles: File[] = [];
    for (const file of rawFiles.slice(0, remaining)) {
      const isAvifByExt = /\.avif$/i.test(file.name);
      const isAllowedType =
        file.type === "image/jpeg" ||
        file.type === "image/png" ||
        file.type === "image/webp" ||
        file.type === "image/avif" ||
        file.type === "image/gif" ||
        (!file.type && allowedExts.test(file.name));

      if (!isAllowedType) {
        setError(
          "Only valid image files (JPEG, PNG, WebP, AVIF, GIF) are allowed."
        );
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError("Each image must be 5 MB or less.");
        continue;
      }

      // Some browsers leave file.type empty for .avif files
      if (!file.type && isAvifByExt) {
        validFiles.push(new File([file], file.name, { type: "image/avif" }));
      } else {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) return;

    setError(null);
    setIsUploadingImages(true);
    try {
      const uploaded: ProductImageUpload[] = [];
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
        err instanceof ApiError
          ? err.message
          : "Could not upload product image. Please try again."
      );
    } finally {
      setIsUploadingImages(false);
    }
  };

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    await uploadFiles(files);
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isUploadingImages && images.length < MAX_IMAGES) {
      setIsDraggingImages(true);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDraggingImages && !isUploadingImages && images.length < MAX_IMAGES) {
      setIsDraggingImages(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDraggingImages(false);
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingImages(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    await uploadFiles(files);
  };

  const toggleVariantOption = (attrKey: string, value: string) => {
    setSelectedOptions((prev) => {
      const existing = prev[attrKey] ?? [];
      const nextValues = existing.includes(value)
        ? existing.filter((v) => v !== value)
        : [...existing, value];
      return { ...prev, [attrKey]: nextValues };
    });
  };

  const addCustomOption = (attrKey: string) => {
    const raw = (customInputs[attrKey] ?? "").trim();
    if (!raw) return;
    setSelectedOptions((prev) => {
      const existing = prev[attrKey] ?? [];
      if (existing.includes(raw)) return prev;
      return { ...prev, [attrKey]: [...existing, raw] };
    });
    setCustomInputs((prev) => ({ ...prev, [attrKey]: "" }));
  };

  const updateVariantCell = (
    key: string,
    field: "price" | "salePrice" | "stock" | "sku",
    value: string
  ) => {
    setVariantDrafts((prev) => ({
      ...prev,
      [key]: {
        id: prev[key]?.id,
        price: prev[key]?.price ?? "",
        salePrice: prev[key]?.salePrice ?? "",
        stock: prev[key]?.stock ?? "10",
        sku: prev[key]?.sku ?? "",
        [field]: value,
      },
    }));
  };

  const applyBulk = () => {
    if (!bulkPrice.trim() && !bulkStock.trim()) return;
    setVariantDrafts((prev) => {
      const next = { ...prev };
      for (const combo of combinations) {
        const key = buildVariantKey(combo);
        next[key] = {
          id: prev[key]?.id,
          price: bulkPrice.trim() ? bulkPrice : prev[key]?.price ?? "",
          salePrice: prev[key]?.salePrice ?? "",
          stock: bulkStock.trim() ? bulkStock : prev[key]?.stock ?? "10",
          sku: prev[key]?.sku ?? generateSku(title, combo),
        };
      }
      return next;
    });
  };

  // Summary Metrics
  const summaryStats = useMemo(() => {
    if (!hasVariants) {
      const price = Number.parseFloat(singlePrice) || 0;
      const sale = Number.parseFloat(singleSalePrice) || 0;
      const effective = sale > 0 ? sale : price;
      return {
        variantCount: 1,
        totalStock: Number.parseInt(singleStock, 10) || 0,
        minPrice: effective,
        maxPrice: effective,
      };
    }

    if (combinations.length === 0) {
      return { variantCount: 0, totalStock: 0, minPrice: 0, maxPrice: 0 };
    }

    let totalStock = 0;
    const prices: number[] = [];
    for (const combo of combinations) {
      const key = buildVariantKey(combo);
      const draft = variantDrafts[key];
      const p = Number.parseFloat(draft?.price ?? "0") || 0;
      const sp = Number.parseFloat(draft?.salePrice ?? "0") || 0;
      const eff = sp > 0 ? sp : p;
      if (eff > 0) prices.push(eff);
      totalStock += Number.parseInt(draft?.stock ?? "10", 10) || 0;
    }

    return {
      variantCount: combinations.length,
      totalStock,
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
    };
  }, [hasVariants, singlePrice, singleSalePrice, singleStock, combinations, variantDrafts]);

  const handleSubmit = async (submitStatus: SellerProductStatus) => {
    if (isSubmitting || isUploadingImages) return;
    setError(null);

    if (!title.trim()) {
      setError("Please enter a product title.");
      return;
    }

    if (!activeCategory) {
      setError("Please select a category before saving.");
      return;
    }

    let builtVariants: {
      id?: string;
      attrs: Record<string, string>;
      price: number;
      salePrice?: number | null;
      stock: number;
      sku: string;
    }[] = [];

    if (hasVariants) {
      if (combinations.length === 0) {
        setError(
          "Select at least one variant option or turn off 'This product has variants'."
        );
        return;
      }

      builtVariants = combinations.map((combo) => {
        const key = buildVariantKey(combo);
        const draft = variantDrafts[key];
        const parsedSale = Number.parseFloat(draft?.salePrice ?? "0");
        return {
          ...(draft?.id ? { id: draft.id } : {}),
          attrs: combo,
          price: Number.parseFloat(draft?.price ?? "0") || 0,
          salePrice: parsedSale > 0 ? parsedSale : null,
          stock: Number.parseInt(draft?.stock ?? "10", 10) || 0,
          sku: draft?.sku?.trim() || generateSku(title, combo),
        };
      });

      if (builtVariants.some((v) => v.price <= 0)) {
        setError("Please enter a valid price for all variants.");
        return;
      }
      if (
        builtVariants.some(
          (v) => v.salePrice !== null && v.salePrice !== undefined && v.salePrice >= v.price
        )
      ) {
        setError("Sale price must be lower than the regular price.");
        return;
      }
    } else {
      const priceNum = Number.parseFloat(singlePrice) || 0;
      if (priceNum <= 0) {
        setError("Please enter a valid product price.");
        return;
      }
      const parsedSale = Number.parseFloat(singleSalePrice);
      const saleNum = parsedSale > 0 ? parsedSale : null;
      if (saleNum !== null && saleNum >= priceNum) {
        setError("Sale price must be lower than the regular price.");
        return;
      }
      builtVariants = [
        {
          ...(initialSingleVariant?.id ? { id: initialSingleVariant.id } : {}),
          attrs: {},
          price: priceNum,
          salePrice: saleNum,
          stock: Number.parseInt(singleStock, 10) || 0,
          sku: singleSku.trim() || generateSku(title, {}),
        },
      ];
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        brand: brand.trim() || undefined,
        categoryId: activeCategory.id,
        description: description.trim() || undefined,
        images,
        specs,
        hasVariants,
        variantOptions: hasVariants ? selectedOptions : {},
        variants: builtVariants,
        status: (submitStatus === "Active" ? "ACTIVE" : "DRAFT") as
          | "ACTIVE"
          | "DRAFT",
      };

      if (isEditMode && initialProduct) {
        await updateProduct(initialProduct.id, payload);
      } else {
        await addProduct(payload);
      }

      router.push("/products");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not save product. Please try again."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/products"
            aria-label="Back to products"
            className="flex h-9 w-9 items-center justify-center border border-border bg-surface text-primary transition-colors hover:border-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            {isEditMode ? "Edit Product" : "Add Product"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSubmitting || isUploadingImages}
            onClick={() => void handleSubmit("Draft")}
            className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-semibold text-primary transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={isSubmitting || isUploadingImages}
            onClick={() => void handleSubmit(status)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isSubmitting
                ? "Saving..."
                : isEditMode
                  ? "Save Changes"
                  : status === "Active"
                    ? "Publish Product"
                    : "Save Product"}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-error/25 bg-error-container px-4 py-3 text-[13px] font-medium text-error-text"
        >
          {error}
        </div>
      )}

      {/* 2-Column Organized Form */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* Left Main Sections */}
        <div className="flex flex-col gap-5">
          {/* 1. Basic Information */}
          <section className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 className="border-b border-border pb-3 text-[15px] font-semibold text-primary">
              1. Basic Information
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="prod-title"
                  className="text-[13px] font-medium text-primary"
                >
                  Product Title
                </label>
                <input
                  id="prod-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Premium Cotton Crewneck T-Shirt"
                  className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="prod-brand"
                  className="text-[13px] font-medium text-primary"
                >
                  Brand
                </label>
                <input
                  id="prod-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Atelier Loom"
                  className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="prod-description"
                className="text-[13px] font-medium text-primary"
              >
                Description
              </label>
              <RichTextEditor
                id="prod-description"
                value={description}
                onChange={setDescription}
                placeholder="Write a clear product description with bullet points, highlights, or links..."
              />
            </div>
          </section>

          {/* 2. Product Images */}
          <section className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-[15px] font-semibold text-primary">
                2. Product Images
              </h2>
              <span className="text-[12px] text-on-surface-muted tabular-nums">
                {images.length} / {MAX_IMAGES}
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif,.avif"
              multiple
              onChange={(e) => void handleImageUpload(e)}
              className="sr-only"
            />

            {/* Drag & Drop Upload Zone */}
            {images.length < MAX_IMAGES && (
              <div
                role="button"
                tabIndex={0}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={(e) => void handleDrop(e)}
                onClick={() => {
                  if (!isUploadingImages) fileInputRef.current?.click();
                }}
                onKeyDown={(e) => {
                  if (
                    (e.key === "Enter" || e.key === " ") &&
                    !isUploadingImages
                  ) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-6 text-center transition-colors ${
                  isDraggingImages
                    ? "border-primary bg-accent-container/30 text-primary"
                    : "border-border-strong bg-surface-subtle/50 text-on-surface-muted hover:border-primary hover:text-primary"
                } ${isUploadingImages ? "pointer-events-none opacity-65" : ""}`}
              >
                {isUploadingImages ? (
                  <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <Upload className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                )}
                <div className="text-[13px] font-medium text-primary">
                  {isUploadingImages
                    ? "Uploading images..."
                    : isDraggingImages
                      ? "Drop images here"
                      : "Drag & drop multiple images here, or click to browse"}
                </div>
                <p className="text-[12px] text-on-surface-muted">
                  JPEG, PNG, WebP, AVIF, GIF · Max 5 MB each · Up to {MAX_IMAGES} images
                </p>
              </div>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {images.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="group relative aspect-square overflow-hidden border border-border bg-surface-subtle"
                  >
                    <Image
                      src={img.url}
                      alt={`Product image ${idx + 1}`}
                      fill
                      unoptimized
                      sizes="120px"
                      className="object-cover"
                    />
                    {idx === 0 && (
                      <span className="absolute left-0 top-0 bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-on-primary">
                        Main
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface hover:text-error"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Category & Dynamic Specifications */}
          <section className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 className="border-b border-border pb-3 text-[15px] font-semibold text-primary">
              3. Category &amp; Specifications
            </h2>

            <div className="flex flex-col gap-1.5 sm:max-w-[380px]">
              <label
                htmlFor="prod-category"
                className="text-[13px] font-medium text-primary"
              >
                Category
              </label>
              {isLoadingCategories ? (
                <div className="flex h-11 items-center gap-2 border border-border bg-surface-subtle px-3.5 text-[13px] text-on-surface-muted">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Loading categories...</span>
                </div>
              ) : categoriesError ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border border-error/30 bg-error-container px-3.5 py-2.5 text-[12px] text-error-text">
                  <span>{categoriesError}</span>
                  <button
                    type="button"
                    onClick={() => void handleRetryCategories()}
                    className="cursor-pointer font-semibold underline underline-offset-2"
                  >
                    Retry
                  </button>
                </div>
              ) : categories.length === 0 ? (
                <div className="border border-accent/40 bg-accent-container px-3.5 py-2.5 text-[12px] text-on-accent-container">
                  No active categories found. Ask Admin to add categories first.
                </div>
              ) : (
                <div className="relative">
                  <select
                    id="prod-category"
                    value={activeCategory?.id ?? ""}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="h-11 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3.5 pr-9 text-[14px] font-medium text-primary focus:border-primary focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>

            {activeCategory && activeCategory.specAttributes.length > 0 && (
              <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-3">
                {activeCategory.specAttributes.map((spec) => (
                  <div key={spec.key} className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`spec-${spec.key}`}
                      className="text-[13px] font-medium text-primary"
                    >
                      {spec.label}
                    </label>
                    {spec.type === "select" ? (
                      <div className="relative">
                        <select
                          id={`spec-${spec.key}`}
                          value={specs[spec.key] ?? ""}
                          onChange={(e) =>
                            setSpecs((prev) => ({
                              ...prev,
                              [spec.key]: e.target.value,
                            }))
                          }
                          className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                        >
                          <option value="">Select {spec.label}</option>
                          {spec.options?.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-muted"
                          aria-hidden="true"
                        />
                      </div>
                    ) : (
                      <input
                        id={`spec-${spec.key}`}
                        type={
                          spec.type === "number"
                            ? "number"
                            : spec.type === "date"
                              ? "date"
                              : "text"
                        }
                        value={specs[spec.key] ?? ""}
                        onChange={(e) =>
                          setSpecs((prev) => ({
                            ...prev,
                            [spec.key]: e.target.value,
                          }))
                        }
                        placeholder={spec.placeholder}
                        className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Variants & Inventory */}
          <section className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <h2 className="text-[15px] font-semibold text-primary">
                4. Pricing, Stock &amp; Variants
              </h2>

              <div className="flex items-center gap-2.5">
                <span className="text-[12px] font-medium text-on-surface-muted">
                  Variants
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hasVariants}
                  aria-label="Toggle product variants"
                  onClick={() => setHasVariants((prev) => !prev)}
                  className={`relative flex h-6 w-12 cursor-pointer items-center border-2 p-0.5 transition-colors ${
                    hasVariants
                      ? "border-primary bg-primary"
                      : "border-border-strong bg-surface-subtle"
                  }`}
                >
                  <span
                    className={`block h-full w-5 transition-transform ${
                      hasVariants
                        ? "translate-x-5 bg-surface"
                        : "translate-x-0 bg-on-surface-muted/75"
                    }`}
                  />
                </button>
              </div>
            </div>

            {!hasVariants ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-primary">
                    Price (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={singlePrice}
                    onChange={(e) => setSinglePrice(e.target.value)}
                    placeholder="0"
                    className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-primary">
                    Sale Price (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={singleSalePrice}
                    onChange={(e) => setSingleSalePrice(e.target.value)}
                    placeholder="Optional"
                    className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-primary">
                    Stock
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={singleStock}
                    onChange={(e) => setSingleStock(e.target.value)}
                    className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-primary">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={singleSku}
                    onChange={(e) => setSingleSku(e.target.value)}
                    placeholder="Auto"
                    className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {/* Dynamic Variant Attribute Pickers */}
                {activeCategory && activeCategory.variantAttributes.length === 0 && (
                  <p className="border border-dashed border-border bg-surface-subtle/50 px-4 py-3 text-[12px] text-on-surface-muted">
                    This category has no variant options configured. Turn off
                    the Variants toggle above to enter single price and stock.
                  </p>
                )}
                {(activeCategory?.variantAttributes ?? []).map((attr) => {
                  const chosen = selectedOptions[attr.key] ?? [];
                  const allOptions = Array.from(
                    new Set([...attr.presets, ...chosen])
                  );

                  return (
                    <div key={attr.key} className="flex flex-col gap-2.5">
                      <span className="text-[13px] font-semibold text-primary">
                        {attr.label}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {allOptions.map((opt) => {
                          const isSelected = chosen.includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => toggleVariantOption(attr.key, opt)}
                              aria-pressed={isSelected}
                              className={`cursor-pointer border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                                isSelected
                                  ? "border-primary bg-primary text-on-primary"
                                  : "border-border-strong bg-surface text-on-surface hover:border-primary"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}

                        {attr.allowCustom && (
                          <div className="inline-flex h-[32px] items-center border border-border-strong bg-surface">
                            <input
                              type="text"
                              value={customInputs[attr.key] ?? ""}
                              onChange={(e) =>
                                setCustomInputs((prev) => ({
                                  ...prev,
                                  [attr.key]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addCustomOption(attr.key);
                                }
                              }}
                              placeholder={`Custom ${attr.label}`}
                              className="h-full w-32 bg-transparent px-2.5 text-[12px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => addCustomOption(attr.key)}
                              aria-label={`Add custom ${attr.label}`}
                              className="flex h-full w-8 cursor-pointer items-center justify-center border-l border-border bg-surface-subtle text-primary hover:bg-primary hover:text-on-primary"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Auto-Generated Variant Matrix */}
                {combinations.length > 0 && (
                  <div className="flex flex-col gap-3 border-t border-border pt-4">
                    {/* Bulk Apply Row */}
                    <div className="flex flex-wrap items-center gap-2 bg-surface-subtle/60 p-3">
                      <span className="text-[12px] font-semibold text-primary">
                        Bulk Apply:
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={bulkPrice}
                        onChange={(e) => setBulkPrice(e.target.value)}
                        placeholder="Price (৳)"
                        className="h-8 w-28 border border-border-strong bg-surface px-2.5 text-[12px] tabular-nums focus:border-primary focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={bulkStock}
                        onChange={(e) => setBulkStock(e.target.value)}
                        placeholder="Stock"
                        className="h-8 w-24 border border-border-strong bg-surface px-2.5 text-[12px] tabular-nums focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={applyBulk}
                        className="h-8 cursor-pointer bg-primary px-3 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
                      >
                        Apply All
                      </button>
                    </div>

                    {/* Variant Table */}
                    <div className="overflow-x-auto border border-border">
                      <table className="w-full min-w-[600px] text-left text-[13px]">
                        <thead className="border-b border-border bg-surface-subtle/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                          <tr>
                            <th className="px-4 py-2.5">Variant</th>
                            <th className="px-3 py-2.5">Price (৳)</th>
                            <th className="px-3 py-2.5">Sale Price</th>
                            <th className="px-3 py-2.5">Stock</th>
                            <th className="px-3 py-2.5">SKU</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {combinations.map((combo) => {
                            const key = buildVariantKey(combo);
                            const draft = variantDrafts[key];
                            const label = Object.values(combo).join(" / ");
                            const autoSku = generateSku(title, combo);

                            return (
                              <tr key={key}>
                                <td className="px-4 py-2.5 font-semibold text-primary">
                                  {label}
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="number"
                                    min={0}
                                    value={draft?.price ?? ""}
                                    onChange={(e) =>
                                      updateVariantCell(key, "price", e.target.value)
                                    }
                                    placeholder="0"
                                    className="h-9 w-28 border border-border-strong bg-surface px-2.5 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="number"
                                    min={0}
                                    value={draft?.salePrice ?? ""}
                                    onChange={(e) =>
                                      updateVariantCell(
                                        key,
                                        "salePrice",
                                        e.target.value
                                      )
                                    }
                                    placeholder="—"
                                    className="h-9 w-28 border border-border-strong bg-surface px-2.5 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="number"
                                    min={0}
                                    value={draft?.stock ?? "10"}
                                    onChange={(e) =>
                                      updateVariantCell(key, "stock", e.target.value)
                                    }
                                    className="h-9 w-20 border border-border-strong bg-surface px-2.5 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={draft?.sku ?? ""}
                                    onChange={(e) =>
                                      updateVariantCell(key, "sku", e.target.value)
                                    }
                                    placeholder={autoSku}
                                    className="h-9 w-36 border border-border-strong bg-surface px-2.5 text-[12px] text-on-surface focus:border-primary focus:outline-none"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Summary Rail */}
        <aside className="flex flex-col gap-4 xl:sticky xl:top-[92px] xl:self-start">
          {/* Status */}
          <section className="flex flex-col gap-3 border border-border bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
              Status
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {(["Active", "Draft"] as SellerProductStatus[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setStatus(item)}
                  aria-pressed={status === item}
                  className={`h-10 cursor-pointer border text-[13px] font-semibold transition-colors ${
                    status === item
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border-strong bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          {/* Summary */}
          <section className="flex flex-col gap-3 border border-border bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
              Summary
            </h2>

            <dl className="divide-y divide-border text-[13px] tabular-nums">
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-on-surface-muted">Category</dt>
                <dd className="max-w-[170px] truncate text-right font-medium text-primary">
                  {activeCategory?.name ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-on-surface-muted">Variants</dt>
                <dd className="font-semibold text-primary">
                  {summaryStats.variantCount}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-on-surface-muted">Total Stock</dt>
                <dd className="font-semibold text-primary">
                  {summaryStats.totalStock}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pt-2">
                <dt className="text-on-surface-muted">Price Range</dt>
                <dd className="font-semibold text-primary">
                  {summaryStats.minPrice === summaryStats.maxPrice
                    ? formatTaka(summaryStats.minPrice)
                    : `${formatTaka(summaryStats.minPrice)} – ${formatTaka(summaryStats.maxPrice)}`}
                </dd>
              </div>
            </dl>
          </section>

          <Link
            href="/products"
            className="inline-flex h-10 w-full items-center justify-center border border-border bg-surface text-[13px] font-medium text-on-surface-muted transition-colors hover:border-primary hover:text-primary"
          >
            Cancel
          </Link>
        </aside>
      </div>
    </div>
  );
}
