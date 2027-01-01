import type { Metadata } from "next";
import { AdminCustomersClient } from "@/components/customers/AdminCustomersClient";

export const metadata: Metadata = {
  title: "Customers — Icchey Admin",
};

export default function AdminCustomersPage() {
  return <AdminCustomersClient />;
}
