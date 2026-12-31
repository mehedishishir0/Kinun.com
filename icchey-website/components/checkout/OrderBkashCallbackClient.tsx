"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { ApiError, apiRequest } from "@/lib/api";

interface ExecuteResult {
  outcome: "success" | "failed" | "cancelled";
  message: string;
  groupCode: string;
}

// Deduplicate StrictMode double-mounts so bKash execute runs strictly once
const executeCache = new Map<string, Promise<ExecuteResult>>();

function executeOrderOnce(paymentID: string, status: string) {
  const key = `${paymentID}:${status}`;
  const existing = executeCache.get(key);
  if (existing) return existing;

  const promise = apiRequest<ExecuteResult>("/orders/bkash/execute", {
    method: "POST",
    body: JSON.stringify({ paymentID, status }),
  }).catch((err) => {
    executeCache.delete(key);
    throw err;
  });

  executeCache.set(key, promise);
  return promise;
}

export function OrderBkashCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshCart } = useCart();

  const paymentID = searchParams.get("paymentID") ?? "";
  const status = searchParams.get("status") ?? "";

  useEffect(() => {
    let active = true;
    (async () => {
      if (!paymentID) {
        router.replace(
          `/checkout/failed?reason=${encodeURIComponent("Missing bKash payment ID.")}`
        );
        return;
      }

      try {
        const res = await executeOrderOnce(paymentID, status);
        if (!active) return;

        if (res.outcome === "success") {
          await refreshCart();
          router.replace(
            `/checkout/success?order=${encodeURIComponent(res.groupCode)}`
          );
        } else {
          router.replace(
            `/checkout/failed?order=${encodeURIComponent(res.groupCode)}&status=${encodeURIComponent(res.outcome)}&reason=${encodeURIComponent(res.message)}`
          );
        }
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : "Could not verify bKash payment.";
        router.replace(`/checkout/failed?reason=${encodeURIComponent(msg)}`);
      }
    })();
    return () => {
      active = false;
    };
  }, [paymentID, refreshCart, router, status]);

  return (
    <section className="mx-auto flex max-w-lg flex-col items-center justify-center gap-3 border border-border bg-surface p-10 text-center shadow-card">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
      <h1 className="text-[18px] font-semibold text-primary">
        Verifying bKash Payment...
      </h1>
      <p className="text-[13px] text-on-surface-muted">
        Please wait while we confirm your order payment with bKash. Do not close
        this page.
      </p>
    </section>
  );
}
