import type { Metadata } from "next";
import Link from "next/link";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Help Center — ${SITE_CONFIG.name}`,
  description:
    "Quick answers about ordering, bKash and Cash on Delivery payments, delivery times, and returns on Icchey.",
  alternates: { canonical: "/help" },
};

const FAQS = [
  {
    q: "How do I place an order?",
    a: "Add items to your cart, sign in to your account, choose a delivery address, select Cash on Delivery or bKash Checkout, and confirm your order.",
  },
  {
    q: "What payment methods are accepted?",
    a: "We support bKash Checkout and Cash on Delivery (COD). When advance delivery-charge confirmation is enabled for COD, the delivery fee is paid via bKash and the remaining product balance is paid on delivery.",
  },
  {
    q: "How long does delivery take?",
    a: "Inside Dhaka: 1–2 business days (৳70). Outside Dhaka: 3–5 business days (৳150). Delivery fees are shown clearly at checkout before you confirm.",
  },
  {
    q: "How can I check my order status?",
    a: "Go to My Account → Orders to see live status updates (Pending, Processing, Handed to Delivery, Completed).",
  },
  {
    q: "Can I cancel or return an order?",
    a: "Pending orders can be requested for cancellation through Customer Support. Delivered eligible items can be returned within 14 days — see our Return & Refund Policy for details.",
  },
  {
    q: "I did not receive my email verification OTP.",
    a: "Please check your Spam/Junk folder first. If it still does not appear, request a resend from the verification screen or email support@icchey.live.",
  },
];

export default function HelpPage() {
  return (
    <InfoPageShell
      title="Help Center"
      subtitle="Quick answers to the most common shopping questions."
      activeHref="/help"
    >
      <div className="divide-y divide-border border border-border">
        {FAQS.map((item) => (
          <details key={item.q} className="group bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-[14px] font-semibold text-primary hover:bg-surface-subtle">
              <span>{item.q}</span>
              <span className="shrink-0 text-[16px] font-normal text-on-surface-muted transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="border-t border-border bg-background px-4 py-3 text-[13px] leading-6 text-on-surface-muted">
              {item.a}
            </p>
          </details>
        ))}
      </div>

      <InfoSection heading="Still need help?">
        <p>
          Chat directly with our team inside{" "}
          <Link href="/account/help" className="font-medium text-primary underline">
            Customer Support
          </Link>{" "}
          or email{" "}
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
