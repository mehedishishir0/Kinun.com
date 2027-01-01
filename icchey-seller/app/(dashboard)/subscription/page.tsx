import type { Metadata } from "next";
import { SubscriptionClient } from "@/components/subscription/SubscriptionClient";

export const metadata: Metadata = {
  title: "Subscription — Icchey Seller",
};

export default function SubscriptionPage() {
  return <SubscriptionClient />;
}
