import type { Metadata } from "next";
import { SellerPromoCodesClient } from "@/components/promo-codes/SellerPromoCodesClient";

export const metadata: Metadata = {
  title: "Promo Codes — Kinun Seller",
};

export default function SellerPromoCodesPage() {
  return <SellerPromoCodesClient />;
}
