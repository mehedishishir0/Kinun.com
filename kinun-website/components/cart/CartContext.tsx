"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { PRODUCTS_CATALOG } from "@/data/products";
import type { ProductDetail } from "@/types/marketplace";

export interface CartItem {
  id: string;
  slug: string;
  title: string;
  shortTitle: string;
  image: string;
  sellerName: string;
  sellerInitials: string;
  sellerVerified: boolean;
  variants: Record<string, string>;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  stockCount: number;
  selected: boolean;
}

interface AddToCartInput {
  product: ProductDetail;
  variants: Record<string, string>;
  quantity: number;
}

interface CartStoreState {
  items: CartItem[];
  savedSlugs: string[];
}

interface CartContextValue {
  items: CartItem[];
  savedSlugs: string[];
  totalCount: number;
  addItem: (input: AddToCartInput) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  removeSelected: () => void;
  toggleSelect: (id: string) => void;
  toggleSelectSeller: (sellerName: string, checked: boolean) => void;
  toggleSelectAll: (checked: boolean) => void;
  saveForLater: (id: string) => void;
  clearCart: () => void;
  toggleWishlist: (slug: string) => void;
  removeFromWishlist: (slug: string) => void;
  clearWishlist: () => void;
}

const STORAGE_KEY = "veloce-market-cart-v1";
const SAVED_STORAGE_KEY = "veloce-market-saved-v1";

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

function createInitialSeedItems(): CartItem[] {
  const seedSpecs: {
    slug: string;
    quantity: number;
    variantOverrides?: Record<string, string>;
  }[] = [
    {
      slug: "studio-anc-headphones",
      quantity: 1,
      variantOverrides: {
        Color: "Matte Obsidian",
        "Edition / Fit": "Standard Over-Ear",
      },
    },
    {
      slug: "merino-wool-overshirt",
      quantity: 1,
      variantOverrides: {
        Size: "M",
        Color: "Charcoal",
      },
    },
    {
      slug: "acetate-polarized-sunglasses",
      quantity: 1,
      variantOverrides: {
        Frame: "Tortoiseshell",
      },
    },
  ];

  const items: CartItem[] = [];

  for (const spec of seedSpecs) {
    const product = PRODUCTS_CATALOG.find((p) => p.slug === spec.slug);
    if (!product) continue;

    const defaultVariants = Object.fromEntries(
      product.variants.map((group) => [
        group.name,
        group.options[0]?.displayLabel ?? group.options[0]?.label ?? "",
      ])
    );
    const variants = spec.variantOverrides ?? defaultVariants;

    items.push({
      id: buildCartItemId(product.slug, variants),
      slug: product.slug,
      title: product.title,
      shortTitle: product.shortTitle,
      image: product.images[0]?.src ?? "",
      sellerName: product.seller.name,
      sellerInitials: product.seller.initials,
      sellerVerified: product.seller.verified,
      variants,
      unitPrice: parseTaka(product.price),
      originalPrice: parseTaka(product.originalPrice),
      quantity: spec.quantity,
      stockCount: product.stockCount,
      selected: true,
    });
  }

  return items;
}

const DEFAULT_WISHLIST_SLUGS = [
  "apex-titanium-watch",
  "barista-espresso-maker",
  "opal-sphere-desk-lamp",
  "blue-women-s-handbag",
];

const SERVER_SNAPSHOT: CartStoreState = {
  items: createInitialSeedItems(),
  savedSlugs: DEFAULT_WISHLIST_SLUGS,
};

let clientState: CartStoreState | null = null;
const listeners = new Set<() => void>();

