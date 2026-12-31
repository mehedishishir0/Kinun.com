"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Check, Loader2, XCircle } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";

interface CallbackResult {
  outcome: "success" | "failed" | "cancelled" | "refunded";
  message?: string;
  subscription?: {
    planName: string;
    durationDays: number;
    totalAmount: number;
    bkashTrxId: string | null;
    invoiceNumber: string;
    expiresAt: string | null;
  };
}

// Share one in-flight verification request per paymentID across React StrictMode
// double-mounts so bKash execute is strictly called once.
const verificationCache = new Map<string, Promise<CallbackResult>>();

function verifyPaymentOnce(
  paymentID: string,
  status: string
): Promise<CallbackResult> {
  const key = `${paymentID}:${status}`;
  const existing = verificationCache.get(key);
  if (existing) return existing;

  const promise = apiRequest<CallbackResult>(
    "/seller/subscription/bkash/execute",
    {
      method: "POST",
      body: JSON.stringify({ paymentID, status }),
    }
  ).catch((err) => {
    verificationCache.delete(key);
    throw err;
  });

  verificationCache.set(key, promise);
  return promise;
}

export function BkashCallbackClient() {
  const searchParams = useSearchParams();
  const paymentID = searchParams.get("paymentID") ?? "";
  const status = searchParams.get("status") ?? "";

  const [isLoading, setIsLoading] = useState(true);
  const [result, setResult] = useState<CallbackResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!paymentID) {
        setError("Missing bKash payment ID in callback URL.");
        setIsLoading(false);
        return;
      }

      try {
        const res = await verifyPaymentOnce(paymentID, status);
        if (!active) return;
        setResult(res);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not verify bKash payment."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [paymentID, status]);

  if (isLoading) {
    return (
      <section className="mx-auto flex max-w-lg flex-col items-center justify-center gap-3 border border-border bg-surface p-10 text-center shadow-card">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <h1 className="text-[18px] font-semibold text-primary">
          Verifying bKash Payment...
        </h1>
        <p className="text-[13px] text-on-surface-muted">
          Please wait while we confirm your transaction with bKash.
        </p>
      </section>
    );
  }

  const isSuccess = result?.outcome === "success";
  const isCancelled = result?.outcome === "cancelled";

  return (
    <section className="mx-auto flex max-w-lg flex-col gap-5 border border-border border-t-2 border-t-primary bg-surface p-6 shadow-card sm:p-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          className={`flex h-12 w-12 items-center justify-center ${
            isSuccess
              ? "bg-success-container text-success-text"
              : isCancelled
                ? "bg-accent-container text-on-accent-container"
                : "bg-error-container text-error-text"
          }`}
        >
          {isSuccess ? (
            <Check className="h-6 w-6" />
          ) : isCancelled ? (
            <AlertTriangle className="h-6 w-6" />
          ) : (
            <XCircle className="h-6 w-6" />
          )}
        </span>

        <h1 className="text-[20px] font-semibold text-primary">
          {isSuccess
            ? "Subscription Activated"
            : isCancelled
              ? "Payment Cancelled"
              : "Payment Not Completed"}
        </h1>

        <p className="text-[13px] text-on-surface-muted">
          {error ||
            result?.message ||
            (isSuccess
              ? "You can now upload your Hero Banner for admin review."
              : "Please try the payment again from Subscription Plans.")}
        </p>
      </div>

      {result?.subscription && (
        <dl className="flex flex-col gap-2 border border-border bg-background p-4 text-[13px] tabular-nums">
          <div className="flex justify-between gap-2">
            <dt className="text-on-surface-muted">Plan</dt>
            <dd className="font-semibold text-primary">
              {result.subscription.planName} ({result.subscription.durationDays}{" "}
              days)
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-on-surface-muted">Amount</dt>
            <dd className="font-semibold text-primary">
              {formatTaka(result.subscription.totalAmount)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-on-surface-muted">Invoice</dt>
            <dd className="text-on-surface">
              {result.subscription.invoiceNumber}
            </dd>
          </div>
          {result.subscription.bkashTrxId && (
            <div className="flex justify-between gap-2">
              <dt className="text-on-surface-muted">bKash TrxID</dt>
              <dd className="font-semibold text-primary">
                {result.subscription.bkashTrxId}
              </dd>
            </div>
          )}
        </dl>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        {isSuccess ? (
          <Link
            href="/hero-ads"
            className="inline-flex h-10 items-center bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            Upload Hero Banner
          </Link>
        ) : (
          <Link
            href="/subscription"
            className="inline-flex h-10 items-center bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            Back to Subscription
          </Link>
        )}
      </div>
    </section>
  );
}
