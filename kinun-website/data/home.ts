import { PRODUCTS_CATALOG } from "@/data/products";
import type {
  BrandItem,
  CategoryItem,
  CollectionProduct,
  CollectionTabKey,
  FeatureItem,
  FlashDealProduct,
  FooterColumn,
  HeroSlide,
  NavLinkItem,
  PromoBanner,
} from "@/types/marketplace";

function productImagesFor(slug: string, fallback: string): string[] {
  const match = PRODUCTS_CATALOG.find((p) => p.slug === slug);
  if (!match || match.images.length === 0) return [fallback];
  const unique = [fallback, ...match.images.map((i) => i.src)];
  return [...new Set(unique)];
}

export const NAV_CATEGORIES: NavLinkItem[] = [
  { label: "Flash Deals", href: "#flash-deals" },
  { label: "Electronics", href: "#categories" },
  { label: "Fashion", href: "#categories" },
  { label: "Home & Living", href: "#categories" },
  { label: "Beauty", href: "#categories" },
  { label: "Official Stores", href: "#popular-brands" },
];

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: "precision-timepieces",
    label: "Banner 1: Precision Timepieces",
    image: "/images/hero/hero-watch.jpg",
    alt: "Close-up of a luxury stainless steel chronograph wristwatch with gold accents",
    href: "/products/brown-leather-belt-watch",
  },
  {
    id: "tailored-menswear",
    label: "Banner 2: Tailored Menswear",
    image: "/images/hero/hero-fashion.jpg",
    alt: "Handcrafted leather oxford shoes paired with folded tailored shirt",
    href: "/products/merino-wool-overshirt",
  },
  {
    id: "modern-living",
    label: "Banner 3: Modern Living",
    image: "/images/hero/hero-home.jpg",
    alt: "Warm minimalist modern living room interior with natural light and wood staircase",
    href: "/products/opal-sphere-desk-lamp",
  },
];

export const SIDE_PROMO_BANNERS: PromoBanner[] = [
  {
    id: "studio-audio-promo",
    image: "/images/hero/promo-audio.jpg",
    alt: "Matte black studio headphones on a dark textured surface",
    href: "/products/studio-anc-headphones",
  },
  {
    id: "footwear-promo",
    image: "/images/hero/promo-sneakers.jpg",
    alt: "Modern athletic sneakers on a clean studio backdrop",
    href: "/products/nike-air-jordan-1-red-and-black",
  },
];

export const CATEGORIES: CategoryItem[] = [
  {
    id: "shoes",
    name: "Shoes",
    image: "/images/categories/shoes.png",
    color: "teal",
    href: "#shoes",
  },
  {
    id: "toys-collection",
    name: "Toys & Collection",
    image: "/images/categories/toys.png",
    color: "blue",
    href: "#toys-collection",
  },
  {
    id: "movies-tv",
    name: "Movies & TV",
    image: "/images/categories/movies.png",
    color: "coral",
    href: "#movies-tv",
  },
  {
    id: "fashion",
    name: "Fashion",
    image: "/images/categories/fashion.png",
    color: "olive",
    href: "#fashion",
  },
  {
    id: "electronics",
    name: "Electronics",
    image: "/images/categories/electronics.png",
    color: "rose",
    href: "#electronics",
  },
  {
    id: "winter",
    name: "Winter",
    image: "/images/categories/winter.png",
    color: "sage",
    href: "#winter",
  },
  {
    id: "home-living",
    name: "Home & Living",
    image: "/images/categories/home-living.png",
    color: "lavender",
    href: "#home-living",
  },
  {
    id: "beauty-care",
    name: "Beauty & Care",
    image: "/images/categories/beauty.png",
    color: "apricot",
    href: "#beauty-care",
  },
  {
    id: "grocery",
    name: "Grocery",
    image: "/images/categories/grocery.png",
    color: "butter",
    href: "#grocery",
  },
  {
    id: "furniture",
    name: "Furniture",
    image: "/images/categories/furniture.png",
    color: "sky",
    href: "#furniture",
  },
  {
    id: "sports-outdoors",
    name: "Sports & Outdoors",
    image: "/images/categories/sports.png",
    color: "mint",
    href: "#sports-outdoors",
  },
  {
    id: "accessories",
    name: "Accessories",
    image: "/images/categories/accessories.png",
    color: "sand",
    href: "#accessories",
  },
  {
    id: "bags-travel",
    name: "Bags & Travel",
    image: "/images/categories/bags.png",
    color: "olive",
    href: "#bags-travel",
  },
  {
    id: "watches",
    name: "Watches",
    image: "/images/categories/watches.png",
    color: "teal",
    href: "#watches",
  },
  {
    id: "eyewear",
    name: "Eyewear",
    image: "/images/categories/eyewear.png",
    color: "rose",
    href: "#eyewear",
  },
  {
    id: "menswear",
    name: "Menswear",
    image: "/images/categories/menswear.png",
    color: "sage",
    href: "#menswear",
  },
];

