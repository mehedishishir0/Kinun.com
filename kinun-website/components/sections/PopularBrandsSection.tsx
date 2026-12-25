import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { POPULAR_BRANDS } from "@/data/home";

export function PopularBrandsSection() {
  return (
    <section id="popular-brands">
      <Container className="pb-10 md:pb-12">
      <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary">
        Shop by Popular Brands
      </h2>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {POPULAR_BRANDS.map((brand) => (
          <Link
            key={brand.id}
            href={brand.href}
            className="flex h-14 items-center justify-center rounded-lg border border-border bg-surface px-3 text-[15px] font-semibold leading-[22px] tracking-[0.04em] text-primary shadow-card transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {brand.name}
          </Link>
        ))}
      </div>
      </Container>
    </section>
  );
}
