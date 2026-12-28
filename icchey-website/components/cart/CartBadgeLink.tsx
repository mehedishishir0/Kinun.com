"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";

export function CartBadgeLink() {
  const { totalCount } = useCart();

  return (
    <Link
      href="/cart"
      aria-label={`Cart, ${totalCount} ${totalCount === 1 ? "item" : "items"}`}
      className="relative flex h-9 w-9 items-center justify-center text-on-surface transition-colors duration-150 ease-out hover:text-primary"
    >
      <ShoppingCart className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center bg-primary px-1 text-[11px] font-semibold leading-[14px] text-on-primary tabular-nums">
        {totalCount > 99 ? "99+" : totalCount}
      </span>
    </Link>
  );
}
