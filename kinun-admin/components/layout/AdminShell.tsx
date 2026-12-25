"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Crown,
  Headset,
  Image as ImageIcon,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Settings,
  ShoppingCart,
  Star,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

const ADMIN_NAV = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "All Orders", href: "/orders", icon: ShoppingCart },
  { label: "Sellers", href: "/sellers", icon: Store },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Promo Codes", href: "/promo-codes", icon: Tag },
  { label: "Reviews", href: "/reviews", icon: Star },
  { label: "Subscriptions", href: "/subscriptions", icon: Crown },
  { label: "Subscribers", href: "/subscribers", icon: Receipt },
  { label: "Hero Ads", href: "/hero-ads", icon: ImageIcon },
  { label: "Admin Banners", href: "/banners", icon: Layers },
  { label: "Seller Chat", href: "/messages", icon: MessageSquare },
  { label: "Customer Chat", href: "/customer-chat", icon: Headset },
  { label: "Settings", href: "/settings", icon: Settings },
];

function SidebarContent({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="flex flex-col">
        <div className="flex h-[68px] items-center border-b border-border px-5">
          <BrandLogo />
        </div>

        <nav aria-label="Admin navigation" className="flex flex-col gap-1 p-3">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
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
        <Link
          href="/login"
          onClick={onNavigate}
          className="flex h-10 items-center gap-2.5 px-3 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:bg-error-container hover:text-error-text"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Logout</span>
        </Link>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNav = ADMIN_NAV.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );
  const pageTitle = activeNav?.label ?? "Admin Dashboard";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-[240px] shrink-0 border-r border-border lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarContent pathname={pathname} />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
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

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
              AD
            </span>
            <span className="hidden text-[13px] font-medium text-primary sm:inline">
              Super Admin
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-5 md:py-6 lg:px-6">
          <div className="w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
