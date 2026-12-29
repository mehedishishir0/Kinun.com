import type { Metadata } from "next";
import { SellerPendingClient } from "@/components/auth/SellerPendingClient";

export const metadata: Metadata = {
  title: "Account Pending Approval — Icchey Seller",
};

export default function SellerPendingPage() {
  return <SellerPendingClient />;
}
