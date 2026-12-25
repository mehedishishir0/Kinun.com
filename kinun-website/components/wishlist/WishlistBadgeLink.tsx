"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";

export function WishlistBadgeLink() {
  const { savedSlugs } = useCart();
  const count = savedSlugs.length;

  return (
    <Link
      href="/wishlist"
      aria-label={`Wishlist, ${count} saved ${count === 1 ? "item" : "items"}`}
      className="relative flex h-9 w-9 items-center justify-center text-on-surface transition-colors duration-150 ease-out hover:text-primary"
    >
      <Heart className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center bg-primary px-1 text-[11px] font-semibold leading-[14px] text-on-primary tabular-nums">
        {count > 99 ? "99+" : count}
      </span>
    </Link>
  );
}
