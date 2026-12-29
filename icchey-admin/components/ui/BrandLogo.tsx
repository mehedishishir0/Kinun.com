import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  centered?: boolean;
  href?: string;
}

export function BrandLogo({
  centered = false,
  href = "/",
}: BrandLogoProps) {
  const content = (
    <span
      className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap ${
        centered ? "justify-center" : ""
      }`}
    >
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
      aria-label="Icchey Admin home"
    >
      {content}
    </Link>
  );
}
