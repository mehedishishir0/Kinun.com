import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SellerAuthProvider } from "@/components/auth/SellerAuthContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://seller.icchey.live"
  ),
  title: {
    default: "Icchey Seller — Merchant Portal",
    template: "%s",
  },
  description:
    "Manage your Icchey store, products, orders, flash deals, promo codes, reviews, payouts, and customer messages.",
  applicationName: "Icchey Seller",
  openGraph: {
    type: "website",
    siteName: "Icchey Seller",
    title: "Icchey Seller — Merchant Portal",
    description: "Grow your business with the Icchey Seller Merchant Portal.",
    images: [{ url: "/images/auth/seller-handover.jpg", alt: "Icchey Seller" }],
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col overflow-x-hidden bg-background font-sans text-base leading-[1.6] text-on-background antialiased">
        <SellerAuthProvider>{children}</SellerAuthProvider>
      </body>
    </html>
  );
}
