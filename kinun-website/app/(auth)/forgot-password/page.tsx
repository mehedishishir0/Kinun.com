import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password — Veloce Market",
  description: "Reset your Veloce Market account password with OTP verification.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
