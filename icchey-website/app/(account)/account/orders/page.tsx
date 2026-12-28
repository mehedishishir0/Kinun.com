import type { Metadata } from "next";
import { OrdersClient } from "@/components/account/OrdersClient";

export const metadata: Metadata = {
  title: "My Orders",
};

export default function AccountOrdersPage() {
  return <OrdersClient />;
}
