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
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthContext";
import { parseTakaAmount, trackAddToCart } from "@/lib/analytics";
import { ApiError, apiRequest } from "@/lib/api";
import type { ProductDetail } from "@/types/marketplace";

export interface CartItem {
  id: string;
  productId?: string;
  slug: string;
  title: string;
  shortTitle: string;
  image: string;
  sellerId?: string;
  sellerName: string;
  sellerInitials: string;
  sellerVerified: boolean;
  variantId?: string | null;
  variants: Record<string, string>;
  unitPrice: number;
  originalPrice: number;
  isFlashDeal?: boolean;
  quantity: number;
  stockCount: number;
  selected: boolean;
}

export interface WishlistProductItem {
  id: string;
  productId: string;
  slug: string;
  title: string;
  image: string;
  sellerName: string;
  sellerVerified: boolean;
  price: number;
  originalPrice: number;
  isFlashDeal: boolean;
  totalStock: number;
  createdAt: string;
}

export interface AddToCartInput {
  product: ProductDetail;
  productId?: string;
  variantId?: string | null;
  variants: Record<string, string>;
  quantity: number;
}

interface CartApiResponse {
  items: CartItem[];
  totalCount: number;
}

interface WishlistApiResponse {
  items: WishlistProductItem[];
  slugs: string[];
  count: number;
  saved?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  wishlistItems: WishlistProductItem[];
  savedSlugs: string[];
  totalCount: number;
  isCartLoading: boolean;
  isWishlistLoading: boolean;
  cartError: string | null;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  addItem: (input: AddToCartInput) => Promise<boolean>;
  updateQuantity: (id: string, quantity: number) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  removeSelected: () => Promise<void>;
  toggleSelect: (id: string) => Promise<void>;
  toggleSelectSeller: (sellerName: string, checked: boolean) => Promise<void>;
  toggleSelectAll: (checked: boolean) => Promise<void>;
  saveForLater: (id: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (slug: string) => Promise<boolean | null>;
  removeFromWishlist: (slugOrId: string) => Promise<void>;
  clearWishlist: () => Promise<void>;
}

export function parseTaka(price: string): number {
  const digits = price.replace(/[^\d]/g, "");
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function formatTaka(amount: number): string {
  const safeAmount = Math.max(0, Math.round(amount));
  return `৳${new Intl.NumberFormat("en-IN").format(safeAmount)}`;
}

export function buildCartItemId(
  slug: string,
  variants: Record<string, string>
): string {
  const variantKey = Object.entries(variants)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}:${value}`)
    .join("|");
  return variantKey ? `${slug}__${variantKey}` : slug;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [items, setItems] = useState<CartItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isCartLoading, setIsCartLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  const [wishlistItems, setWishlistItems] = useState<WishlistProductItem[]>([]);
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);
  const [isWishlistLoading, setIsWishlistLoading] = useState(false);

  const applyCartResponse = useCallback((data: CartApiResponse) => {
    const safeItems = Array.isArray(data.items) ? data.items : [];
    setItems(safeItems);
    setTotalCount(
      typeof data.totalCount === "number"
        ? data.totalCount
        : safeItems.reduce((sum, i) => sum + i.quantity, 0)
    );
    setCartError(null);
  }, []);

  const applyWishlistResponse = useCallback((data: WishlistApiResponse) => {
    const safeItems = Array.isArray(data.items) ? data.items : [];
    setWishlistItems(safeItems);
    setSavedSlugs(
      Array.isArray(data.slugs) ? data.slugs : safeItems.map((i) => i.slug)
    );
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setItems([]);
      setTotalCount(0);
      setCartError(null);
      return;
    }
    setIsCartLoading(true);
    try {
      const data = await apiRequest<CartApiResponse>("/cart", {
        method: "GET",
      });
      applyCartResponse(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setItems([]);
        setTotalCount(0);
        setCartError(null);
      } else {
        setCartError(
          err instanceof ApiError ? err.message : "Could not load your cart."
        );
      }
    } finally {
      setIsCartLoading(false);
    }
  }, [applyCartResponse, user]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistItems([]);
      setSavedSlugs([]);
      return;
    }
    setIsWishlistLoading(true);
    try {
      const data = await apiRequest<WishlistApiResponse>("/wishlist", {
        method: "GET",
      });
      applyWishlistResponse(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setWishlistItems([]);
        setSavedSlugs([]);
      }
    } finally {
      setIsWishlistLoading(false);
    }
  }, [applyWishlistResponse, user]);

  // Sync cart & wishlist whenever authenticated user changes
  useEffect(() => {
    if (isAuthLoading) return;
    if (!user) {
      let active = true;
      window.setTimeout(() => {
        if (!active) return;
        setItems([]);
        setTotalCount(0);
        setCartError(null);
        setIsCartLoading(false);
        setWishlistItems([]);
        setSavedSlugs([]);
        setIsWishlistLoading(false);
      }, 0);
      return () => {
        active = false;
      };
    }

    let active = true;
    (async () => {
      const [cartResult, wishlistResult] = await Promise.allSettled([
        apiRequest<CartApiResponse>("/cart", { method: "GET" }),
        apiRequest<WishlistApiResponse>("/wishlist", { method: "GET" }),
      ]);
      if (!active) return;

      if (cartResult.status === "fulfilled") {
        applyCartResponse(cartResult.value);
      } else {
        const err = cartResult.reason;
        if (err instanceof ApiError && err.status === 401) {
          setItems([]);
          setTotalCount(0);
          setCartError(null);
        } else {
          setCartError(
            err instanceof ApiError ? err.message : "Could not load your cart."
          );
        }
      }

      if (wishlistResult.status === "fulfilled") {
        applyWishlistResponse(wishlistResult.value);
      } else {
        setWishlistItems([]);
        setSavedSlugs([]);
      }

      setIsCartLoading(false);
      setIsWishlistLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [applyCartResponse, applyWishlistResponse, isAuthLoading, user]);

  const redirectToLogin = useCallback(() => {
    const search =
      typeof window !== "undefined" ? window.location.search : "";
    const nextPath = `${pathname || "/"}${search}`;
    router.push(`/login?next=${encodeURIComponent(nextPath)}`);
  }, [pathname, router]);

  const addItem = useCallback(
    async ({
      product,
      productId,
      variantId,
      variants,
      quantity,
    }: AddToCartInput): Promise<boolean> => {
      if (!user) {
        redirectToLogin();
        return false;
      }

      try {
        const data = await apiRequest<CartApiResponse>("/cart/items", {
          method: "POST",
          body: JSON.stringify({
            ...(productId ? { productId } : { slug: product.slug }),
            ...(variantId ? { variantId } : {}),
            variants,
            quantity: Math.max(1, quantity),
          }),
        });
        applyCartResponse(data);
        trackAddToCart({
          id: productId ?? product.slug,
          name: product.title,
          category: product.category,
          price: parseTakaAmount(product.price),
          quantity: Math.max(1, quantity),
        });
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          redirectToLogin();
          return false;
        }
        setCartError(
          err instanceof ApiError
            ? err.message
            : "Could not add item to cart."
        );
        throw err;
      }
    },
    [applyCartResponse, redirectToLogin, user]
  );

  const updateQuantity = useCallback(
    async (id: string, quantity: number) => {
      if (!user) return;
      const safeQty = Math.max(1, quantity);
      try {
        const data = await apiRequest<CartApiResponse>(`/cart/items/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ quantity: safeQty }),
        });
        applyCartResponse(data);
      } catch (err) {
        setCartError(
          err instanceof ApiError ? err.message : "Could not update quantity."
        );
      }
    },
    [applyCartResponse, user]
  );

  const removeItem = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        const data = await apiRequest<CartApiResponse>(`/cart/items/${id}`, {
          method: "DELETE",
        });
        applyCartResponse(data);
      } catch (err) {
        setCartError(
          err instanceof ApiError ? err.message : "Could not remove item."
        );
      }
    },
    [applyCartResponse, user]
  );

  const removeSelected = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<CartApiResponse>("/cart/selected", {
        method: "DELETE",
      });
      applyCartResponse(data);
    } catch (err) {
      setCartError(
        err instanceof ApiError
          ? err.message
          : "Could not remove selected items."
      );
    }
  }, [applyCartResponse, user]);

  const toggleSelect = useCallback(
    async (id: string) => {
      if (!user) return;
      const target = items.find((item) => item.id === id);
      if (!target) return;
      try {
        const data = await apiRequest<CartApiResponse>(`/cart/items/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ selected: !target.selected }),
        });
        applyCartResponse(data);
      } catch {
        // ignore
      }
    },
    [applyCartResponse, items, user]
  );

  const toggleSelectSeller = useCallback(
    async (sellerName: string, checked: boolean) => {
      if (!user) return;
      try {
        const data = await apiRequest<CartApiResponse>("/cart/select-all", {
          method: "PATCH",
          body: JSON.stringify({ selected: checked, storeName: sellerName }),
        });
        applyCartResponse(data);
      } catch {
        // ignore
      }
    },
    [applyCartResponse, user]
  );

  const toggleSelectAll = useCallback(
    async (checked: boolean) => {
      if (!user) return;
      try {
        const data = await apiRequest<CartApiResponse>("/cart/select-all", {
          method: "PATCH",
          body: JSON.stringify({ selected: checked }),
        });
        applyCartResponse(data);
      } catch {
        // ignore
      }
    },
    [applyCartResponse, user]
  );

  const saveForLater = useCallback(
    async (id: string) => {
      if (!user) return;
      const target = items.find((item) => item.id === id);
      if (!target) return;
      try {
        const [wishRes, cartRes] = await Promise.all([
          apiRequest<WishlistApiResponse>("/wishlist/items", {
            method: "POST",
            body: JSON.stringify({
              ...(target.productId
                ? { productId: target.productId }
                : { slug: target.slug }),
            }),
          }),
          apiRequest<CartApiResponse>(`/cart/items/${id}`, {
            method: "DELETE",
          }),
        ]);
        applyWishlistResponse(wishRes);
        applyCartResponse(cartRes);
      } catch {
        // ignore
      }
    },
    [applyCartResponse, applyWishlistResponse, items, user]
  );

  const clearCart = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<CartApiResponse>("/cart", {
        method: "DELETE",
      });
      applyCartResponse(data);
    } catch {
      // ignore
    }
  }, [applyCartResponse, user]);

  const toggleWishlist = useCallback(
    async (slug: string): Promise<boolean | null> => {
      if (!user) {
        redirectToLogin();
        return null;
      }
      try {
        const data = await apiRequest<WishlistApiResponse>("/wishlist/toggle", {
          method: "POST",
          body: JSON.stringify({ slug }),
        });
        applyWishlistResponse(data);
        return Boolean(data.saved);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          redirectToLogin();
        }
        return null;
      }
    },
    [applyWishlistResponse, redirectToLogin, user]
  );

  const removeFromWishlist = useCallback(
    async (slugOrId: string) => {
      if (!user) return;
      try {
        const data = await apiRequest<WishlistApiResponse>(
          `/wishlist/items/${encodeURIComponent(slugOrId)}`,
          { method: "DELETE" }
        );
        applyWishlistResponse(data);
      } catch {
        // ignore
      }
    },
    [applyWishlistResponse, user]
  );

  const clearWishlist = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<WishlistApiResponse>("/wishlist", {
        method: "DELETE",
      });
      applyWishlistResponse(data);
    } catch {
      // ignore
    }
  }, [applyWishlistResponse, user]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      wishlistItems,
      savedSlugs,
      totalCount,
      isCartLoading,
      isWishlistLoading,
      cartError,
      refreshCart,
      refreshWishlist,
      addItem,
      updateQuantity,
      removeItem,
      removeSelected,
      toggleSelect,
      toggleSelectSeller,
      toggleSelectAll,
      saveForLater,
      clearCart,
      toggleWishlist,
      removeFromWishlist,
      clearWishlist,
    }),
    [
      items,
      wishlistItems,
      savedSlugs,
      totalCount,
      isCartLoading,
      isWishlistLoading,
      cartError,
      refreshCart,
      refreshWishlist,
      addItem,
      updateQuantity,
      removeItem,
      removeSelected,
      toggleSelect,
      toggleSelectSeller,
      toggleSelectAll,
      saveForLater,
      clearCart,
      toggleWishlist,
      removeFromWishlist,
      clearWishlist,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