export const FLASH_DEALS: FlashDealProduct[] = [
  {
    id: "studio-anc-headphones",
    title: "Studio ANC Headphones",
    image: "/images/product-anc-headphones.jpg",
    images: productImagesFor("studio-anc-headphones", "/images/product-anc-headphones.jpg"),
    discountLabel: "-28%",
    rating: "4.9",
    reviewCount: 412,
    price: "৳17,900",
    originalPrice: "৳24,900",
    href: "/products/studio-anc-headphones",
  },
  {
    id: "apex-titanium-watch",
    title: "Apex Titanium Watch",
    image: "/images/product-titanium-watch.jpg",
    images: productImagesFor("apex-titanium-watch", "/images/product-titanium-watch.jpg"),
    discountLabel: "-30%",
    rating: "4.8",
    reviewCount: 289,
    price: "৳20,900",
    originalPrice: "৳29,900",
    href: "/products/apex-titanium-watch",
  },
  {
    id: "barista-espresso-maker",
    title: "Barista Espresso Maker",
    image: "/images/product-espresso-maker.jpg",
    images: productImagesFor("barista-espresso-maker", "/images/product-espresso-maker.jpg"),
    discountLabel: "-22%",
    rating: "4.9",
    reviewCount: 174,
    price: "৳31,200",
    originalPrice: "৳39,900",
    href: "/products/barista-espresso-maker",
  },
  {
    id: "wireless-keychron-pro",
    title: "Wireless Keychron Pro",
    image: "/images/product-keychron-keyboard.jpg",
    images: productImagesFor("wireless-keychron-pro", "/images/product-keychron-keyboard.jpg"),
    discountLabel: "-25%",
    rating: "4.7",
    reviewCount: 530,
    price: "৳8,900",
    originalPrice: "৳11,900",
    href: "/products/wireless-keychron-pro",
  },
];

export const COLLECTION_TABS: { key: CollectionTabKey; label: string }[] = [
  { key: "trending", label: "Trending Products" },
  { key: "best-sellers", label: "Best Sellers" },
  { key: "new-arrivals", label: "New Arrivals" },
];

