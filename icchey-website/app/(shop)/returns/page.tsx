import type { Metadata } from "next";
import Link from "next/link";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Return & Refund Policy — ${SITE_CONFIG.name}`,
  description:
    "Clear 14-day return eligibility, refund timelines, and instructions for orders placed on Icchey.",
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  return (
    <InfoPageShell
      title="Return & Refund Policy"
      subtitle="Clear, fair return and refund terms for every order."
      activeHref="/returns"
      updatedAt="January 2027"
    >
      <InfoSection heading="1. Return Window">
        <p>
          Eligible items may be requested for return within{" "}
          <strong className="font-semibold text-primary">14 days</strong> of
          delivery. Products must be unused, unwashed, and in original packaging
          with all tags, manuals, and accessories intact.
        </p>
      </InfoSection>

      <InfoSection heading="2. Eligible Reasons">
        <ul className="list-disc space-y-1 pl-5">
          <li>Damaged or defective item upon delivery.</li>
          <li>Wrong product, size, or color received.</li>
          <li>Missing items or accessories from the package.</li>
        </ul>
      </InfoSection>

      <InfoSection heading="3. Non-Returnable Items">
        <ul className="list-disc space-y-1 pl-5">
          <li>Personal care, cosmetics, or opened hygiene products.</li>
          <li>Perishable grocery items.</li>
          <li>Products damaged through misuse after delivery.</li>
        </ul>
      </InfoSection>

      <InfoSection heading="4. How to Request a Return">
        <p>
          Contact us via{" "}
          <Link href="/account/help" className="font-medium text-primary underline">
            Live Support
          </Link>{" "}
          or email{" "}
          <a
            href={`mailto:${SITE_CONFIG.email}`}
            className="font-medium text-primary underline"
          >
            {SITE_CONFIG.email}
          </a>{" "}
          with your order number, issue description, and clear photos of the
          item/package. Our team reviews requests within 24–48 hours.
        </p>
      </InfoSection>

      <InfoSection heading="5. Refund Process & Timeline">
        <p>
          Once the returned item is inspected and approved, refunds are issued
          within <strong className="font-semibold text-primary">5–7 business days</strong>{" "}
          back to the original payment method (bKash / MFS) or agreed bank
          account for Cash on Delivery orders. Delivery fees are refundable only
          for wrong, missing, or damaged orders.
        </p>
      </InfoSection>
    </InfoPageShell>
  );
}
