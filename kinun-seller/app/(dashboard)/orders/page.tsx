import type { Metadata } from "next";
import { OrdersClient } from "@/components/orders/OrdersClient";

export const metadata: Metadata = {
  title: "Orders — Kinun Seller",
};

export default function OrdersPage() {
  return <OrdersClient />;
}
