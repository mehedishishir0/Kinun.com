import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Create Account — Veloce Market",
  description: "Create a new Veloce Market account.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
