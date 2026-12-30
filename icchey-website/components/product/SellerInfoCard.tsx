"use client";

import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, MessageSquare, Store } from "lucide-react";
import type { SellerInfo } from "@/types/marketplace";

interface SellerInfoCardProps {
  seller: SellerInfo;
  onOpenChat: () => void;
}

export function SellerInfoCard({ seller, onOpenChat }: SellerInfoCardProps) {
  const storeHref = seller.slug
    ? `/stores/${encodeURIComponent(seller.slug)}`
    : "/products";

  return (
    <div className="flex flex-col gap-3 border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <Link
          href={storeHref}
          className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[15px] font-semibold text-on-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {seller.logoUrl ? (
            <Image
              src={seller.logoUrl}
              alt={`${seller.name} logo`}
              fill
              sizes="48px"
              className="object-cover"
            />
          ) : (
            <span>{seller.initials}</span>
          )}
        </Link>

        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={storeHref}
              className="truncate text-[15px] font-semibold leading-5 text-primary hover:underline underline-offset-2"
            >
              {seller.name}
            </Link>
            {seller.verified && (
              <span className="inline-flex items-center gap-1 bg-success-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-success-text">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verified</span>
              </span>
            )}
          </div>
          <p className="text-[13px] text-on-surface-muted tabular-nums">
            {seller.rating} Seller Rating &middot; {seller.productCount}{" "}
            {seller.productCount === 1 ? "Product" : "Products"} &middot;{" "}
            {seller.responseRate} Chat Response
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenChat}
          className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 bg-primary-container px-3 text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:bg-border focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Chat with Seller</span>
        </button>

        <Link
          href={storeHref}
          className="inline-flex h-9 items-center justify-center gap-1.5 border border-border bg-surface px-3 text-[13px] font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Store className="h-4 w-4" aria-hidden="true" />
          <span>Visit Store</span>
        </Link>
      </div>
    </div>
  );
}
