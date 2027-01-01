import type { Metadata } from "next";
import { HelpClient } from "@/components/help/HelpClient";

export const metadata: Metadata = {
  title: "Help & Support — Icchey Seller",
};

export default function HelpPage() {
  return <HelpClient />;
}
