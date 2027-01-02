import type { Metadata } from "next";
import Link from "next/link";
import { Headphones, Lock, RotateCcw, ShieldCheck } from "lucide-react";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Buyer Protection — ${SITE_CONFIG.name}`,
  description:
    "How Icchey protects shoppers with verified sellers, secure bKash payments, and fair 14-day returns.",
  alternates: { canonical: "/buyer-protection" },
};

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Verified Stores Only",
    text: "Every seller and Icchey Official store is approved by our admin team before selling.",
  },
  {
    icon: Lock,
    title: "Protected Payments",
    text: "bKash Checkout handles payment credentials directly — we never store your PIN or OTP.",
  },
  {
    icon: RotateCcw,
    title: "14-Day Fair Returns",
    text: "Receive a damaged, defective, or wrong item? Request a return or refund within 14 days.",
  },
  {
    icon: Headphones,
    title: "Direct Support Escalation",
    text: "Reach Icchey support directly from your account if an order issue is not resolved.",
  },
];

export default function BuyerProtectionPage() {
  return (
    <InfoPageShell
      title="Buyer Protection"
      subtitle="Shop with confidence — every order on Icchey is backed by clear protections."
      activeHref="/buyer-protection"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="flex items-start gap-3 border border-border bg-background p-4"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-accent-container text-primary">
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="text-[14px] font-semibold text-primary">
                  {pillar.title}
                </h3>
                <p className="text-[13px] leading-5 text-on-surface-muted">
                  {pillar.text}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <InfoSection heading="How to Report an Issue">
        <p>
          Open{" "}
          <Link href="/account/orders" className="font-medium text-primary underline">
            My Orders
          </Link>{" "}
          or contact{" "}
          <Link href="/account/help" className="font-medium text-primary underline">
            Customer Support
          </Link>{" "}
          with your order number and photos of any issue. Read full eligibility
          rules in our{" "}
          <Link href="/returns" className="font-medium text-primary underline">
            Return &amp; Refund Policy
          </Link>
          .
        </p>
      </InfoSection>
    </InfoPageShell>
  );
}
