"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Package } from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";
import { ProductBreadcrumb } from "@/components/product/ProductBreadcrumb";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { ProductReviews } from "@/components/product/ProductReviews";
import { ProductSpecifications } from "@/components/product/ProductSpecifications";
import {
  RelatedProducts,
  type RelatedProductItem,
} from "@/components/product/RelatedProducts";
import { parseTakaAmount, trackViewContent } from "@/lib/analytics";
import { recordCategoryInterest } from "@/lib/interest-tracker";
import type {
  ProductDetail,
  ProductVariantCombination,
  ProductVariantGroup,
} from "@/types/marketplace";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

interface ApiPublicProduct {
  id: string;
  storeId?: string;
  slug: string;
  title: string;
  brand: string;
  categoryName: string;
  categorySlug: string;
  description: string;
  images: { id: string; url: string; sortOrder: number }[];
  specs: Record<string, string>;
  hasVariants: boolean;
  variantOptions: Record<string, string[]>;
  variants: ProductVariantCombination[];
  rating: number;
  reviewCount: number;
  soldCount: number;
  storeName: string;
  storeSlug?: string;
  storeLogoUrl?: string | null;
  storeRating?: number;
  storeReviewCount?: number;
  storeProductCount?: number;
  storeVerified?: boolean;
  activeFlashPrice?: number | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function formatSold(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count % 1000 === 0 ? 0 : 1)}k sold`;
  }
  return `${count} sold`;
}

function mapApiProductToDetail(item: ApiPublicProduct): ProductDetail {
  const variantsList = item.variants ?? [];
  const totalStock = variantsList.reduce((sum, v) => sum + (v.stock || 0), 0);

  // Pick initial variant (first in stock or first overall)
  const firstVariant =
    variantsList.find((v) => v.stock > 0) ?? variantsList[0] ?? null;
  const regularPrice = firstVariant?.price ?? 0;
  const saleOrRegular =
    firstVariant?.salePrice !== null &&
    firstVariant?.salePrice !== undefined &&
    firstVariant.salePrice > 0
      ? firstVariant.salePrice
      : regularPrice;
  const effectivePrice =
    item.activeFlashPrice !== null &&
    item.activeFlashPrice !== undefined &&
    item.activeFlashPrice > 0 &&
    item.activeFlashPrice < saleOrRegular
      ? item.activeFlashPrice
      : saleOrRegular;

  const hasDiscount = regularPrice > effectivePrice && effectivePrice > 0;
  const savingsAmount = hasDiscount ? regularPrice - effectivePrice : 0;
  const discountPercent = hasDiscount
    ? Math.round(((regularPrice - effectivePrice) / regularPrice) * 100)
    : 0;

  // Build dynamic variant groups from variantOptions (or derive from variant attrs if needed)
  let variantGroups: ProductVariantGroup[] = [];
  if (
    item.hasVariants &&
    item.variantOptions &&
    Object.keys(item.variantOptions).length > 0
  ) {
    variantGroups = Object.entries(item.variantOptions)
      .filter(([, values]) => Array.isArray(values) && values.length > 0)
      .map(([name, values]) => ({
        name,
        options: values.map((v) => ({ label: v })),
      }));
  } else if (variantsList.length > 1) {
    const derivedMap = new Map<string, Set<string>>();
    for (const v of variantsList) {
      for (const [k, val] of Object.entries(v.attrs ?? {})) {
        if (!val) continue;
        if (!derivedMap.has(k)) derivedMap.set(k, new Set());
        derivedMap.get(k)!.add(val);
      }
    }
    variantGroups = Array.from(derivedMap.entries()).map(([name, vals]) => ({
      name,
      options: Array.from(vals).map((v) => ({ label: v })),
    }));
  }

  // Dynamic specifications
  const specifications = Object.entries(item.specs ?? {})
    .filter(([, value]) => String(value ?? "").trim().length > 0)
    .map(([key, value]) => ({
      label: humanizeKey(key),
      value: String(value),
    }));

  if (item.brand && !specifications.some((s) => s.label.toLowerCase() === "brand")) {
    specifications.unshift({ label: "Brand", value: item.brand });
  }

  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    shortTitle: item.title,
    brand: item.brand || undefined,
    category: item.categoryName,
    categoryHref: `/products?category=${encodeURIComponent(item.categorySlug)}`,
    price: formatTaka(effectivePrice),
    originalPrice: formatTaka(regularPrice > 0 ? regularPrice : effectivePrice),
    savings: hasDiscount
      ? `${formatTaka(savingsAmount)} (-${discountPercent}%)`
      : "",
    discountBadge: hasDiscount ? `-${discountPercent}%` : "",
    rating: Number(item.rating || 0).toFixed(1),
    reviewCount: item.reviewCount ?? 0,
    soldCount: formatSold(item.soldCount ?? 0),
    stockCount: totalStock,
    images: (item.images ?? []).map((img, idx) => ({
      src: img.url,
      alt: `${item.title} image ${idx + 1}`,
    })),
    videoUrl: "",
    videoPoster: "",
    variants: variantGroups,
    variantCombinations: variantsList,
    activeFlashPrice: item.activeFlashPrice ?? null,
    description: stripHtml(item.description ?? ""),
    descriptionHtml: item.description ?? "",
    highlights: [],
    specifications,
    ratingBreakdown: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      percentage: 0,
    })),
    reviews: [],
    seller: {
      name: item.storeName,
      storeId: item.storeId,
      slug: item.storeSlug,
      logoUrl: item.storeLogoUrl ?? null,
      initials: getInitials(item.storeName),
      rating: Number(item.storeRating || 0).toFixed(1),
      productCount: item.storeProductCount ?? 1,
      responseRate: "98%",
      replyTime: "within 1 hr",
      verified: item.storeVerified ?? true,
    },
  };
}

export function DynamicProductPageClient({ slug }: { slug: string }) {
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<RelatedProductItem[]>(
    []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const [response, reviewsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/products/${encodeURIComponent(slug)}`, {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }),
          fetch(
            `${API_BASE_URL}/products/${encodeURIComponent(slug)}/reviews`,
            {
              method: "GET",
              cache: "no-store",
              signal: controller.signal,
            }
          ).catch(() => null),
        ]);
        if (response.status === 404) {
          setNotFoundError(true);
          setProduct(null);
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load product details.");
        }
        const data = (await response.json()) as { product: ApiPublicProduct };
        const mapped = mapApiProductToDetail(data.product);
        if (data.product.categorySlug) {
          recordCategoryInterest(data.product.categorySlug);
        }
        if (reviewsRes && reviewsRes.ok) {
          const revData = (await reviewsRes.json()) as {
            rating?: string;
            reviewCount?: number;
            ratingBreakdown?: { stars: number; percentage: number }[];
            reviews?: ProductDetail["reviews"];
          };
          if (revData.rating !== undefined) mapped.rating = revData.rating;
          if (revData.reviewCount !== undefined) {
            mapped.reviewCount = revData.reviewCount;
          }
          if (revData.ratingBreakdown) {
            mapped.ratingBreakdown = revData.ratingBreakdown;
          }
          if (revData.reviews) {
            mapped.reviews = revData.reviews;
          }
        }
        setProduct(mapped);
        setNotFoundError(false);
        setFetchError(null);
        trackViewContent({
          id: data.product.id || slug,
          name: mapped.title,
          category: mapped.category,
          price: parseTakaAmount(mapped.price),
        });

        // Non-blocking related products fetch (never delays main product display)
        void fetch(
          `${API_BASE_URL}/products/${encodeURIComponent(slug)}/related?limit=8`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        )
          .then(async (relRes) => {
            if (!relRes.ok) return;
            const relData = (await relRes.json()) as {
              items?: RelatedProductItem[];
            };
            if (!controller.signal.aborted && Array.isArray(relData.items)) {
              setRelatedProducts(relData.items);
            }
          })
          .catch(() => undefined);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setFetchError("Unable to load product details right now.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (!product || notFoundError) return;
    const cooldownKey = `icchey_viewed_${slug}`;
    try {
      const last = Number(window.sessionStorage.getItem(cooldownKey) ?? 0);
      if (last && Date.now() - last < 3 * 60 * 1000) return;
    } catch {
      // sessionStorage may be unavailable in private browsing
    }

    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(cooldownKey, String(Date.now()));
      } catch {
        // ignore storage errors
      }
      void fetch(
        `${API_BASE_URL}/products/${encodeURIComponent(slug)}/view`,
        {
          method: "POST",
          headers: { "x-auth-scope": "customer" },
          credentials: "include",
          keepalive: true,
        }
      ).catch(() => {});
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [product, notFoundError, slug]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-4 w-56 animate-pulse bg-surface-subtle" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="aspect-square w-full animate-pulse border border-border bg-surface-subtle" />
          <div className="flex flex-col gap-4 border border-border bg-surface p-6">
            <div className="h-5 w-32 animate-pulse bg-surface-subtle" />
            <div className="h-8 w-3/4 animate-pulse bg-surface-subtle" />
            <div className="h-10 w-1/3 animate-pulse bg-surface-subtle" />
            <div className="mt-4 h-24 w-full animate-pulse bg-surface-subtle" />
            <div className="h-11 w-full animate-pulse bg-surface-subtle" />
          </div>
        </div>
      </div>
    );
  }

  if (notFoundError) {
    return (
      <div className="flex flex-col items-center gap-3 border border-border bg-surface px-6 py-16 text-center shadow-card">
        <span className="flex h-12 w-12 items-center justify-center bg-surface-subtle text-on-surface-muted">
          <Package className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h1 className="text-[22px] font-semibold text-primary">
          Product Not Found
        </h1>
        <p className="max-w-md text-[14px] text-on-surface-muted">
          This product may have been removed or is currently unavailable.
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex h-10 items-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
      </div>
    );
  }

  if (fetchError || !product) {
    return (
      <div className="flex flex-col items-center gap-3 border border-border bg-surface px-6 py-16 text-center shadow-card">
        <AlertCircle className="h-7 w-7 text-error-text" aria-hidden="true" />
        <p className="text-[14px] font-medium text-error-text">
          {fetchError ?? "Could not load product."}
        </p>
        <Link
          href="/"
          className="mt-1 inline-flex h-10 items-center gap-2 border border-border-strong bg-surface px-5 text-[13px] font-semibold text-primary hover:border-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
      </div>
    );
  }

  return (
    <>
      <ProductBreadcrumb
        category={product.category}
        categoryHref={product.categoryHref}
        productTitle={product.shortTitle}
      />

      <ProductDetailClient product={product} />

      <ProductSpecifications
        description={product.description}
        descriptionHtml={product.descriptionHtml}
        highlights={product.highlights}
        specifications={product.specifications}
      />

      <ProductReviews
        rating={product.rating}
        reviewCount={product.reviewCount}
        ratingBreakdown={product.ratingBreakdown}
        reviews={product.reviews}
      />

      {relatedProducts.length > 0 && (
        <RelatedProducts products={relatedProducts} />
      )}
    </>
  );
}
