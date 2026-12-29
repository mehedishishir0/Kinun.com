import type { Metadata } from "next";
import { SellerRegisterForm } from "@/components/auth/SellerRegisterForm";

export const metadata: Metadata = {
  title: "Become a Seller — Icchey Seller",
};

export default function SellerRegisterPage() {
  return <SellerRegisterForm />;
}
