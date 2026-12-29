import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  showBadge?: boolean;
  href?: string;
}

export function BrandLogo({ showBadge = true, href = "/" }: BrandLogoProps) {
  const content = (
    <span >
      <Image
        src="/logo.png"
        alt="Icchey"
        width={600}
        height={231}
        priority
        className="h-9 w-auto object-contain"
      />
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label="Icchey Seller home"
    >
      {content}
    </Link>
  );
}
