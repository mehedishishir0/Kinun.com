import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/auth/AdminLoginForm";

export const metadata: Metadata = {
  title: "Sign In — Icchey Admin",
};

export default function AdminLoginPage() {
  return <AdminLoginForm />;
}
