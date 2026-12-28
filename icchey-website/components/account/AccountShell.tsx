"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Settings,
  Star,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { CartBadgeLink } from "@/components/cart/CartBadgeLink";
import { WishlistBadgeLink } from "@/components/wishlist/WishlistBadgeLink";
import { BrandLogo } from "@/components/ui/BrandLogo";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/account", icon: LayoutDashboard },
  { label: "My Orders", href: "/account/orders", icon: Package },
  { label: "My Reviews", href: "/account/reviews", icon: Star },
  { label: "Messages", href: "/account/messages", icon: MessageSquare },
  { label: "Addresses", href: "/account/addresses", icon: MapPin },
  { label: "Notifications", href: "/account/notifications", icon: Bell },
  { label: "Help", href: "/account/help", icon: LifeBuoy },
  { label: "Profile & Settings", href: "/account/settings", icon: Settings },
];

function SidebarContent({
  pathname,
  onNavigate,
  onLogout,
  isLoggingOut,
}: {
  pathname: string;
  onNavigate?: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}) {
  return (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="flex flex-col">
        {/* Brand Header */}
        <div className="flex h-[68px] items-center border-b border-border px-5">
          <BrandLogo size="header" />
        </div>

        {/* Navigation */}
        <nav aria-label="Account navigation" className="flex flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`flex h-10 items-center gap-2.5 px-3 text-[13px] font-medium transition-colors duration-150 ease-out ${
                  isActive
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Links */}
      <div className="flex flex-col gap-1 border-t border-border p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex h-10 items-center gap-2.5 px-3 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:bg-surface-subtle hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Store</span>
        </Link>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="flex h-10 w-full cursor-pointer items-center gap-2.5 px-3 text-left text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:bg-error-container hover:text-error-text disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );
}

export function AccountShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setMobileMenuOpen(false);
    await logout();
    router.replace("/login");
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-[13px] font-medium text-on-surface-muted">
            {isLoading ? "Checking your session..." : "Redirecting to sign in..."}
          </p>
        </div>
      </div>
    );
  }

  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "U";

  const activeNav = NAV_ITEMS.find((item) => item.href === pathname);
  const pageTitle = activeNav?.label ?? "My Account";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-[240px] shrink-0 border-r border-border lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarContent
          pathname={pathname}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Account navigation"
        >
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-primary/40"
          />
          <div className="relative flex h-full w-[260px] flex-col border-l border-border bg-surface shadow-card-hover">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface hover:border-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent
              pathname={pathname}
              onNavigate={() => setMobileMenuOpen(false)}
              onLogout={handleLogout}
              isLoggingOut={isLoggingOut}
            />
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-5 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary lg:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <span className="text-[15px] font-semibold tracking-[-0.01em] text-primary">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <WishlistBadgeLink />
            <CartBadgeLink />
            <span className="h-5 w-px bg-border" aria-hidden="true" />
            <Link
              href="/account/settings"
              className="flex items-center gap-2.5 transition-opacity hover:opacity-85"
            >
              <span className="flex h-9 w-9 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                {initials}
              </span>
              <span className="hidden text-[13px] font-medium text-primary sm:inline">
                {fullName}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-5 sm:px-5 md:py-6 lg:px-6">
          <div className="w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
