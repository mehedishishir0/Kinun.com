import type { Metadata } from "next";
import Link from "next/link";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Terms & Conditions — ${SITE_CONFIG.name}`,
  description:
    "Terms governing accounts, orders, pricing, bKash and Cash on Delivery payments, and delivery on Icchey.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <InfoPageShell
      title="Terms & Conditions"
      subtitle={`Please read these terms carefully before using ${SITE_CONFIG.domain}.`}
      activeHref="/terms"
      updatedAt="January 2027"
    >
      <InfoSection heading="1. Account Responsibility">
        <p>
          You must provide accurate contact and delivery information when
          registering and keep your password confidential. You are responsible
          for activity under your account.
        </p>
      </InfoSection>

      <InfoSection heading="2. Pricing & Product Availability">
        <p>
          All prices are listed in Bangladeshi Taka (BDT / ৳). We make every
          effort to keep prices and stock accurate; if an error occurs, we will
          notify you and offer cancellation or a full refund before dispatch.
        </p>
      </InfoSection>

      <InfoSection heading="3. Orders & Payments">
        <p>
          Orders may be paid via bKash Checkout or Cash on Delivery (COD). Where
          advance delivery-charge confirmation is enabled for COD orders, the
          delivery fee is payable via bKash before dispatch and the remaining
          product balance is paid upon delivery.
        </p>
      </InfoSection>

      <InfoSection heading="4. Delivery">
        <p>
          Estimated delivery is 1–2 business days inside Dhaka and 3–5 business
          days outside Dhaka. Delays caused by weather, strikes, or courier
          disruptions will be communicated where possible.
        </p>
      </InfoSection>

      <InfoSection heading="5. Returns & Refunds">
        <p>
          Returns and refunds are governed by our{" "}
          <Link href="/returns" className="font-medium text-primary underline">
            Return &amp; Refund Policy
          </Link>
          .
        </p>
      </InfoSection>

      <InfoSection heading="6. Prohibited Conduct & Governing Law">
        <p>
          Fake orders, abusive behavior, unauthorized scraping, or fraudulent
          payment activity may result in account suspension. These terms are
          governed by the laws of Bangladesh.
        </p>
      </InfoSection>
    </InfoPageShell>
  );
}
