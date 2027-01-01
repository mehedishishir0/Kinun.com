import type { Metadata } from "next";
import { AdminPromoCodesClient } from "@/components/promo-codes/AdminPromoCodesClient";

export const metadata: Metadata = {
  title: "Promo Codes — Icchey Admin",
};

export default function AdminPromoCodesPage() {
  return <AdminPromoCodesClient />;
}
