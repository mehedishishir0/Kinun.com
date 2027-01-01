import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { CheckoutPageClient } from "@/components/checkout/CheckoutPageClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Review your delivery address, promo discount, and order summary.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <Container className="py-6 md:py-8">
      <Suspense
        fallback={
          <div className="border border-border bg-surface p-10 text-center text-[13px] text-on-surface-muted shadow-card">
            Loading checkout...
          </div>
        }
      >
        <CheckoutPageClient />
      </Suspense>
    </Container>
  );
}
