"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { AddProductForm } from "@/components/products/AddProductForm";
import { ApiError, apiRequest } from "@/lib/api";
import type { EditableSellerProduct } from "@/types/seller";

interface ApiProductResponse {
  product: {
    id: string;
    title: string;
    brand: string;
    categoryId: string;
    description: string;
    images: { id: string; url: string; publicId: string | null; sortOrder: number }[];
    specs: Record<string, string>;
    hasVariants: boolean;
    variantOptions: Record<string, string[]>;
    variants: {
      id: string;
      attrs: Record<string, string>;
      price: number;
      salePrice: number | null;
      stock: number;
      sku: string;
    }[];
    status: "ACTIVE" | "DRAFT";
  };
}

export function EditProductClient({ productId }: { productId: string }) {
  const [product, setProduct] = useState<EditableSellerProduct | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<ApiProductResponse>(
          `/seller/products/${productId}`,
          { method: "GET" }
        );
        if (!active) return;
        const p = res.product;
        setProduct({
          id: p.id,
          title: p.title,
          brand: p.brand ?? "",
          categoryId: p.categoryId,
          description: p.description ?? "",
          images: (p.images ?? []).map((img) => ({
            url: img.url,
            publicId: img.publicId ?? null,
          })),
          specs: p.specs ?? {},
          hasVariants: p.hasVariants,
          variantOptions: p.variantOptions ?? {},
          variants: (p.variants ?? []).map((v) => ({
            id: v.id,
            attrs: v.attrs ?? {},
            price: v.price,
            salePrice: v.salePrice ?? null,
            stock: v.stock,
            sku: v.sku,
          })),
          status: p.status,
        });
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load product for editing."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [productId]);

  if (isLoading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center border border-border bg-surface p-8 text-[13px] text-on-surface-muted shadow-card">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading product details...</span>
        </span>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex flex-col items-start gap-4 border border-error/25 bg-error-container p-6 text-[13px] text-error-text">
        <span className="inline-flex items-center gap-2 font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error ?? "Product not found."}</span>
        </span>
        <Link
          href="/products"
          className="inline-flex h-9 items-center gap-1.5 border border-border bg-surface px-3.5 text-[13px] font-semibold text-primary hover:border-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Products</span>
        </Link>
      </div>
    );
  }

  return <AddProductForm initialProduct={product} />;
}
