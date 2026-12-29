import type { Metadata } from "next";
import { SellerLoginForm } from "@/components/auth/SellerLoginForm";

export const metadata: Metadata = {
  title: "Seller Sign In — Icchey Seller",
};

export default function SellerLoginPage() {
  return <SellerLoginForm />;
}
