import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, MessageSquare } from "lucide-react";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Contact Us — ${SITE_CONFIG.name}`,
  description:
    "Reach the Icchey support team for orders, payments, returns, and business inquiries.",
  alternates: { canonical: "/contact" },
};

const CONTACT_CARDS = [
  {
    icon: Mail,
    label: "Support Email",
    value: SITE_CONFIG.email,
    href: `mailto:${SITE_CONFIG.email}`,
  },
  {
    icon: Clock,
    label: "Support Hours",
    value: "Saturday – Thursday, 9:00 AM – 8:00 PM (BST)",
  },
  {
    icon: MapPin,
    label: "Service Area",
    value: "Dhaka & Nationwide across Bangladesh",
  },
];

export default function ContactPage() {
  return (
    <InfoPageShell
      title="Contact Us"
      subtitle="Need help with an order, payment, or return? Reach our team directly."
      activeHref="/contact"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {CONTACT_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex flex-col gap-1.5 border border-border bg-background p-4"
            >
              <span className="flex h-8 w-8 items-center justify-center bg-primary-container text-primary">
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                {card.label}
              </span>
              {card.href ? (
                <a
                  href={card.href}
                  className="text-[13px] font-semibold text-primary hover:underline"
                >
                  {card.value}
                </a>
              ) : (
                <p className="text-[13px] font-medium text-primary">
                  {card.value}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <InfoSection heading="Live Customer Support">
        <p>
          Signed-in customers can start a direct support chat anytime from the
          account portal for faster help with active orders and refunds.
        </p>
        <div className="pt-2">
          <Link
            href="/account/help"
            className="inline-flex h-10 items-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>Open Live Support</span>
          </Link>
        </div>
      </InfoSection>

      <InfoSection heading="Order & Payment Inquiries">
        <p>
          When emailing{" "}
          <a
            href={`mailto:${SITE_CONFIG.email}`}
            className="font-medium text-primary underline"
          >
            {SITE_CONFIG.email}
          </a>
          , please include your{" "}
          <strong className="font-medium text-primary">Order Number</strong>{" "}
          (e.g. <span className="tabular-nums">ICC-...</span>) and bKash TrxID
          if applicable so we can respond quickly.
        </p>
      </InfoSection>
    </InfoPageShell>
  );
}
