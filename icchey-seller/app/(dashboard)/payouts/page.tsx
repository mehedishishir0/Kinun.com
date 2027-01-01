import type { Metadata } from "next";

export const metadata: Metadata = { title: "Payouts — Icchey Seller" };

export default function PayoutsPage() {
  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Payouts
      </h1>
      <div className="border border-border bg-surface p-8 text-[14px] text-on-surface-muted shadow-card">
        Settlements and payout history are ready to be built here.
      </div>
    </div>
  );
}
