import type { Metadata } from "next";
import { SellerForgotPasswordForm } from "@/components/auth/SellerForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password — Icchey Seller",
};

export default function SellerForgotPasswordPage() {
  return <SellerForgotPasswordForm />;
}