function readClientStore(): CartStoreState {
  if (clientState) return clientState;
  try {
    const storedCart = window.localStorage.getItem(STORAGE_KEY);
    const storedSaved = window.localStorage.getItem(SAVED_STORAGE_KEY);
    const parsedItems = storedCart
      ? (JSON.parse(storedCart) as CartItem[])
      : null;
    const parsedSaved = storedSaved
      ? (JSON.parse(storedSaved) as string[])
      : null;
    clientState = {
      items: Array.isArray(parsedItems) ? parsedItems : SERVER_SNAPSHOT.items,
      savedSlugs: Array.isArray(parsedSaved)
        ? parsedSaved
        : SERVER_SNAPSHOT.savedSlugs,
    };
  } catch {
    clientState = SERVER_SNAPSHOT;
  }
  return clientState;
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function writeClientStore(next: CartStoreState) {
  clientState = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next.items));
    window.localStorage.setItem(
      SAVED_STORAGE_KEY,
      JSON.stringify(next.savedSlugs)
    );
  } catch {
    // Ignore storage quota or access errors.
  }
  emitChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === SAVED_STORAGE_KEY) {
      clientState = null;
      emitChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot(): CartStoreState {
  return SERVER_SNAPSHOT;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const store = useSyncExternalStore(
    subscribe,
    readClientStore,
    getServerSnapshot
  );

  const addItem = useCallback(
    ({ product, variants, quantity }: AddToCartInput) => {
      const current = readClientStore();
      const id = buildCartItemId(product.slug, variants);
      const existing = current.items.find((item) => item.id === id);
      const nextItems = existing
        ? current.items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  quantity: Math.min(item.stockCount, item.quantity + quantity),
                  selected: true,
                }
              : item
          )
        : [
            {
              id,
              slug: product.slug,
              title: product.title,
              shortTitle: product.shortTitle,
              image: product.images[0]?.src ?? "",
              sellerName: product.seller.name,
              sellerInitials: product.seller.initials,
              sellerVerified: product.seller.verified,
              variants,
              unitPrice: parseTaka(product.price),
              originalPrice: parseTaka(product.originalPrice),
              quantity: Math.min(product.stockCount, Math.max(1, quantity)),
              stockCount: product.stockCount,
              selected: true,
            },
            ...current.items,
          ];
      writeClientStore({ ...current, items: nextItems });
    },
    []
  );

  const updateQuantity = useCallback((id: string, quantity: number) => {
    const current = readClientStore();
    const nextItems = current.items.map((item) =>
      item.id === id
        ? {
            ...item,
            quantity: Math.min(item.stockCount, Math.max(1, quantity)),
          }
        : item
    );
    writeClientStore({ ...current, items: nextItems });
  }, []);

  const removeItem = useCallback((id: string) => {
    const current = readClientStore();
    writeClientStore({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    });
  }, []);

  const removeSelected = useCallback(() => {
    const current = readClientStore();
    writeClientStore({
      ...current,
      items: current.items.filter((item) => !item.selected),
    });
  }, []);

  const toggleSelect = useCallback((id: string) => {
    const current = readClientStore();
    writeClientStore({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      ),
    });
  }, []);

  const toggleSelectSeller = useCallback(
    (sellerName: string, checked: boolean) => {
      const current = readClientStore();
      writeClientStore({
        ...current,
        items: current.items.map((item) =>
          item.sellerName === sellerName ? { ...item, selected: checked } : item
        ),
      });
    },
    []
  );

  const toggleSelectAll = useCallback((checked: boolean) => {
    const current = readClientStore();
    writeClientStore({
      ...current,
      items: current.items.map((item) => ({ ...item, selected: checked })),
    });
  }, []);

  const saveForLater = useCallback((id: string) => {
    const current = readClientStore();
    const target = current.items.find((item) => item.id === id);
    if (!target) return;
    const nextSaved = current.savedSlugs.includes(target.slug)
      ? current.savedSlugs
      : [target.slug, ...current.savedSlugs];
    writeClientStore({
      items: current.items.filter((item) => item.id !== id),
      savedSlugs: nextSaved,
    });
  }, []);

  const clearCart = useCallback(() => {
    const current = readClientStore();
    writeClientStore({ ...current, items: [] });
  }, []);

  const toggleWishlist = useCallback((slug: string) => {
    const current = readClientStore();
    const exists = current.savedSlugs.includes(slug);
    writeClientStore({
      ...current,
      savedSlugs: exists
        ? current.savedSlugs.filter((item) => item !== slug)
        : [slug, ...current.savedSlugs],
    });
  }, []);

  const removeFromWishlist = useCallback((slug: string) => {
    const current = readClientStore();
    writeClientStore({
      ...current,
      savedSlugs: current.savedSlugs.filter((item) => item !== slug),
    });
  }, []);

  const clearWishlist = useCallback(() => {
    const current = readClientStore();
    writeClientStore({ ...current, savedSlugs: [] });
  }, []);

  const totalCount = useMemo(
    () => store.items.reduce((sum, item) => sum + item.quantity, 0),
    [store.items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items: store.items,
      savedSlugs: store.savedSlugs,
      totalCount,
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
      store.items,
      store.savedSlugs,
      totalCount,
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
