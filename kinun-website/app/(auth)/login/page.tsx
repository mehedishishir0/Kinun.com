import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign In — Veloce Market",
  description: "Sign in to your Veloce Market account.",
};

export default function LoginPage() {
  return <LoginForm />;
}
