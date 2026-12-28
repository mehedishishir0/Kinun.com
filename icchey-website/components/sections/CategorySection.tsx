"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CategoryCard } from "@/components/ui/CategoryCard";
import { Container } from "@/components/ui/Container";
import { CATEGORIES } from "@/data/home";

const VISIBLE_SLOTS = 12;
const ROTATION_INTERVAL_MS = 2800;
const EXIT_DURATION_MS = 220;

interface RotationState {
  slots: number[];
  queue: number[];
  nextStep: number;
  exitingSlots: number[];
  enteringSlots: Record<number, number>;
  tick: number;
}

function createInitialState(): RotationState {
  const initialCount = Math.min(VISIBLE_SLOTS, CATEGORIES.length);
  return {
    slots: Array.from({ length: initialCount }, (_, i) => i),
    queue: Array.from(
      { length: Math.max(0, CATEGORIES.length - initialCount) },
      (_, i) => initialCount + i
    ),
    nextStep: 0,
    exitingSlots: [],
    enteringSlots: {},
    tick: 0,
  };
}

export function CategorySection() {
  const [state, setState] = useState<RotationState>(createInitialState);
  const [isPaused, setIsPaused] = useState(false);
  const swapTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (isPaused || CATEGORIES.length <= VISIBLE_SLOTS) return;

    const intervalId = window.setInterval(() => {
      setState((prev) => {
        if (prev.queue.length === 0) return prev;
        const slotA = prev.nextStep % 6;
        const slotB = 6 + ((prev.nextStep + 3) % 6);
        const targets = prev.queue.length >= 2 ? [slotA, slotB] : [slotA];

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
  }, [isPaused]);

  return (
    <section id="categories">
      <Container className="py-8 md:py-10">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary md:text-[26px] md:leading-8">
              Shop by Categories
            </h2>
            <p className="text-[14px] font-normal leading-5 text-on-surface-muted">
              {CATEGORIES.length} curated departments, refreshing live.
            </p>
          </div>

          <Link
            href="#categories"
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
          className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-3 lg:grid-cols-6"
        >
          {state.slots.map((categoryIndex, slotIndex) => {
            const category = CATEGORIES[categoryIndex];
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
