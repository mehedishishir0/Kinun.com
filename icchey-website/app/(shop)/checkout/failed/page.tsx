import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { OrderFailedClient } from "@/components/checkout/OrderFailedClient";

export const metadata: Metadata = {
  title: "Payment Failed",
  robots: { index: false, follow: false },
};

export default function OrderFailedPage() {
  return (
    <Container className="py-10 md:py-14">
      <Suspense
        fallback={
          <div className="mx-auto max-w-lg border border-border bg-surface p-10 text-center text-[13px] text-on-surface-muted shadow-card">
            Loading payment status...
          </div>
        }
      >
        <OrderFailedClient />
      </Suspense>
    </Container>
  );
}
