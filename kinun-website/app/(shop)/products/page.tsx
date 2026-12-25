import { Suspense } from "react";
import type { Metadata } from "next";
import { AllProductsClient } from "@/components/products/AllProductsClient";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "All Products — Veloce Market",
  description:
    "Browse all products with category, price, rating, discount, and seller filters.",
};

export default function AllProductsPage() {
  return (
    <Container className="py-6 md:py-8">
      <Suspense fallback={null}>
        <AllProductsClient />
      </Suspense>
    </Container>
  );
}
