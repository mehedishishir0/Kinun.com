"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Crown,
  ImagePlus,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  Star,
  Store,
  Tag,
  X,
  Zap,
} from "lucide-react";
import { useSellerAuth } from "@/components/auth/SellerAuthContext";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { BrandLogo } from "@/components/ui/BrandLogo";

const SELLER_NAV = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Products", href: "/products", icon: Package },
  { label: "Orders", href: "/orders", icon: ShoppingCart },
  { label: "Reviews", href: "/reviews", icon: Star },
  { label: "Flash Deals", href: "/flash-deals", icon: Zap },
  { label: "Promo Codes", href: "/promo-codes", icon: Tag },
  { label: "Messages", href: "/messages", icon: MessageSquare },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Hero Ads", href: "/hero-ads", icon: ImagePlus },
  { label: "Subscription", href: "/subscription", icon: Crown },
  { label: "Profile", href: "/profile", icon: Store },
  { label: "Help", href: "/help", icon: LifeBuoy },
  { label: "Settings", href: "/settings", icon: Settings },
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
        <div className="flex h-[68px] items-center border-b border-border px-5">
          <BrandLogo />
        </div>

        <nav aria-label="Seller navigation" className="flex flex-col gap-1 p-3">
          {SELLER_NAV.map((item) => {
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

      <div className="border-t border-border p-3">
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

export function SellerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useSellerAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isAuthorizedSeller = Boolean(user && user.role === "SELLER");
  const isApprovedSeller = Boolean(
    isAuthorizedSeller && user?.storeStatus === "APPROVED"
  );

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthorizedSeller) {
      router.replace("/login");
      return;
    }
    if (!isApprovedSeller) {
      router.replace("/pending");
    }
  }, [isLoading, isAuthorizedSeller, isApprovedSeller, router]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setMobileMenuOpen(false);
    await logout();
    router.replace("/login");
  };

  if (isLoading || !isAuthorizedSeller || !isApprovedSeller || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-[13px] font-medium text-on-surface-muted">
            {isLoading
              ? "Verifying seller session..."
              : !isAuthorizedSeller
                ? "Redirecting to seller sign in..."
                : "Redirecting to approval status..."}
          </p>
        </div>
      </div>
    );
  }

  const fullName = `${user.firstName} ${user.lastName}`.trim() || "Seller";
  const initials =
    `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "SL";

  const activeNav = SELLER_NAV.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );
  const pageTitle =
    pathname === "/products/new"
      ? "Add Product"
      : pathname.startsWith("/products/") && pathname.endsWith("/edit")
        ? "Edit Product"
        : activeNav?.label ?? "Seller Dashboard";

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

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Seller navigation"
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
            <NotificationBell />
            <Link
              href="/profile"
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

        <main className="flex-1 px-4 py-5 sm:px-5 md:py-6 lg:px-6">
          <div className="w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
