import type { Metadata } from "next";
import { ProductsListClient } from "@/components/products/ProductsListClient";

export const metadata: Metadata = {
  title: "Products — Icchey Seller",
};

export default function ProductsPage() {
  return <ProductsListClient />;
}
