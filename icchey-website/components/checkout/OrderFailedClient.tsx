"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, XCircle } from "lucide-react";

export function OrderFailedClient() {
  const searchParams = useSearchParams();
  const orderCode = searchParams.get("order") ?? "";
  const status = searchParams.get("status") ?? "failed";
  const reason =
    searchParams.get("reason") ??
    "Your bKash payment was not completed. No money has been charged.";
  const isCancelled = status === "cancelled";

  return (
    <section className="mx-auto flex max-w-lg flex-col items-center gap-5 border border-border border-t-2 border-t-error bg-surface p-6 text-center shadow-card sm:p-8">
      <span
        className={`flex h-14 w-14 items-center justify-center ${
          isCancelled
            ? "bg-accent-container text-on-accent-container"
            : "bg-error-container text-error-text"
        }`}
      >
        {isCancelled ? (
          <AlertTriangle className="h-7 w-7" />
        ) : (
          <XCircle className="h-7 w-7" />
        )}
      </span>

      <div className="flex flex-col gap-1.5">
        <h1 className="text-[22px] font-semibold text-primary">
          {isCancelled ? "Payment Cancelled" : "Payment Failed"}
        </h1>
        <p className="text-[14px] leading-5 text-on-surface-muted">{reason}</p>
        {orderCode && (
          <p className="mt-1 text-[12px] text-on-surface-muted tabular-nums">
            Reference: <strong className="text-primary">{orderCode}</strong>
          </p>
        )}
      </div>

      <p className="w-full border border-border bg-background px-4 py-3 text-[12px] text-on-surface-muted">
        Don&apos;t worry — all selected products are still safely saved in your
        cart so you can try again or switch to Cash on Delivery.
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/checkout"
          className="inline-flex h-10 items-center bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
        >
          Retry Checkout
        </Link>
        <Link
          href="/cart"
          className="inline-flex h-10 items-center border border-border-strong bg-surface px-5 text-[13px] font-semibold text-primary hover:border-primary"
        >
          Back to Cart
        </Link>
      </div>
    </section>
  );
}
