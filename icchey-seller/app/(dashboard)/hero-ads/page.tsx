import type { Metadata } from "next";
import { HeroAdsClient } from "@/components/hero-ads/HeroAdsClient";

export const metadata: Metadata = {
  title: "Hero Ads — Icchey Seller",
};

export default function HeroAdsPage() {
  return <HeroAdsClient />;
}
