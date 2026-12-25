import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { WishlistPageClient } from "@/components/wishlist/WishlistPageClient";

export const metadata: Metadata = {
  title: "Wishlist — Veloce Market",
  description: "View your saved items and move them to your cart anytime.",
};

export default function WishlistPage() {
  return (
    <Container className="py-6 md:py-8">
      <WishlistPageClient />
    </Container>
  );
}
