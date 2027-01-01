import type { Metadata } from "next";
import { NotificationsClient } from "@/components/notifications/NotificationsClient";

export const metadata: Metadata = {
  title: "Notifications — Icchey Seller",
};

export default function NotificationsPage() {
  return <NotificationsClient />;
}
