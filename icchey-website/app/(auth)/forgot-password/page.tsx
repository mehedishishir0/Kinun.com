import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Reset your Icchey account password with OTP verification.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
