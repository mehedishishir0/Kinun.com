import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kinun Admin — Control Panel",
  description:
    "Manage categories, sellers, orders, hero ads, subscriptions, and live support on Kinun.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col overflow-x-hidden bg-background font-sans text-base leading-[1.6] text-on-background antialiased">
        {children}
      </body>
    </html>
  );
}
