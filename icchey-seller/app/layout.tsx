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
  title: "Icchey Seller — Merchant Portal",
  description:
    "Manage products, orders, customers, payouts, and store analytics on Icchey.",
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
