import type { Metadata } from "next";
import { BestSellerStoresSection } from "@/components/sections/BestSellerStoresSection";
import { CategorySection } from "@/components/sections/CategorySection";
import { FlashDealsSection } from "@/components/sections/FlashDealsSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { NewsletterSection } from "@/components/sections/NewsletterSection";
import { OfficialStoresSection } from "@/components/sections/OfficialStoresSection";
import { ProductCollectionSection } from "@/components/sections/ProductCollectionSection";
import { WhyShopSection } from "@/components/sections/WhyShopSection";
import { SITE_CONFIG } from "@/data/site";

export const metadata: Metadata = {
  title: `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`,
  description: SITE_CONFIG.description,
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return (
    <>
      <h1 className="sr-only">
        {SITE_CONFIG.name} — {SITE_CONFIG.tagline}
      </h1>
      <HeroSection />
      <CategorySection />
      <FlashDealsSection />
      <ProductCollectionSection />
      <OfficialStoresSection />
      <BestSellerStoresSection />
      <WhyShopSection />
      <NewsletterSection />
    </>
  );
}
