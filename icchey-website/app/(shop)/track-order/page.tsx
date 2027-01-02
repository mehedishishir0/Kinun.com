import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Package, Truck } from "lucide-react";
import {
  InfoPageShell,
  InfoSection,
} from "@/components/info/InfoPageShell";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `Track Your Order — ${SITE_CONFIG.name}`,
  description:
    "Check live status updates for your Icchey orders from confirmation to delivery.",
  alternates: { canonical: "/track-order" },
};

const STAGES = [
  {
    icon: Clock,
    label: "Pending",
    desc: "Order received and waiting for confirmation.",
  },
  {
    icon: Package,
    label: "Processing",
    desc: "Items are packed and prepared for dispatch.",
  },
  {
    icon: Truck,
    label: "Handed to Delivery",
    desc: "Parcel is on its way to your delivery address.",
  },
  {
    icon: CheckCircle2,
    label: "Completed",
    desc: "Order successfully delivered.",
  },
];

export default function TrackOrderPage() {
  return (
    <InfoPageShell
      title="Track Your Order"
      subtitle="View real-time order status updates directly from your Icchey account."
      activeHref="/track-order"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.label}
              className="flex flex-col gap-2 border border-border bg-background p-4"
            >
              <span className="flex h-8 w-8 items-center justify-center bg-primary-container text-primary">
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="text-[13px] font-semibold text-primary">
                {stage.label}
              </h3>
              <p className="text-[12px] leading-5 text-on-surface-muted">
                {stage.desc}
              </p>
            </div>
          );
        })}
      </div>

      <InfoSection heading="Check Your Active Orders">
        <p>
          Sign in to open your order history, view payment breakdown, and get
          notified automatically whenever your order status changes.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/account/orders"
            className="inline-flex h-10 items-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <span>View My Orders</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-10 items-center border border-border-strong bg-surface px-5 text-[13px] font-semibold text-primary transition-colors hover:border-primary"
          >
            Need Help?
          </Link>
        </div>
      </InfoSection>
    </InfoPageShell>
  );
}
