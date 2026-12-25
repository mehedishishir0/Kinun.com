import type { Metadata } from "next";
import { AddProductForm } from "@/components/products/AddProductForm";

export const metadata: Metadata = {
  title: "Add Product — Kinun Seller",
};

export default function NewProductPage() {
  return <AddProductForm />;
}
