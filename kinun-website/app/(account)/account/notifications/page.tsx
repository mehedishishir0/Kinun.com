import type { Metadata } from "next";
import { NotificationsClient } from "@/components/account/NotificationsClient";

export const metadata: Metadata = {
  title: "Notifications — Veloce Market",
};

export default function AccountNotificationsPage() {
  return <NotificationsClient />;
}
