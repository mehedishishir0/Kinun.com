import type { Metadata } from "next";
import { SettingsClient } from "@/components/account/SettingsClient";

export const metadata: Metadata = {
  title: "Profile & Settings — Veloce Market",
};

export default function AccountSettingsPage() {
  return <SettingsClient />;
}
