import type { Metadata } from "next";
import { CartPageClient } from "@/components/cart/CartPageClient";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Shopping Cart — Veloce Market",
  description:
    "Review items in your shopping cart, apply promo codes, select delivery options, and proceed securely to checkout.",
};

export default function CartPage() {
  return (
    <Container className="py-6 md:py-8">
      <CartPageClient />
    </Container>
  );
}
