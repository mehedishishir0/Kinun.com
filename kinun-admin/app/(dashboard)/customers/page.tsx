import type { Metadata } from "next";
import { AdminCustomersClient } from "@/components/customers/AdminCustomersClient";

export const metadata: Metadata = {
  title: "Customers — Kinun Admin",
};

export default function AdminCustomersPage() {
  return <AdminCustomersClient />;
}
