import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AdminAuthProvider } from "@/components/auth/AdminAuthContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://admin.icchey.live"
  ),
  title: {
    default: "Icchey Admin — Control Panel",
    template: "%s",
  },
  description:
    "Manage categories, sellers, products, orders, hero ads, flash deals, promo codes, subscriptions, and live support on Icchey.",
  applicationName: "Icchey Admin",
  openGraph: {
    type: "website",
    siteName: "Icchey Admin",
    title: "Icchey Admin — Control Panel",
    description: "Icchey marketplace administration control panel.",
    images: [{ url: "/logo.png", alt: "Icchey Admin" }],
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
        <AdminAuthProvider>{children}</AdminAuthProvider>
      </body>
    </html>
  );
}
