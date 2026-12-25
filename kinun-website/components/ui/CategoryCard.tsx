import Image from "next/image";
import Link from "next/link";
import type { CategoryColorKey, CategoryItem } from "@/types/marketplace";

const CATEGORY_BG_CLASSES: Record<CategoryColorKey, string> = {
  teal: "bg-cat-teal",
  blue: "bg-cat-blue",
  coral: "bg-cat-coral",
  olive: "bg-cat-olive",
  rose: "bg-cat-rose",
  sage: "bg-cat-sage",
  lavender: "bg-cat-lavender",
  apricot: "bg-cat-apricot",
  butter: "bg-cat-butter",
  sky: "bg-cat-sky",
  mint: "bg-cat-mint",
  sand: "bg-cat-sand",
};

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
  return (
    <Link
      href={category.href}
      className={`group flex flex-col items-center justify-between gap-1.5 rounded-lg px-2.5 pb-2.5 pt-2 transition-all duration-200 ease-out hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${CATEGORY_BG_CLASSES[category.color]} ${
        isExiting
          ? "translate-y-2 scale-95 opacity-0"
          : isEntering
            ? "animate-category-in"
            : ""
      }`}
    >
      <div className="relative h-[68px] w-full overflow-hidden sm:h-[76px]">
        <Image
          src={category.image}
          alt={category.name}
          fill
          loading="eager"
          sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 17vw"
          className="object-contain transition-transform duration-200 ease-enter group-hover:scale-105"
        />
      </div>

      <span className="max-w-full truncate text-center text-[12px] font-medium leading-4 text-primary sm:text-[13px]">
        {category.name}
      </span>
    </Link>
  );
}
