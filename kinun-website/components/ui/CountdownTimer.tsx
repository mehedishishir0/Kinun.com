"use client";

import { useEffect, useState } from "react";

interface CountdownTimerProps {
  initialSeconds?: number;
}

function formatSegment(value: number): string {
  return String(value).padStart(2, "0");
}

export function CountdownTimer({
  initialSeconds = 4 * 3600 + 18 * 60 + 22,
}: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(initialSeconds);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRemaining((prev) => (prev > 0 ? prev - 1 : initialSeconds));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [initialSeconds]);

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
        <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-md bg-primary px-2 text-[12px] font-semibold leading-4 text-on-primary">
          {formatSegment(hours)}
        </span>
        <span className="text-[12px] font-semibold text-primary" aria-hidden="true">
          :
        </span>
        <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-md bg-primary px-2 text-[12px] font-semibold leading-4 text-on-primary">
          {formatSegment(minutes)}
        </span>
        <span className="text-[12px] font-semibold text-primary" aria-hidden="true">
          :
        </span>
        <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-md bg-primary px-2 text-[12px] font-semibold leading-4 text-on-primary">
          {formatSegment(seconds)}
        </span>
      </div>
    </div>
  );
}
