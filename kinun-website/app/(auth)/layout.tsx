import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

const SHOWCASE_ITEMS = [
  {
    src: "/images/products-hd/macbook-2.jpg",
    alt: "MacBook Pro and smartphone on wood desk",
  },
  {
    src: "/images/hero/hero-watch.jpg",
    alt: "Luxury stainless steel chronograph watch with gold hands",
  },
  {
    src: "/images/hero/hero-fashion.jpg",
    alt: "Tailored ivory shirt and handcrafted leather oxford shoes",
  },
  {
    src: "/images/hero/promo-audio.jpg",
    alt: "Matte black studio headphones",
  },
  {
    src: "/images/products-hd/beauty-1.jpg",
    alt: "Curated skincare and lifestyle essentials",
  },
  {
    src: "/images/products-hd/perfume-2.jpg",
    alt: "Gold edition designer fragrance",
  },
];

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-2">
      {/* Left Full-Height Multi-Product Mosaic (Desktop) */}
      <aside
        aria-label="Featured marketplace categories"
        className="relative hidden overflow-hidden bg-surface lg:sticky lg:top-0 lg:block lg:h-screen"
      >
        <div className="grid h-full grid-cols-2 grid-rows-3 gap-1">
          {SHOWCASE_ITEMS.map((item, index) => (
            <div
              key={item.src}
              className="group relative h-full w-full overflow-hidden bg-surface-subtle"
            >
              <Image
                src={item.src}
                alt={item.alt}
                fill
                priority={index < 2}
                quality={90}
                sizes="25vw"
                className="object-cover object-center transition-transform duration-500 ease-enter group-hover:scale-[1.04]"
              />
            </div>
          ))}
        </div>

        {/* Minimal Brand Mark Overlay */}
        <div className="absolute left-6 top-6 z-10 border border-border bg-surface/95 px-3.5 py-2 shadow-card">
          <BrandLogo size="header" />
        </div>
      </aside>

      {/* Right White/Ivory Login Workspace */}
      <div className="auth-canvas flex min-h-screen flex-col px-6 py-6 sm:px-10 lg:px-14">
        <header className="flex items-center justify-between gap-4 lg:justify-end">
          <div className="lg:hidden">
            <BrandLogo size="header" />
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Back to Store</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[540px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
