import { SellerAuthShowcase } from "@/components/auth/SellerAuthShowcase";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-2">
      {/* Left Full-Height Seller Handover Showcase */}
      <SellerAuthShowcase />

      {/* Right Clean Auth Workspace */}
      <div className="auth-canvas flex min-h-screen flex-col px-6 py-6 sm:px-10 lg:px-14">
        <header className="flex items-center justify-between gap-4 lg:justify-end">
          <div className="lg:hidden">
            <BrandLogo showBadge href="/login" />
          </div>
          <span className="text-[12px] font-medium tracking-[0.02em] text-on-surface-muted">
            Icchey Merchant Portal
          </span>
        </header>

        <main className="flex flex-1 items-center justify-center py-8 sm:py-10">
          <div className="w-full max-w-[460px] rounded-lg border border-border bg-surface p-6 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)] sm:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
