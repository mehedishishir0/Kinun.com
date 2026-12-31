import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { OrderBkashCallbackClient } from "@/components/checkout/OrderBkashCallbackClient";

export default function OrderBkashCallbackPage() {
  return (
    <Container className="py-12">
      <Suspense
        fallback={
          <div className="mx-auto max-w-lg border border-border bg-surface p-10 text-center text-[13px] text-on-surface-muted shadow-card">
            Verifying payment...
          </div>
        }
      >
        <OrderBkashCallbackClient />
      </Suspense>
    </Container>
  );
}
