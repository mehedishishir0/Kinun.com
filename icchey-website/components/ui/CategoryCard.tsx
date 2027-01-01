import Image from "next/image";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import type { CategoryItem } from "@/types/marketplace";

function optimizeCategoryImage(url: string): string {
  if (!url) return "";
  const marker = "/image/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1 || !url.includes("res.cloudinary.com")) {
    return url;
  }
  const after = url.slice(idx + marker.length);
  if (after.startsWith("f_auto") || after.startsWith("c_fill")) {
    return url;
  }
  // Smart subject-centered 4:3 fill so photos sit edge-to-edge with zero sidebars
  return `${url.slice(0, idx + marker.length)}f_auto,q_auto:good,w_320,h_240,c_fill,g_auto/${after}`;
}

interface CategoryCardProps {
  category: CategoryItem;
  isExiting?: boolean;
  isEntering?: boolean;
}

export function CategoryCard({
  category,
  isExiting = false,
  isEntering = false,
}: CategoryCardProps) {
  const imageSrc = optimizeCategoryImage(category.image);

  return (
    <Link
      href={category.href}
      className={`group flex flex-col overflow-hidden border border-border bg-surface shadow-card transition-all duration-200 ease-out hover:border-primary hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        isExiting
          ? "translate-y-2 scale-95 opacity-0"
          : isEntering
            ? "animate-category-in"
            : ""
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={category.name}
            fill
            sizes="(max-width: 639px) 33vw, (max-width: 767px) 25vw, (max-width: 1023px) 17vw, 13vw"
            className="object-cover transition-transform duration-300 ease-enter group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-on-surface-muted transition-colors group-hover:text-primary">
            <LayoutGrid
              className="h-5 w-5"
              strokeWidth={1.4}
              aria-hidden="true"
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-center border-t border-border bg-surface px-1.5 py-1.5">
        <span className="max-w-full truncate text-center text-[11px] font-semibold leading-4 text-primary sm:text-[12px]">
          {category.name}
        </span>
      </div>
    </Link>
  );
}
