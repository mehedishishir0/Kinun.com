import type { Metadata } from "next";

export const metadata: Metadata = { title: "Orders — Kinun Seller" };

export default function OrdersPage() {
  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Orders
      </h1>
      <div className="border border-border bg-surface p-8 text-[14px] text-on-surface-muted shadow-card">
        Order fulfillment view is ready to be built here.
      </div>
    </div>
  );
}
