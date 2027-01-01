import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { OrderSuccessClient } from "@/components/checkout/OrderSuccessClient";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
};

export default function OrderSuccessPage() {
  return (
    <Container className="py-10 md:py-14">
      <Suspense
        fallback={
          <div className="mx-auto max-w-2xl border border-border bg-surface p-10 text-center text-[13px] text-on-surface-muted shadow-card">
            Loading order confirmation...
          </div>
        }
      >
        <OrderSuccessClient />
      </Suspense>
    </Container>
  );
}
