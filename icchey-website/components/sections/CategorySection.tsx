"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CategoryCard } from "@/components/ui/CategoryCard";
import { Container } from "@/components/ui/Container";
import type { CategoryColorKey, CategoryItem } from "@/types/marketplace";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

const VISIBLE_SLOTS = 12;
const ROTATION_INTERVAL_MS = 2800;
const EXIT_DURATION_MS = 220;

const COLOR_CYCLE: CategoryColorKey[] = [
  "teal",
  "blue",
  "coral",
  "olive",
  "rose",
  "sage",
  "lavender",
  "apricot",
  "butter",
  "sky",
  "mint",
  "sand",
];

const VALID_COLORS = new Set<string>(COLOR_CYCLE);

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  colorKey: string | null;
}

interface RotationState {
  slots: number[];
  queue: number[];
  nextStep: number;
  exitingSlots: number[];
  enteringSlots: Record<number, number>;
  tick: number;
}

function createInitialState(length: number): RotationState {
  const initialCount = Math.min(VISIBLE_SLOTS, length);
  return {
    slots: Array.from({ length: initialCount }, (_, i) => i),
    queue: Array.from(
      { length: Math.max(0, length - initialCount) },
      (_, i) => initialCount + i
    ),
    nextStep: 0,
    exitingSlots: [],
    enteringSlots: {},
    tick: 0,
  };
}

function resolveColorKey(
  rawColor: string | null,
  index: number
): CategoryColorKey {
  if (rawColor && VALID_COLORS.has(rawColor)) {
    return rawColor as CategoryColorKey;
  }
  return COLOR_CYCLE[index % COLOR_CYCLE.length];
}

export function CategorySection() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [state, setState] = useState<RotationState>(() => createInitialState(0));
  const [isPaused, setIsPaused] = useState(false);
  const swapTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/categories`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          setCategories([]);
          return;
        }
        const data = (await res.json()) as { categories?: ApiCategory[] };
        const mapped: CategoryItem[] = (data.categories ?? []).map(
          (cat, index) => ({
            id: cat.id,
            name: cat.name,
            image: cat.imageUrl ?? "",
            color: resolveColorKey(cat.colorKey, index),
            href: `/products?category=${encodeURIComponent(cat.slug)}`,
          })
        );
        setCategories(mapped);
        setState(createInitialState(mapped.length));
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setCategories([]);
      } finally {
        setIsLoading(false);
      }
    })();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isPaused || categories.length <= VISIBLE_SLOTS) return;

    const intervalId = window.setInterval(() => {
      setState((prev) => {
        if (prev.queue.length === 0) return prev;
        const half = Math.max(1, Math.floor(prev.slots.length / 2));
        const slotA = prev.nextStep % half;
        const slotB = half + ((prev.nextStep + 3) % (prev.slots.length - half || 1));
        const targets =
          prev.queue.length >= 2 && slotA !== slotB ? [slotA, slotB] : [slotA];

        if (swapTimeoutRef.current !== null) {
          window.clearTimeout(swapTimeoutRef.current);
        }

        swapTimeoutRef.current = window.setTimeout(() => {
          setState((current) => {
            if (current.queue.length === 0) return current;
            const nextSlots = [...current.slots];
            const nextQueue = [...current.queue];
            const nextEntering: Record<number, number> = {
              ...current.enteringSlots,
            };
            const nextTick = current.tick + 1;

            for (const slotIndex of targets) {
              const incoming = nextQueue.shift();
              if (incoming === undefined) continue;
              const outgoing = nextSlots[slotIndex];
              nextSlots[slotIndex] = incoming;
              nextQueue.push(outgoing);
              nextEntering[slotIndex] = nextTick;
            }

            return {
              slots: nextSlots,
              queue: nextQueue,
              nextStep: current.nextStep + 1,
              exitingSlots: [],
              enteringSlots: nextEntering,
              tick: nextTick,
            };
          });
        }, EXIT_DURATION_MS);

        return {
          ...prev,
          exitingSlots: targets,
        };
      });
    }, ROTATION_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      if (swapTimeoutRef.current !== null) {
        window.clearTimeout(swapTimeoutRef.current);
        swapTimeoutRef.current = null;
      }
    };
  }, [isPaused, categories.length]);

  if (!isLoading && categories.length === 0) {
    return null;
  }

  return (
    <section id="categories">
      <Container className="py-8 md:py-10">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary md:text-[26px] md:leading-8">
              Shop by Categories
            </h2>
            <p className="text-[14px] font-normal leading-5 text-on-surface-muted">
              {isLoading
                ? "Loading departments..."
                : categories.length > VISIBLE_SLOTS
                  ? `${categories.length} curated departments, refreshing live.`
                  : `${categories.length} curated ${categories.length === 1 ? "department" : "departments"}.`}
            </p>
          </div>

          <Link
            href="/products"
            className="shrink-0 whitespace-nowrap text-[14px] font-medium leading-5 text-primary transition-opacity duration-150 ease-out hover:opacity-75"
          >
            View all &rarr;
          </Link>
        </div>

        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:gap-3 lg:grid-cols-6"
        >
          {isLoading
            ? Array.from({ length: 12 }).map((_, idx) => (
                <div
                  key={`cat-skeleton-${idx}`}
                  className="flex flex-col overflow-hidden border border-border bg-surface shadow-card"
                >
                  <div className="aspect-[4/3] w-full animate-pulse bg-surface-subtle" />
                  <div className="border-t border-border px-2 py-2">
                    <div className="mx-auto h-3.5 w-2/3 animate-pulse bg-surface-subtle" />
                  </div>
                </div>
              ))
            : state.slots.map((categoryIndex, slotIndex) => {
                const category = categories[categoryIndex];
                if (!category) return null;
                const isExiting = state.exitingSlots.includes(slotIndex);
                const enterVersion = state.enteringSlots[slotIndex] ?? 0;

                return (
                  <CategoryCard
                    key={`${slotIndex}-${category.id}-${enterVersion}`}
                    category={category}
                    isExiting={isExiting}
                    isEntering={enterVersion > 0 && !isExiting}
                  />
                );
              })}
        </div>
      </Container>
    </section>
  );
}
