import type { Metadata } from "next";
import { AdminNotificationsClient } from "@/components/notifications/AdminNotificationsClient";

export const metadata: Metadata = {
  title: "Notifications — Icchey Admin",
};

export default function AdminNotificationsPage() {
  return <AdminNotificationsClient />;
}
