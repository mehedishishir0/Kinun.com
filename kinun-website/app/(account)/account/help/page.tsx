import type { Metadata } from "next";
import { HelpClient } from "@/components/account/HelpClient";

export const metadata: Metadata = {
  title: "Help & Support — Veloce Market",
};

export default function AccountHelpPage() {
  return <HelpClient />;
}
