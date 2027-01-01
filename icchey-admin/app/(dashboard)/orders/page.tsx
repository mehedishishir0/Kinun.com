import type { Metadata } from "next";
import { AdminOrdersClient } from "@/components/orders/AdminOrdersClient";

export const metadata: Metadata = {
  title: "All Orders — Icchey Admin",
};

export default function AdminOrdersPage() {
  return <AdminOrdersClient />;
}
