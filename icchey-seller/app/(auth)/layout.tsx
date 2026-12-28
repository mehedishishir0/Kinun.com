import { BrandLogo } from "@/components/ui/BrandLogo";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="auth-canvas flex min-h-screen flex-col px-6 py-6 sm:px-10">
      <header className="flex items-center">
        <BrandLogo />
      </header>
      <main className="flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-[460px] border border-border bg-surface p-6 shadow-card sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
