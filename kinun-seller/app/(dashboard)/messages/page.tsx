import type { Metadata } from "next";
import { MessagesClient } from "@/components/messages/MessagesClient";

export const metadata: Metadata = {
  title: "Messages — Kinun Seller",
};

export default function MessagesPage() {
  return <MessagesClient />;
}
