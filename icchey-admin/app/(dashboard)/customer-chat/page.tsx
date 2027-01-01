import type { Metadata } from "next";
import { CustomerChatClient } from "@/components/messages/CustomerChatClient";

export const metadata: Metadata = {
  title: "Customer Chat — Icchey Admin",
};

export default function CustomerChatPage() {
  return <CustomerChatClient />;
}
