import type { Metadata } from "next";
import { AdminCategoriesClient } from "@/components/categories/AdminCategoriesClient";

export const metadata: Metadata = {
  title: "Categories — Icchey Admin",
};

export default function AdminCategoriesPage() {
  return <AdminCategoriesClient />;
}
