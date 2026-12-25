import type { Metadata } from "next";
import { AdminSellersClient } from "@/components/sellers/AdminSellersClient";

export const metadata: Metadata = {
  title: "Sellers — Kinun Admin",
};

export default function AdminSellersPage() {
  return <AdminSellersClient />;
}
