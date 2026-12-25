import Link from "next/link";
import { ChevronDown, Heart, Search, ShoppingCart } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Container } from "@/components/ui/Container";
import { NAV_CATEGORIES } from "@/data/home";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <Container>
        <div className="flex h-[68px] items-center justify-between gap-4 md:h-[72px] md:gap-8">
          <BrandLogo size="header" />

          <form
            role="search"
            action="#search"
            className="hidden h-[42px] max-w-[672px] flex-1 items-center rounded-lg border border-border bg-surface-subtle pl-3.5 pr-1.5 md:flex"
          >
            <label htmlFor="desktop-search" className="sr-only">
              Search products, brands or sellers
            </label>
            <Search
              className="h-4 w-4 shrink-0 text-on-surface-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="desktop-search"
              type="search"
              placeholder="Search products, brands or sellers"
              className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
            <button
              type="submit"
              className="h-7 shrink-0 cursor-pointer rounded-md bg-primary px-4 text-[12px] font-medium leading-4 tracking-[0.25px] text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Search
            </button>
          </form>

          <nav
            aria-label="Account and shopping actions"
            className="flex shrink-0 items-center gap-3 sm:gap-4"
          >
            <Link
              href="#seller-registration"
              className="hidden whitespace-nowrap text-[14px] font-normal leading-5 text-on-surface-muted transition-colors duration-150 ease-out hover:text-on-surface lg:inline-flex"
            >
              Become a Seller
            </Link>
            <Link
              href="#sign-in"
              className="hidden whitespace-nowrap text-[12px] font-medium leading-4 tracking-[0.25px] text-on-surface transition-colors duration-150 ease-out hover:text-primary sm:inline-flex"
            >
              Sign In
            </Link>

            <Link
              href="#wishlist"
              aria-label="Wishlist, 4 saved items"
              className="relative flex h-9 w-9 items-center justify-center text-on-surface transition-colors duration-150 ease-out hover:text-primary"
            >
              <Heart className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-md bg-primary px-1 text-[11px] font-semibold leading-[14px] text-on-primary tabular-nums">
                4
              </span>
            </Link>

            <Link
              href="#cart"
              aria-label="Cart, 3 items"
              className="relative flex h-9 w-9 items-center justify-center text-on-surface transition-colors duration-150 ease-out hover:text-primary"
            >
              <ShoppingCart className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-md bg-primary px-1 text-[11px] font-semibold leading-[14px] text-on-primary tabular-nums">
                3
              </span>
            </Link>
          </nav>
        </div>

        <form
          role="search"
          action="#search"
          className="mb-3 flex h-[40px] items-center rounded-lg border border-border bg-surface-subtle pl-3 pr-1 md:hidden"
        >
          <label htmlFor="mobile-search" className="sr-only">
            Search products, brands or sellers
          </label>
          <Search
            className="h-4 w-4 shrink-0 text-on-surface-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            id="mobile-search"
            type="search"
            placeholder="Search products, brands or sellers"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
          <button
            type="submit"
            className="h-7 shrink-0 cursor-pointer rounded-md bg-primary px-3 text-[12px] font-medium leading-4 text-on-primary"
          >
            Search
          </button>
        </form>

        <div className="flex items-center justify-between gap-6 border-t border-border py-2.5">
          <nav
            aria-label="Primary categories"
            className="no-scrollbar flex min-w-0 items-center gap-5 overflow-x-auto sm:gap-6"
          >
            <button
              type="button"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap text-[13px] font-medium leading-[18px] text-on-surface-muted transition-colors duration-150 ease-out hover:text-on-surface"
            >
              <span>All Categories</span>
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {NAV_CATEGORIES.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="shrink-0 whitespace-nowrap text-[13px] font-medium leading-[18px] text-on-surface-muted transition-colors duration-150 ease-out hover:text-on-surface"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <span className="hidden shrink-0 whitespace-nowrap text-[13px] font-medium leading-[18px] text-on-surface-muted md:inline-block">
            100% Buyer Protection
          </span>
        </div>
      </Container>
    </header>
  );
}
