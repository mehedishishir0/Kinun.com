import type { Metadata } from "next";
import { AdminSellersClient } from "@/components/sellers/AdminSellersClient";

export const metadata: Metadata = {
  title: "Sellers — Icchey Admin",
};

export default function AdminSellersPage() {
  return <AdminSellersClient />;
}
