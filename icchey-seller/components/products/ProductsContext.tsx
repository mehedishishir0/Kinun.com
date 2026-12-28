"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { INITIAL_SELLER_PRODUCTS } from "@/data/products";
import type { SellerProduct, SellerProductStatus } from "@/types/seller";

const STORAGE_KEY = "kinun-seller-products-v1";

interface ProductsContextValue {
  products: SellerProduct[];
  addProduct: (product: Omit<SellerProduct, "id" | "updatedAt">) => void;
  toggleStatus: (id: string) => void;
  duplicateProduct: (id: string) => void;
  deleteProduct: (id: string) => void;
}

const SERVER_SNAPSHOT: SellerProduct[] = INITIAL_SELLER_PRODUCTS;
let clientProducts: SellerProduct[] | null = null;
const listeners = new Set<() => void>();

function readClientProducts(): SellerProduct[] {
  if (clientProducts) return clientProducts;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SellerProduct[];
      if (Array.isArray(parsed)) {
        clientProducts = parsed;
        return clientProducts;
      }
    }
  } catch {
    // Fall back to default seeded products
  }
  clientProducts = SERVER_SNAPSHOT;
  return clientProducts;
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function writeClientProducts(next: SellerProduct[]) {
  clientProducts = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  emitChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      clientProducts = null;
      emitChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot(): SellerProduct[] {
  return SERVER_SNAPSHOT;
}

function formatToday(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const ProductsContext = createContext<ProductsContextValue | null>(null);

export function ProductsProvider({ children }: { children: ReactNode }) {
  const products = useSyncExternalStore(
    subscribe,
    readClientProducts,
    getServerSnapshot
  );

  const addProduct = useCallback(
    (input: Omit<SellerProduct, "id" | "updatedAt">) => {
      const current = readClientProducts();
      const next: SellerProduct = {
        ...input,
        id: `prod-${Date.now()}`,
        updatedAt: formatToday(),
      };
      writeClientProducts([next, ...current]);
    },
    []
  );

  const toggleStatus = useCallback((id: string) => {
    const current = readClientProducts();
    writeClientProducts(
      current.map((item) => {
        if (item.id !== id) return item;
        const nextStatus: SellerProductStatus =
          item.status === "Active" ? "Draft" : "Active";
        return { ...item, status: nextStatus, updatedAt: formatToday() };
      })
    );
  }, []);

  const duplicateProduct = useCallback((id: string) => {
    const current = readClientProducts();
    const target = current.find((item) => item.id === id);
    if (!target) return;
    const copy: SellerProduct = {
      ...target,
      id: `prod-${Date.now()}`,
      title: `${target.title} (Copy)`,
      status: "Draft",
      updatedAt: formatToday(),
      variants: target.variants.map((variant, idx) => ({
        ...variant,
        id: `v-${Date.now()}-${idx}`,
        sku: `${variant.sku}-COPY`,
      })),
    };
    writeClientProducts([copy, ...current]);
  }, []);

  const deleteProduct = useCallback((id: string) => {
    const current = readClientProducts();
    writeClientProducts(current.filter((item) => item.id !== id));
  }, []);

  const value = useMemo<ProductsContextValue>(
    () => ({
      products,
      addProduct,
      toggleStatus,
      duplicateProduct,
      deleteProduct,
    }),
    [products, addProduct, toggleStatus, duplicateProduct, deleteProduct]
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
