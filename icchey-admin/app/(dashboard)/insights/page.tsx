import type { Metadata } from "next";
import { AdminInsightsClient } from "@/components/insights/AdminInsightsClient";

export const metadata: Metadata = {
  title: "Product Insights — Icchey Admin",
};

export default function InsightsPage() {
  return <AdminInsightsClient />;
}
