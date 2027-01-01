export type CategoryColorKey =
  | "teal"
  | "blue"
  | "coral"
  | "olive"
  | "rose"
  | "sage"
  | "lavender"
  | "apricot"
  | "butter"
  | "sky"
  | "mint"
  | "sand";

export type FeatureIconKey =
  | "verified"
  | "payments"
  | "returns"
  | "support"
  | "choices";

export type CollectionTabKey = "trending" | "best-sellers" | "new-arrivals";

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface HeroSlide {
  id: string;
  label: string;
  image: string;
  alt: string;
  href: string;
}

export interface PromoBannerItem {
  src: string;
  alt: string;
}

export interface PromoBanner {
  id: string;
  image: string;
  alt: string;
  href: string;
  products: PromoBannerItem[];
  intervalMs: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  image: string;
  color: CategoryColorKey;
  href: string;
}

export interface FlashDealProduct {
  id: string;
  title: string;
  image: string;
  images: string[];
  discountLabel: string;
  rating: string;
  reviewCount: number;
  price: string;
  originalPrice: string;
  href: string;
}

export interface CollectionProduct {
  id: string;
  seller: string;
  isOfficial?: boolean;
  title: string;
  image: string;
  images: string[];
  price: string;
  originalPrice?: string;
  discountLabel?: string;
  priceNum?: number;
  originalPriceNum?: number;
  totalStock?: number;
  soldCount: string;
  href: string;
}

export interface BrandItem {
  id: string;
  name: string;
  href: string;
}

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  icon: FeatureIconKey;
}

export interface FooterColumn {
  title: string;
  links: NavLinkItem[];
}

export interface ProductMediaImage {
  src: string;
  alt: string;
}

export interface ProductVariantGroup {
  name: string;
  options: { label: string; displayLabel?: string }[];
}

export interface ProductSpecRow {
  label: string;
  value: string;
}

export interface ProductReview {
  id: string;
  author: string;
  initials: string;
  date: string;
  rating: number;
  comment: string;
  images?: string[];
  helpfulCount: number;
  sellerReply?: string;
  avatarTone: "primary" | "accent";
}

export interface SellerInfo {
  name: string;
  storeId?: string;
  slug?: string;
  logoUrl?: string | null;
  initials: string;
  rating: string;
  productCount: number;
  responseRate: string;
  replyTime: string;
  verified: boolean;
}

export interface ProductVariantCombination {
  id: string;
  attrs: Record<string, string>;
  price: number;
  salePrice: number | null;
  stock: number;
  sku: string;
}

export interface ProductDetail {
  id?: string;
  slug: string;
  title: string;
  shortTitle: string;
  brand?: string;
  category: string;
  categoryHref: string;
  price: string;
  originalPrice: string;
  savings: string;
  discountBadge: string;
  rating: string;
  reviewCount: number;
  soldCount: string;
  stockCount: number;
  images: ProductMediaImage[];
  videoUrl: string;
  videoPoster: string;
  variants: ProductVariantGroup[];
  variantCombinations?: ProductVariantCombination[];
  activeFlashPrice?: number | null;
  description: string;
  descriptionHtml?: string;
  highlights: string[];
  specifications: ProductSpecRow[];
  ratingBreakdown: { stars: number; percentage: number }[];
  reviews: ProductReview[];
  seller: SellerInfo;
}
