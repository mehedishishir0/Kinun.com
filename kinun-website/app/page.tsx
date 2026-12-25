import { CategorySection } from "@/components/sections/CategorySection";
import { FlashDealsSection } from "@/components/sections/FlashDealsSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { NewsletterSection } from "@/components/sections/NewsletterSection";
import { PopularBrandsSection } from "@/components/sections/PopularBrandsSection";
import { ProductCollectionSection } from "@/components/sections/ProductCollectionSection";
import { WhyShopSection } from "@/components/sections/WhyShopSection";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CategorySection />
      <FlashDealsSection />
      <ProductCollectionSection />
      <PopularBrandsSection />
      <WhyShopSection />
      <NewsletterSection />
    </>
  );
}
