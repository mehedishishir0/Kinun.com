import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface ProductBreadcrumbProps {
  category: string;
  categoryHref: string;
  productTitle: string;
}

export function ProductBreadcrumb({
  category,
  categoryHref,
  productTitle,
}: ProductBreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-[13px] leading-[18px] text-on-surface-muted"
    >
      <Link
        href="/"
        className="transition-colors duration-150 ease-out hover:text-primary"
      >
        Home
      </Link>
      <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <Link
        href={categoryHref}
        className="transition-colors duration-150 ease-out hover:text-primary"
      >
        {category}
      </Link>
      <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="font-medium text-on-surface">{productTitle}</span>
    </nav>
  );
}
