import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminMessagesClient } from "@/components/messages/AdminMessagesClient";

export const metadata: Metadata = {
  title: "Messages — Icchey Admin",
};

export default function AdminMessagesPage() {
  return (
    <Suspense fallback={null}>
      <AdminMessagesClient />
    </Suspense>
  );
}
