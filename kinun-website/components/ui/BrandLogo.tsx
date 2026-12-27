import Image from "next/image";
import Link from "next/link";
import { SITE_CONFIG } from "@/data/site";

interface BrandLogoProps {
  size?: "header" | "footer";
}

export function BrandLogo({ size = "header" }: BrandLogoProps) {
  const heightClass = size === "header" ? "h-11 sm:h-12" : "h-10";

  return (
    <Link
      href="/"
      className="inline-flex shrink-0 items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label={`${SITE_CONFIG.name} home`}
    >
      <Image
        src="/logo.png"
        alt={SITE_CONFIG.name}
        width={600}
        height={231}
        priority={size === "header"}
        className={`${heightClass} w-auto object-contain`}
      />
    </Link>
  );
}
