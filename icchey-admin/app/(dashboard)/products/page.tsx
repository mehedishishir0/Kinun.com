import type { Metadata } from "next";
import { AdminProductsClient } from "@/components/products/AdminProductsClient";

export const metadata: Metadata = {
  title: "Products — Icchey Admin",
};

export default function AdminProductsPage() {
  return <AdminProductsClient />;
}
