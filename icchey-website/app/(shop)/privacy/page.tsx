import type { Metadata } from "next";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Privacy Policy — ${SITE_CONFIG.name}`,
  description:
    "How Icchey collects, uses, and protects your personal information when you shop on icchey.live.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <InfoPageShell
      title="Privacy Policy"
      subtitle={`How ${SITE_CONFIG.name} (${SITE_CONFIG.domain}) collects, uses, and protects your data.`}
      activeHref="/privacy"
      updatedAt="January 2027"
    >
      <InfoSection heading="1. Information We Collect">
        <ul className="list-disc space-y-1 pl-5">
          <li>Account details: name, email address, and phone number.</li>
          <li>Order details: delivery address, items purchased, and transaction references (e.g. bKash TrxID).</li>
          <li>Essential technical data: secure authentication cookies and basic product view counts to improve recommendations.</li>
        </ul>
      </InfoSection>

      <InfoSection heading="2. How We Use Your Information">
        <ul className="list-disc space-y-1 pl-5">
          <li>Process, confirm, and deliver your orders.</li>
          <li>Send verification OTPs, order status updates, and customer support replies.</li>
          <li>Prevent fraud and maintain marketplace security.</li>
          <li>Share occasional relevant product reminders or offers you can request to stop at any time.</li>
        </ul>
      </InfoSection>

      <InfoSection heading="3. Payment Security">
        <p>
          Online payments are processed securely through{" "}
          <strong className="font-semibold text-primary">bKash Checkout</strong>.{" "}
          {SITE_CONFIG.name} never stores your bKash PIN, card number, or OTP.
          Passwords are stored strictly as cryptographic hashes.
        </p>
      </InfoSection>

      <InfoSection heading="4. Sharing of Information">
        <p>
          We do not sell your personal data. We share only the minimum details
          needed with the fulfilling seller and delivery partner to complete
          your order, or when required by law in Bangladesh.
        </p>
      </InfoSection>

      <InfoSection heading="5. Cookies, Analytics & Your Rights">
        <p>
          We use HttpOnly cookies to keep your session secure, and analytics
          tools (such as Meta Pixel and Google Analytics) to understand shopping
          trends and improve our offers. You may update your account details or
          request deletion of your account data by emailing{" "}
          <a
            href={`mailto:${SITE_CONFIG.email}`}
            className="font-medium text-primary underline"
          >
            {SITE_CONFIG.email}
          </a>
          .
        </p>
      </InfoSection>
    </InfoPageShell>
  );
}
