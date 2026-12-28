import type { Metadata } from "next";
import { StoreProfileClient } from "@/components/profile/StoreProfileClient";

export const metadata: Metadata = {
  title: "Store Profile — Kinun Seller",
};

export default function ProfilePage() {
  return <StoreProfileClient />;
}
