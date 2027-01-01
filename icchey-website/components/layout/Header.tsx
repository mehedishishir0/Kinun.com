import Link from "next/link";
import { HeaderAuthLink } from "@/components/auth/HeaderAuthLink";
import { CartBadgeLink } from "@/components/cart/CartBadgeLink";
import { NavbarSearch } from "@/components/layout/NavbarSearch";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { WishlistBadgeLink } from "@/components/wishlist/WishlistBadgeLink";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Container } from "@/components/ui/Container";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <Container>
        <div className="flex h-[68px] items-center justify-between gap-4 md:h-[72px] md:gap-8">
          <BrandLogo size="header" />

          <NavbarSearch variant="desktop" />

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
            <HeaderAuthLink />

            <NotificationBell />

            <WishlistBadgeLink />

            <CartBadgeLink />
          </nav>
        </div>

        <NavbarSearch variant="mobile" />
      </Container>
    </header>
  );
}
