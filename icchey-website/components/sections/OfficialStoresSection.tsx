"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import {
  fetchStoreShowcase,
  getStoreInitials,
  type ShowcaseStore,
} from "@/lib/stores-showcase";

export function OfficialStoresSection() {
  const [stores, setStores] = useState<ShowcaseStore[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchStoreShowcase().then((data) => {
      if (!active) return;
      setStores(data.officialStores);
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
    <section id="official-stores" aria-labelledby="official-stores-heading">
      <Container className="pb-10 md:pb-12">
        <div className="flex items-center gap-2">
          <h2
            id="official-stores-heading"
            className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary"
          >
            Icchey Official Brands
          </h2>
          <BadgeCheck
            className="h-5 w-5 shrink-0 text-accent"
            strokeWidth={2}
            aria-hidden="true"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stores.map((store) => (
            <Link
              key={store.id}
              href={`/stores/${store.slug}`}
              className="group flex h-14 items-center gap-2.5 border border-border bg-surface px-3 shadow-card transition-colors duration-150 ease-out hover:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary">
                {store.logoUrl ? (
                  <Image
                    src={store.logoUrl}
                    alt={`${store.name} logo`}
                    fill
                    sizes="36px"
                    className="bg-surface object-cover"
                  />
                ) : (
                  <span className="text-[12px] font-semibold tracking-[0.04em] text-accent">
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
