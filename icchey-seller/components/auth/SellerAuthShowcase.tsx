import Image from "next/image";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function SellerAuthShowcase() {
  return (
    <aside
      aria-label="Icchey Seller handover showcase"
      className="relative hidden overflow-hidden bg-surface-subtle lg:sticky lg:top-0 lg:block lg:h-screen"
    >
      <Image
        src="/images/auth/seller-handover.jpg"
        alt="Happy Icchey seller handing a branded ICCHEY parcel to an Icchey delivery rider"
        fill
        priority
        quality={92}
        sizes="50vw"
        className="object-cover object-top"
      />

      {/* Subtle bottom scrim for caption contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-primary/80 via-primary/35 to-transparent"
      />

      {/* Brand Mark Overlay */}
      <div className="absolute left-6 top-6 z-10 rounded-lg border border-border bg-surface/95 px-3.5 py-2 shadow-card backdrop-blur-sm">
        <BrandLogo showBadge href="" />
      </div>

      {/* Bottom Caption */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-8 text-on-primary">
        <div className="mb-3 h-[2px] w-10 bg-accent" aria-hidden="true" />
        <p className="max-w-md text-[22px] font-semibold leading-7 tracking-[-0.02em]">
          Pack it with pride. We deliver it nationwide.
        </p>
        <p className="mt-1.5 max-w-md text-[14px] leading-5 text-on-primary/85">
          Fast pickups, transparent payouts, and trusted delivery across Bangladesh.
        </p>
      </div>
    </aside>
  );
}