export const TRENDING_PRODUCTS: CollectionProduct[] = [
  {
    id: "transit-commuter-backpack",
    seller: "Kinetix Carry",
    title: "Transit 22L Commuter Backpack",
    image: "/images/product-commuter-backpack.jpg",
    images: productImagesFor("transit-commuter-backpack", "/images/product-commuter-backpack.jpg"),
    price: "৳9,400",
    soldCount: "1.2k sold",
    href: "/products/transit-commuter-backpack",
  },
  {
    id: "merino-wool-overshirt",
    seller: "Atelier Loom",
    title: "Merino Wool-Blend Overshirt",
    image: "/images/product-wool-overshirt.jpg",
    images: productImagesFor("merino-wool-overshirt", "/images/product-wool-overshirt.jpg"),
    price: "৳13,800",
    soldCount: "860 sold",
    href: "/products/merino-wool-overshirt",
  },
  {
    id: "opal-sphere-desk-lamp",
    seller: "Veloce Direct",
    title: "Opal Sphere LED Desk Lamp",
    image: "/images/product-desk-lamp.jpg",
    images: productImagesFor("opal-sphere-desk-lamp", "/images/product-desk-lamp.jpg"),
    price: "৳7,600",
    soldCount: "940 sold",
    href: "/products/opal-sphere-desk-lamp",
  },
  {
    id: "acetate-polarized-sunglasses",
    seller: "OpticHub Official",
    title: "Acetate Polarized Sunglasses",
    image: "/images/product-sunglasses.jpg",
    images: productImagesFor("acetate-polarized-sunglasses", "/images/product-sunglasses.jpg"),
    price: "৳6,800",
    soldCount: "715 sold",
    href: "/products/acetate-polarized-sunglasses",
  },
  {
    id: "mirrorless-camera-24mp",
    seller: "Nordic Audio Official",
    title: "24MP Mirrorless Camera",
    image: "/images/product-mirrorless-camera.jpg",
    images: productImagesFor("mirrorless-camera-24mp", "/images/product-mirrorless-camera.jpg"),
    price: "৳84,900",
    soldCount: "215 sold",
    href: "/products/mirrorless-camera-24mp",
  },
  {
    id: "nike-air-jordan-1-red-and-black",
    seller: "Atelier Loom",
    title: "Air Jordan Knit High-Top Sneakers",
    image: "/images/products-hd/sneakers-1.jpg",
    images: productImagesFor(
      "nike-air-jordan-1-red-and-black",
      "/images/products-hd/sneakers-1.jpg"
    ),
    price: "৳16,500",
    soldCount: "690 sold",
    href: "/products/nike-air-jordan-1-red-and-black",
  },
  {
    id: "apple-macbook-pro-14-inch-space-grey",
    seller: "Nordic Audio Official",
    title: "MacBook Pro 14 Inch Space Grey",
    image: "/images/products-hd/macbook-2.jpg",
    images: productImagesFor(
      "apple-macbook-pro-14-inch-space-grey",
      "/images/products-hd/macbook-2.jpg"
    ),
    price: "৳2,15,000",
    soldCount: "180 sold",
    href: "/products/apple-macbook-pro-14-inch-space-grey",
  },
  {
    id: "brown-leather-belt-watch",
    seller: "OpticHub Official",
    title: "Chronograph Steel & Gold Watch",
    image: "/images/products-hd/watch-2.jpg",
    images: productImagesFor(
      "brown-leather-belt-watch",
      "/images/products-hd/watch-2.jpg"
    ),
    price: "৳9,800",
    soldCount: "520 sold",
    href: "/products/brown-leather-belt-watch",
  },
];

const BEST_SELLER_PRODUCTS: CollectionProduct[] = [
  {
    id: "amazon-echo-plus",
    seller: "Nordic Audio Official",
    title: "Walnut Smart Home Speaker",
    image: "/images/products-hd/speaker-1.jpg",
    images: productImagesFor("amazon-echo-plus", "/images/products-hd/speaker-1.jpg"),
    price: "৳11,200",
    soldCount: "1.1k sold",
    href: "/products/amazon-echo-plus",
  },
  {
    id: "calvin-klein-ck-one",
    seller: "Veloce Direct",
    title: "The One Gold Edition Fragrance",
    image: "/images/products-hd/perfume-2.jpg",
    images: productImagesFor("calvin-klein-ck-one", "/images/products-hd/perfume-2.jpg"),
    price: "৳5,400",
    soldCount: "880 sold",
    href: "/products/calvin-klein-ck-one",
  },
  {
    id: "blue-women-s-handbag",
    seller: "Kinetix Carry",
    title: "Handcrafted Leather Messenger Bag",
    image: "/images/products-hd/handbag-1.jpg",
    images: productImagesFor("blue-women-s-handbag", "/images/products-hd/handbag-1.jpg"),
    price: "৳5,900",
    soldCount: "610 sold",
    href: "/products/blue-women-s-handbag",
  },
  {
    id: "black-sun-glasses",
    seller: "OpticHub Official",
    title: "Minimalist Black Acetate Sunglasses",
    image: "/images/products-hd/sunglasses-2.jpg",
    images: productImagesFor("black-sun-glasses", "/images/products-hd/sunglasses-2.jpg"),
    price: "৳3,200",
    soldCount: "790 sold",
    href: "/products/black-sun-glasses",
  },
  TRENDING_PRODUCTS[0],
  TRENDING_PRODUCTS[1],
  TRENDING_PRODUCTS[4],
  TRENDING_PRODUCTS[5],
];

