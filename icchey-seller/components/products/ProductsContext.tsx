"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useSellerAuth } from "@/components/auth/SellerAuthContext";
import { ApiError, apiRequest } from "@/lib/api";
import type {
  CreateSellerProductPayload,
  SellerProduct,
  SellerProductStatus,
} from "@/types/seller";

interface ApiProduct {
  id: string;
  title: string;
  brand: string;
  categoryId: string;
  categoryName: string;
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
  updatedAt: string;
}

function mapApiProduct(item: ApiProduct): SellerProduct {
  const formattedDate = new Date(item.updatedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return {
    id: item.id,
    title: item.title,
    brand: item.brand ?? "",
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    description: item.description ?? "",
    images: (item.images ?? []).map((img) => img.url),
    specs: item.specs ?? {},
    hasVariants: item.hasVariants,
    variantOptions: item.variantOptions ?? {},
    variants: (item.variants ?? []).map((v) => ({
      id: v.id,
      attrs: v.attrs ?? {},
      price: v.price,
      salePrice: v.salePrice ?? undefined,
      stock: v.stock,
      sku: v.sku,
    })),
    status: item.status === "ACTIVE" ? "Active" : "Draft",
    updatedAt: formattedDate,
  };
}

interface ProductsContextValue {
  products: SellerProduct[];
  isLoading: boolean;
  error: string | null;
  refreshProducts: () => Promise<void>;
  addProduct: (payload: CreateSellerProductPayload) => Promise<SellerProduct>;
  updateProduct: (
    id: string,
    payload: CreateSellerProductPayload
  ) => Promise<SellerProduct>;
  toggleStatus: (id: string) => Promise<SellerProductStatus>;
  duplicateProduct: (id: string) => Promise<SellerProduct>;
  deleteProduct: (id: string) => Promise<void>;
}

const ProductsContext = createContext<ProductsContextValue | null>(null);

export function ProductsProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useSellerAuth();
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProductsFromApi = useCallback(async () => {
    try {
      const data = await apiRequest<{ products: ApiProduct[] }>(
        "/seller/products",
        { method: "GET" }
      );
      return {
        products: (data.products ?? []).map(mapApiProduct),
        error: null as string | null,
      };
    } catch (err) {
      return {
        products: [] as SellerProduct[],
        error:
          err instanceof ApiError
            ? err.message
            : "Could not load products.",
      };
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!user || user.role !== "SELLER") {
      return;
    }

    let active = true;
    (async () => {
      const result = await fetchProductsFromApi();
      if (!active) return;
      setProducts(result.products);
      setError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user, isAuthLoading, fetchProductsFromApi]);

  const refreshProducts = useCallback(async () => {
    if (!user || user.role !== "SELLER") return;
    setIsLoading(true);
    setError(null);
    const result = await fetchProductsFromApi();
    setProducts(result.products);
    setError(result.error);
    setIsLoading(false);
  }, [user, fetchProductsFromApi]);

  const addProduct = useCallback(
    async (payload: CreateSellerProductPayload): Promise<SellerProduct> => {
      const data = await apiRequest<{ product: ApiProduct }>(
        "/seller/products",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      const mapped = mapApiProduct(data.product);
      setProducts((prev) => [mapped, ...prev]);
      return mapped;
    },
    []
  );

  const updateProduct = useCallback(
    async (
      id: string,
      payload: CreateSellerProductPayload
    ): Promise<SellerProduct> => {
      const data = await apiRequest<{ product: ApiProduct }>(
        `/seller/products/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
      const mapped = mapApiProduct(data.product);
      setProducts((prev) =>
        prev.map((item) => (item.id === id ? mapped : item))
      );
      return mapped;
    },
    []
  );

  const toggleStatus = useCallback(
    async (id: string): Promise<SellerProductStatus> => {
      const current = products.find((p) => p.id === id);
      const nextApiStatus = current?.status === "Active" ? "DRAFT" : "ACTIVE";
      const data = await apiRequest<{ product: ApiProduct }>(
        `/seller/products/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextApiStatus }),
        }
      );
      const mapped = mapApiProduct(data.product);
      setProducts((prev) =>
        prev.map((item) => (item.id === id ? mapped : item))
      );
      return mapped.status;
    },
    [products]
  );

  const duplicateProduct = useCallback(
    async (id: string): Promise<SellerProduct> => {
      const data = await apiRequest<{ product: ApiProduct }>(
        `/seller/products/${id}/duplicate`,
        { method: "POST" }
      );
      const mapped = mapApiProduct(data.product);
      setProducts((prev) => [mapped, ...prev]);
      return mapped;
    },
    []
  );

  const deleteProduct = useCallback(async (id: string): Promise<void> => {
    await apiRequest<{ message: string }>(`/seller/products/${id}`, {
      method: "DELETE",
    });
    setProducts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const value = useMemo<ProductsContextValue>(
    () => ({
      products,
      isLoading,
      error,
      refreshProducts,
      addProduct,
      updateProduct,
      toggleStatus,
      duplicateProduct,
      deleteProduct,
    }),
    [
      products,
      isLoading,
      error,
      refreshProducts,
      addProduct,
      updateProduct,
      toggleStatus,
      duplicateProduct,
      deleteProduct,
    ]
  );

  return (
    <ProductsContext.Provider value={value}>
      {children}
    </ProductsContext.Provider>
  );
}

export function useSellerProducts(): ProductsContextValue {
  const ctx = useContext(ProductsContext);
  if (!ctx) {
    throw new Error("useSellerProducts must be used within ProductsProvider");
  }
  return ctx;
}
