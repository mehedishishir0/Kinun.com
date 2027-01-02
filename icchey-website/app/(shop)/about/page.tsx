import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Store, Truck } from "lucide-react";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `About Us — ${SITE_CONFIG.name}`,
  description:
    "Learn about Icchey, a trusted online marketplace in Bangladesh bringing together official stores and verified sellers.",
  alternates: { canonical: "/about" },
};

const HIGHLIGHTS = [
  {
    icon: Store,
    title: "Official & Verified Stores",
    text: "Shop Icchey Official collections alongside approved independent sellers across Bangladesh.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Checkout",
    text: "Pay with Cash on Delivery or bKash Checkout with transparent pricing in BDT.",
  },
  {
    icon: Truck,
    title: "Nationwide Delivery",
    text: "1–2 business days inside Dhaka and 3–5 business days outside Dhaka.",
  },
];

export default function AboutPage() {
  return (
    <InfoPageShell
      title="About Us"
      subtitle="Reliable online shopping across Bangladesh — built for clarity, quality, and trust."
      activeHref="/about"
    >
      <InfoSection heading="Who We Are">
        <p>
          <strong className="font-semibold text-primary">
            {SITE_CONFIG.name}
          </strong>{" "}
          ({SITE_CONFIG.domain}) is a Bangladesh-based online marketplace
          offering everyday essentials, fashion, electronics, beauty, and home
          products from Icchey Official stores and verified sellers.
        </p>
      </InfoSection>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex flex-col gap-2 border border-border bg-background p-4"
            >
              <span className="flex h-9 w-9 items-center justify-center bg-accent-container text-primary">
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="text-[14px] font-semibold text-primary">
                {item.title}
              </h3>
              <p className="text-[13px] leading-5 text-on-surface-muted">
                {item.text}
              </p>
            </div>
          );
        })}
      </div>

      <InfoSection heading="Our Promise">
        <p>
          Every listed product is reviewed for accurate pricing and stock. Orders
          are confirmed directly from your account dashboard, and our support
          team is ready to help with delivery, returns, and payment questions.
        </p>
      </InfoSection>

      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <Link
          href="/products"
          className="inline-flex h-10 items-center bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          Browse Products
        </Link>
        <Link
          href="/contact"
          className="inline-flex h-10 items-center border border-border-strong bg-surface px-5 text-[13px] font-semibold text-primary transition-colors hover:border-primary"
        >
          Contact Support
        </Link>
      </div>
    </InfoPageShell>
  );
}