const NEW_ARRIVAL_PRODUCTS: CollectionProduct[] = [
  {
    id: "essence-mascara-lash-princess",
    seller: "Veloce Direct",
    title: "Botanical Skincare Essentials Set",
    image: "/images/products-hd/beauty-2.jpg",
    images: productImagesFor(
      "essence-mascara-lash-princess",
      "/images/products-hd/beauty-2.jpg"
    ),
    price: "৳2,450",
    soldCount: "2.1k sold",
    href: "/products/essence-mascara-lash-princess",
  },
  {
    id: "iphone-5s",
    seller: "Nordic Audio Official",
    title: "Silver Smartphone & Earbuds",
    image: "/images/products-hd/phone-1.jpg",
    images: productImagesFor("iphone-5s", "/images/products-hd/phone-1.jpg"),
    price: "৳18,500",
    soldCount: "340 sold",
    href: "/products/iphone-5s",
  },
  TRENDING_PRODUCTS[6],
  TRENDING_PRODUCTS[7],
  TRENDING_PRODUCTS[2],
  TRENDING_PRODUCTS[3],
  BEST_SELLER_PRODUCTS[0],
  BEST_SELLER_PRODUCTS[2],
];

export const COLLECTION_PRODUCTS: Record<CollectionTabKey, CollectionProduct[]> = {
  trending: TRENDING_PRODUCTS,
  "best-sellers": BEST_SELLER_PRODUCTS,
  "new-arrivals": NEW_ARRIVAL_PRODUCTS,
};

export const POPULAR_BRANDS: BrandItem[] = [
  { id: "nordic", name: "NORDIC", href: "#brand-nordic" },
  { id: "atelier", name: "ATELIER", href: "#brand-atelier" },
  { id: "kinetix", name: "KINETIX", href: "#brand-kinetix" },
  { id: "optichub", name: "OPTICHUB", href: "#brand-optichub" },
  { id: "botanics", name: "BOTANICS", href: "#brand-botanics" },
  { id: "stride", name: "STRIDE", href: "#brand-stride" },
];

export const WHY_SHOP_FEATURES: FeatureItem[] = [
  {
    id: "verified-sellers",
    title: "Verified Sellers",
    description: "Every store is vetted for authenticity.",
    icon: "verified",
  },
  {
    id: "secure-payments",
    title: "Secure Payments",
    description: "Encrypted cards, COD, and MFS checkout.",
    icon: "payments",
  },
  {
    id: "easy-returns",
    title: "Easy Returns",
    description: "Hassle-free 14-day return guarantee.",
    icon: "returns",
  },
  {
    id: "customer-support",
    title: "Customer Support",
    description: "24/7 buyer help and direct seller chat.",
    icon: "support",
  },
  {
    id: "multiple-choices",
    title: "Multiple Choices",
    description: "Compare offers across 13 departments.",
    icon: "choices",
  },
];

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Company",
    links: [
      { label: "About Us", href: "#about" },
      { label: "Contact Us", href: "#contact" },
      { label: "Seller Registration", href: "#seller-registration" },
      { label: "Official Stores", href: "#popular-brands" },
    ],
  },
  {
    title: "Customer Care",
    links: [
      { label: "Help Center", href: "#help" },
      { label: "Customer Support", href: "#support" },
      { label: "Return & Refund Policy", href: "#returns" },
      { label: "Track Your Order", href: "#track-order" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "#privacy" },
      { label: "Terms & Conditions", href: "#terms" },
      { label: "Buyer Protection", href: "#buyer-protection" },
    ],
  },
];

export const PAYMENT_METHODS: string[] = [
  "Visa",
  "Mastercard",
  "bKash",
  "Nagad",
  "Cash on Delivery",
];
