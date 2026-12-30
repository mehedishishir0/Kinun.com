"use client";

import { useEffect, useRef, useState } from "react";

interface CountdownTimerProps {
  initialSeconds?: number;
  endAt?: string;
  onExpire?: () => void;
}

function formatSegment(value: number): string {
  return String(value).padStart(2, "0");
}

function getSecondsUntil(endAt: string): number {
  const targetMs = Date.parse(endAt);
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
}

export function CountdownTimer({
  initialSeconds = 4 * 3600 + 18 * 60 + 22,
  endAt,
  onExpire,
}: CountdownTimerProps) {
  const [remaining, setRemaining] = useState<number>(() =>
    endAt ? getSecondsUntil(endAt) : initialSeconds
  );
  const expiredCalledRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredCalledRef.current = false;

    const tick = () => {
      if (endAt) {
        const next = getSecondsUntil(endAt);
        setRemaining(next);
        if (next <= 0 && !expiredCalledRef.current) {
          expiredCalledRef.current = true;
          onExpireRef.current?.();
        }
      } else {
        setRemaining((prev) => {
          if (prev > 1) return prev - 1;
          if (onExpireRef.current) {
            if (!expiredCalledRef.current) {
              expiredCalledRef.current = true;
              onExpireRef.current();
            }
            return 0;
          }
          return initialSeconds;
        });
      }
    };

    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [endAt, initialSeconds]);

  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  return (
    <div
      className="inline-flex items-center gap-2"
      aria-label={`Flash deals end in ${formatSegment(hours)} hours ${formatSegment(minutes)} minutes ${formatSegment(seconds)} seconds`}
    >
      <span className="text-[13px] font-normal leading-[18px] text-on-surface-muted">
        Ends in
      </span>
      <div className="inline-flex items-center gap-1 tabular-nums">
        <span className="inline-flex h-6 min-w-8 items-center justify-center bg-primary px-2 text-[12px] font-semibold leading-4 text-on-primary">
          {formatSegment(hours)}
        </span>
        <span className="text-[12px] font-semibold text-primary" aria-hidden="true">
          :
        </span>
        <span className="inline-flex h-6 min-w-8 items-center justify-center bg-primary px-2 text-[12px] font-semibold leading-4 text-on-primary">
          {formatSegment(minutes)}
        </span>
        <span className="text-[12px] font-semibold text-primary" aria-hidden="true">
          :
        </span>
        <span className="inline-flex h-6 min-w-8 items-center justify-center bg-primary px-2 text-[12px] font-semibold leading-4 text-on-primary">
          {formatSegment(seconds)}
        </span>
      </div>
    </div>
  );
}
