export interface ShowcaseStore {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  rating: number;
  reviewCount: number;
  productCount: number;
  totalSold: number;
  isOfficial: boolean;
}

export interface StoreShowcaseResponse {
  officialStores: ShowcaseStore[];
  bestSellerStores: ShowcaseStore[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

let cachedPromise: Promise<StoreShowcaseResponse> | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 15_000;

export function fetchStoreShowcase(): Promise<StoreShowcaseResponse> {
  const now = Date.now();
  if (cachedPromise && now - cachedAt < CACHE_TTL_MS) {
    return cachedPromise;
  }

  cachedAt = now;
  cachedPromise = fetch(`${API_BASE_URL}/stores/showcase`, {
    method: "GET",
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) {
        return { officialStores: [], bestSellerStores: [] };
      }
      const data = (await res.json()) as Partial<StoreShowcaseResponse>;
      return {
        officialStores: Array.isArray(data.officialStores)
          ? data.officialStores
          : [],
        bestSellerStores: Array.isArray(data.bestSellerStores)
          ? data.bestSellerStores
          : [],
      };
    })
    .catch(() => ({ officialStores: [], bestSellerStores: [] }));

  return cachedPromise;
}

export function getStoreInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}
