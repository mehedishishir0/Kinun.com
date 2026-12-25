import type { Metadata } from "next";
import { AddressesClient } from "@/components/account/AddressesClient";

export const metadata: Metadata = {
  title: "Addresses — Veloce Market",
};

export default function AccountAddressesPage() {
  return <AddressesClient />;
}
