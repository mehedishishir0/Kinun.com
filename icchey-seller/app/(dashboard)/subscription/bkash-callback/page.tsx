import { Suspense } from "react";
import { BkashCallbackClient } from "@/components/subscription/BkashCallbackClient";

export default function BkashCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg border border-border bg-surface p-10 text-center text-[13px] text-on-surface-muted shadow-card">
          Loading payment status...
        </div>
      }
    >
      <BkashCallbackClient />
    </Suspense>
  );
}
