import type { Metadata } from "next";
import { AdminFlashDealsClient } from "@/components/flash-deals/AdminFlashDealsClient";

export const metadata: Metadata = {
  title: "Flash Deals — Icchey Admin",
};

export default function AdminFlashDealsPage() {
  return <AdminFlashDealsClient />;
}
