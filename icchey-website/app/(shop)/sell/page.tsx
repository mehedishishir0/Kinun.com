import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Sell on ${SITE_CONFIG.name}`,
  description:
    "Open your verified store on Icchey and reach shoppers across Bangladesh.",
  alternates: { canonical: "/sell" },
};

const SELLER_PORTAL_URL =
  process.env.NEXT_PUBLIC_SELLER_URL?.replace(/\/$/, "") ??
  "https://seller.icchey.live";

const STEPS = [
  {
    step: "01",
    title: "Create Your Seller Account",
    text: "Register with your business email and verify your account via OTP.",
  },
  {
    step: "02",
    title: "Complete Store Verification",
    text: "Add your store name, logo, and pickup address for admin approval.",
  },
  {
    step: "03",
    title: "List Products & Sell",
    text: "Upload products, manage orders, and receive notifications in real time.",
  },
];

const BENEFITS = [
  "Dedicated Seller Dashboard for inventory, orders, and chat",
  "Built-in promo codes, flash deal submissions, and optional Hero Ads",
  "Verified store badge once approved by Icchey",
];

export default function SellPage() {
  return (
    <InfoPageShell
      title="Seller Registration"
      subtitle="Partner with Icchey and grow your brand online across Bangladesh."
      activeHref="/sell"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STEPS.map((item) => (
          <div
            key={item.step}
            className="flex flex-col gap-1.5 border border-border bg-background p-4"
          >
            <span className="text-[11px] font-semibold tracking-[0.08em] text-accent tabular-nums">
              STEP {item.step}
            </span>
            <h3 className="text-[14px] font-semibold text-primary">
              {item.title}
            </h3>
            <p className="text-[13px] leading-5 text-on-surface-muted">
              {item.text}
            </p>
          </div>
        ))}
      </div>

      <InfoSection heading="What You Get">
        <ul className="flex flex-col gap-2">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </InfoSection>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <a
          href={`${SELLER_PORTAL_URL}/register`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          <span>Register as a Seller</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <Link
          href="/contact"
          className="inline-flex h-10 items-center border border-border-strong bg-surface px-5 text-[13px] font-semibold text-primary transition-colors hover:border-primary"
        >
          Ask a Question
        </Link>
      </div>
    </InfoPageShell>
  );
}
