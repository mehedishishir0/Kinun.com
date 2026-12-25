import Link from "next/link";
import { ShoppingBag } from "lucide-react";

interface BrandLogoProps {
  size?: "header" | "footer";
}

export function BrandLogo({ size = "header" }: BrandLogoProps) {
  const textClass =
    size === "header"
      ? "text-[18px] font-semibold leading-6 tracking-[-0.02em] text-primary"
      : "text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-primary";

  return (
    <Link
      href="/"
      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label="Veloce Market home"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary">
        <ShoppingBag className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </span>
      <span className={textClass}>Veloce Market</span>
    </Link>
  );
}
