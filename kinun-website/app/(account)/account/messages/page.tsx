import type { Metadata } from "next";
import { MessagesClient } from "@/components/account/MessagesClient";

export const metadata: Metadata = {
  title: "Messages — Veloce Market",
};

export default function AccountMessagesPage() {
  return <MessagesClient />;
}
