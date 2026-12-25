import type { Metadata } from "next";
import { DashboardClient } from "@/components/account/DashboardClient";

export const metadata: Metadata = {
  title: "Dashboard — Veloce Market",
  description: "Customer account overview, orders, and spending summary.",
};

export default function AccountDashboardPage() {
  return <DashboardClient />;
}
