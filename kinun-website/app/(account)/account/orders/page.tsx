import type { Metadata } from "next";
import { OrdersClient } from "@/components/account/OrdersClient";

export const metadata: Metadata = {
  title: "My Orders — Veloce Market",
};

export default function AccountOrdersPage() {
  return <OrdersClient />;
}
