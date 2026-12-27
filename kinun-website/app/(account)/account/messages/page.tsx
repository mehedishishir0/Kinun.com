import type { Metadata } from "next";
import { MessagesClient } from "@/components/account/MessagesClient";

export const metadata: Metadata = {
  title: "Messages",
};

export default function AccountMessagesPage() {
  return <MessagesClient />;
}
