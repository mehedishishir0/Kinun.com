"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  LayoutGrid,
  Loader2,
  Package,
  Search,
  X,
} from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

const RECENT_KEY = "icchey-recent-searches-v1";
const MAX_RECENT = 5;

interface SuggestedCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
}

interface SuggestedProduct {
  id: string;
  slug: string;
  title: string;
  seller: string;
  categoryName: string;
  categorySlug: string;
  image: string | null;
  price: number;
  originalPrice: number;
  discountPercent: number;
}

interface SuggestionsResponse {
  query: string;
  categories: SuggestedCategory[];
  suggestions: string[];
  products: SuggestedProduct[];
}

function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean) return readRecentSearches();
  const prev = readRecentSearches().filter(
    (item) => item.toLowerCase() !== clean.toLowerCase()
  );
  const next = [clean, ...prev].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(needle.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <strong className="font-semibold text-primary">
        {text.slice(idx, idx + needle.length)}
      </strong>
      {text.slice(idx + needle.length)}
    </>
  );
}

interface NavbarSearchProps {
  variant: "desktop" | "mobile";
}

export function NavbarSearch({ variant }: NavbarSearchProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<SuggestionsResponse | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const loadSuggestions = useCallback(async (term: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    try {
      const qs = term.trim()
        ? `?q=${encodeURIComponent(term.trim())}&limit=5`
        : "?limit=5";
      const res = await fetch(`${API_BASE_URL}/products/search/suggestions${qs}`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const json = (await res.json()) as SuggestionsResponse;
      if (!controller.signal.aborted) {
        setData(json);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, []);

  // Load debounced suggestions when open
  useEffect(() => {
    if (!isOpen) return;
    const id = window.setTimeout(() => {
      void loadSuggestions(query);
    }, query.trim() ? 180 : 0);
    return () => window.clearTimeout(id);
  }, [isOpen, query, loadSuggestions]);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const navigateToSearch = useCallback(
    (term: string) => {
      const clean = term.trim();
      setIsOpen(false);
      setActiveIndex(-1);
      if (!clean) {
        router.push("/products");
        return;
      }
      setQuery(clean);
      setRecent(saveRecentSearch(clean));
      router.push(`/products?q=${encodeURIComponent(clean)}`);
    },
    [router]
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const suggestions = data?.suggestions ?? [];
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      navigateToSearch(suggestions[activeIndex]);
      return;
    }
    navigateToSearch(query);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const list = query.trim() ? (data?.suggestions ?? []) : recent;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      if (list.length > 0) {
        setActiveIndex((prev) => (prev + 1) % list.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (list.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? list.length - 1 : prev - 1));
      }
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleRemoveRecent = (term: string) => {
    const next = recent.filter((item) => item !== term);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const isDesktop = variant === "desktop";
  const inputId = isDesktop ? "desktop-search" : "mobile-search";
  const hasQuery = query.trim().length > 0;
  const suggestions = data?.suggestions ?? [];
  const categories = data?.categories ?? [];
  const products = data?.products ?? [];

  return (
    <div
      ref={containerRef}
      className={
        isDesktop
          ? "relative hidden max-w-[672px] flex-1 md:block"
          : "relative mb-3 md:hidden"
      }
    >
      <form
        role="search"
        onSubmit={handleSubmit}
        className={`flex items-center border bg-surface-subtle transition-colors ${
          isOpen ? "border-primary bg-surface" : "border-border"
        } ${isDesktop ? "h-[42px] pl-3.5 pr-1.5" : "h-[40px] pl-3 pr-1"}`}
      >
        <label htmlFor={inputId} className="sr-only">
          Search products, categories or stores
        </label>
        <Search
          className="h-4 w-4 shrink-0 text-on-surface-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          id={inputId}
          name="q"
          type="text"
          autoComplete="off"
          value={query}
          onFocus={() => {
            setRecent(readRecentSearches());
            setIsOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search products, categories or brands..."
          className={`h-full min-w-0 flex-1 bg-transparent text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none ${
            isDesktop ? "px-2.5" : "px-2"
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveIndex(-1);
            }}
            aria-label="Clear search"
            className="mr-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center text-on-surface-muted hover:text-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          className={`h-7 shrink-0 cursor-pointer bg-primary text-[12px] font-medium leading-4 text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            isDesktop ? "px-4 tracking-[0.25px]" : "px-3"
          }`}
        >
          Search
        </button>
      </form>

      {/* Suggestions Dropdown */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[75vh] overflow-y-auto border border-border bg-surface shadow-card-hover"
        >
          {/* Loading state */}
          {isLoading && !data && (
            <div className="flex items-center justify-center gap-2 py-6 text-[13px] text-on-surface-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Searching...</span>
            </div>
          )}

          {/* Empty query: Recent + Browse Categories */}
          {!hasQuery && (
            <div className="divide-y divide-border">
              {recent.length > 0 && (
                <div className="p-3">
                  <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                    Recent Searches
                  </p>
                  <ul className="flex flex-col">
                    {recent.map((term, idx) => (
                      <li key={term} className="flex items-center">
                        <button
                          type="button"
                          onClick={() => navigateToSearch(term)}
                          className={`flex flex-1 cursor-pointer items-center gap-2.5 px-2 py-1.5 text-left text-[13px] text-on-surface hover:bg-surface-subtle ${
                            activeIndex === idx ? "bg-surface-subtle" : ""
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0 text-on-surface-muted" />
                          <span className="truncate">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecent(term)}
                          aria-label={`Remove ${term}`}
                          className="cursor-pointer p-1.5 text-on-surface-muted hover:text-error"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {categories.length > 0 && (
                <div className="p-3">
                  <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                    Popular Categories
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/products?category=${encodeURIComponent(cat.slug)}`}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 text-[12px] font-medium text-primary transition-colors hover:border-primary hover:bg-surface-subtle"
                      >
                        <LayoutGrid className="h-3 w-3 text-on-surface-muted" />
                        <span>{cat.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active query: Suggestions + Categories + Top Ranked Products */}
          {hasQuery && data && (
            <div className="divide-y divide-border">
              {/* Keyword Suggestions */}
              {suggestions.length > 0 && (
                <div className="py-1.5">
                  {suggestions.map((text, idx) => (
                    <button
                      key={`${text}-${idx}`}
                      type="button"
                      onClick={() => navigateToSearch(text)}
                      className={`flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-[13px] text-on-surface hover:bg-surface-subtle ${
                        activeIndex === idx ? "bg-surface-subtle" : ""
                      }`}
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 text-on-surface-muted" />
                      <span className="truncate">
                        <HighlightMatch text={text} query={query} />
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matching Categories */}
              {categories.length > 0 && (
                <div className="p-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                    Categories
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/products?category=${encodeURIComponent(cat.slug)}`}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 text-[12px] font-medium text-primary transition-colors hover:border-primary"
                      >
                        <LayoutGrid className="h-3 w-3 text-on-surface-muted" />
                        <span>{cat.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Products (Exact first, then related) */}
              {products.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                    Matching Products
                  </p>
                  <ul className="flex flex-col">
                    {products.map((prod) => (
                      <li key={prod.id}>
                        <Link
                          href={`/products/${prod.slug}`}
                          onClick={() => {
                            setRecent(saveRecentSearch(query));
                            setIsOpen(false);
                          }}
                          className="flex items-center gap-3 px-2 py-2 transition-colors hover:bg-surface-subtle"
                        >
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                            {prod.image ? (
                              <Image
                                src={prod.image}
                                alt={prod.title}
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4 text-on-surface-muted" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] text-on-surface">
                              <HighlightMatch text={prod.title} query={query} />
                            </p>
                            <p className="truncate text-[11px] text-on-surface-muted">
                              {prod.categoryName} &middot; {prod.seller}
                            </p>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <p className="text-[13px] font-semibold text-primary">
                              {formatTaka(prod.price)}
                            </p>
                            {prod.originalPrice > prod.price && (
                              <p className="text-[11px] text-on-surface-muted line-through">
                                {formatTaka(prod.originalPrice)}
                              </p>
                            )}
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Empty Match */}
              {!isLoading &&
                suggestions.length === 0 &&
                categories.length === 0 &&
                products.length === 0 && (
                  <p className="px-4 py-6 text-center text-[13px] text-on-surface-muted">
                    No matching products or categories for &ldquo;{query.trim()}
                    &rdquo;.
                  </p>
                )}

              {/* Footer: View all results */}
              <button
                type="button"
                onClick={() => navigateToSearch(query)}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 bg-surface-subtle px-4 py-2.5 text-[12px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
              >
                <span>View all results for &ldquo;{query.trim()}&rdquo;</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
