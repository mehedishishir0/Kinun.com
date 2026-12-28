import Link from "next/link";
import { Store } from "lucide-react";

export function BrandLogo() {
  return (
    <Link
      href="/"
      className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label="Kinun Seller home"
    >
      <span className="flex h-8 w-8 items-center justify-center bg-primary text-on-primary">
        <Store className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="inline-flex items-baseline gap-1.5">
        <span className="text-[17px] font-semibold leading-6 tracking-[-0.02em] text-primary">
          Kinun
        </span>
        <span className="bg-accent-container px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-on-accent-container">
          Seller
        </span>
      </span>
    </Link>
  );
}
