"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import {
  fetchStoreShowcase,
  getStoreInitials,
  type ShowcaseStore,
} from "@/lib/stores-showcase";

export function BestSellerStoresSection() {
  const [stores, setStores] = useState<ShowcaseStore[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchStoreShowcase().then((data) => {
      if (!active) return;
      setStores(data.bestSellerStores);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || stores.length === 0) {
    return null;
  }

  return (
    <section id="best-sellers" aria-labelledby="best-sellers-heading">
      <Container className="pb-10 md:pb-12">
        <h2
          id="best-sellers-heading"
          className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary"
        >
          Best Selling Stores
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stores.map((store) => (
            <Link
              key={store.id}
              href={`/stores/${store.slug}`}
              className="group flex h-14 items-center gap-2.5 border border-border bg-surface px-3 shadow-card transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                {store.logoUrl ? (
                  <Image
                    src={store.logoUrl}
                    alt={`${store.name} logo`}
                    fill
                    sizes="36px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-[12px] font-semibold tracking-[0.04em] text-primary">
                    {getStoreInitials(store.name)}
                  </span>
                )}
              </div>

              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold leading-5 text-primary">
                {store.name}
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
