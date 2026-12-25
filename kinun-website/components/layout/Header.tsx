import Link from "next/link";
import { Search } from "lucide-react";
import { CartBadgeLink } from "@/components/cart/CartBadgeLink";
import { WishlistBadgeLink } from "@/components/wishlist/WishlistBadgeLink";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Container } from "@/components/ui/Container";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <Container>
        <div className="flex h-[68px] items-center justify-between gap-4 md:h-[72px] md:gap-8">
          <BrandLogo size="header" />

          <form
            role="search"
            action="/products"
            className="hidden h-[42px] max-w-[672px] flex-1 items-center border border-border bg-surface-subtle pl-3.5 pr-1.5 md:flex"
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
              name="q"
              type="search"
              placeholder="Search products, brands or sellers"
              className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
            <button
              type="submit"
              className="h-7 shrink-0 cursor-pointer bg-primary px-4 text-[12px] font-medium leading-4 tracking-[0.25px] text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
              href="/login"
              className="hidden whitespace-nowrap text-[12px] font-medium leading-4 tracking-[0.25px] text-on-surface transition-colors duration-150 ease-out hover:text-primary sm:inline-flex"
            >
              Sign In
            </Link>

            <WishlistBadgeLink />

            <CartBadgeLink />
          </nav>
        </div>

        <form
          role="search"
          action="/products"
          className="mb-3 flex h-[40px] items-center border border-border bg-surface-subtle pl-3 pr-1 md:hidden"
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
            name="q"
            type="search"
            placeholder="Search products, brands or sellers"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
          />
          <button
            type="submit"
            className="h-7 shrink-0 cursor-pointer bg-primary px-3 text-[12px] font-medium leading-4 text-on-primary"
          >
            Search
          </button>
        </form>
      </Container>
    </header>
  );
}
