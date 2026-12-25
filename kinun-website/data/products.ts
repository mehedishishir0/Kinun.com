import type { ProductDetail, ProductReview, SellerInfo } from "@/types/marketplace";

const NORDIC_AUDIO_SELLER: SellerInfo = {
  name: "Nordic Audio Official",
  initials: "NA",
  rating: "4.9",
  productCount: 185,
  responseRate: "98%",
  replyTime: "~5m",
  verified: true,
};

const ATELIER_SELLER: SellerInfo = {
  name: "Atelier Loom",
  initials: "AL",
  rating: "4.8",
  productCount: 142,
  responseRate: "96%",
  replyTime: "~8m",
  verified: true,
};

const VELOCE_DIRECT_SELLER: SellerInfo = {
  name: "Veloce Direct",
  initials: "VD",
  rating: "4.9",
  productCount: 310,
  responseRate: "99%",
  replyTime: "~3m",
  verified: true,
};

const OPTICHUB_SELLER: SellerInfo = {
  name: "OpticHub Official",
  initials: "OH",
  rating: "4.8",
  productCount: 94,
  responseRate: "95%",
  replyTime: "~10m",
  verified: true,
};

const KINETIX_SELLER: SellerInfo = {
  name: "Kinetix Carry",
  initials: "KC",
  rating: "4.8",
  productCount: 78,
  responseRate: "97%",
  replyTime: "~6m",
  verified: true,
};

const DEFAULT_BREAKDOWN = [
  { stars: 5, percentage: 88 },
  { stars: 4, percentage: 9 },
  { stars: 3, percentage: 3 },
];

const DEFAULT_REVIEWS: ProductReview[] = [
  {
    id: "rev-1",
    author: "Arif Rahman",
    initials: "AR",
    date: "Dec 2, 2026",
    rating: 5,
    comment:
      "Build quality feels genuinely premium and delivery inside Dhaka arrived the same evening. Packaging was sealed and authentic.",
    helpfulCount: 18,
    sellerReply: "Thank you for shopping with us!",
    avatarTone: "primary",
  },
  {
    id: "rev-2",
    author: "Sadia Karim",
    initials: "SK",
    date: "Nov 28, 2026",
    rating: 5,
    comment:
      "Matches the photos and specifications accurately. Very happy with the finish and overall value for the price.",
    helpfulCount: 9,
    avatarTone: "accent",
  },
];

export const PRODUCTS_CATALOG: ProductDetail[] = [
  {
    slug: "studio-anc-headphones",
    title: "Studio Wireless ANC Headphones",
    shortTitle: "Studio ANC Headphones",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳17,900",
    originalPrice: "৳24,900",
    savings: "৳7,000",
    discountBadge: "-28% OFF",
    rating: "4.9",
    reviewCount: 412,
    soldCount: "1,420 sold",
    stockCount: 24,
    images: [
      {
        src: "/images/pdp-headphones-front.jpg",
        alt: "Studio Wireless ANC Headphones front view",
      },
      {
        src: "/images/products-hd/speaker-2.jpg",
        alt: "Matte black studio headphones overhead detail",
      },
      {
        src: "/images/pdp-headphones-studio.jpg",
        alt: "Studio Wireless ANC Headphones desk setup",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/pdp-headphones-studio.jpg",
    variants: [
      {
        name: "Color",
        options: [
          { label: "Obsidian", displayLabel: "Matte Obsidian" },
          { label: "Warm Silver", displayLabel: "Warm Silver" },
          { label: "Deep Indigo", displayLabel: "Deep Indigo" },
        ],
      },
      {
        name: "Edition / Fit",
        options: [
          { label: "Standard Over-Ear" },
          { label: "Studio + Hard Case" },
        ],
      },
    ],
    description:
      "Engineered with custom 40mm beryllium-coated dynamic drivers and hybrid active noise cancellation, the Studio ANC Headphones deliver balanced reference audio whether you are working in a busy cafe or mastering tracks at your desk.",
    highlights: [
      "Up to 45 hours battery life with ANC enabled (USB-C fast charge: 10 min = 5 hrs)",
      "Multipoint Bluetooth 5.3 + lossless USB-C wired audio mode",
      "Memory-foam lambskin ear cushions with anodized aluminum yokes",
    ],
    specifications: [
      { label: "Driver Size", value: "40mm Dynamic" },
      { label: "Noise Cancellation", value: "Hybrid -42dB ANC" },
      { label: "Battery Life", value: "45 Hours" },
      { label: "Weight", value: "254g" },
      { label: "Warranty", value: "2 Years Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: [
      {
        id: "anc-1",
        author: "Arif Rahman",
        initials: "AR",
        date: "Dec 2, 2026",
        rating: 5,
        comment:
          "ANC blocks out office chatter completely, and clamping force is comfortable for 6-hour coding sessions. Seller shipped same day.",
        helpfulCount: 18,
        sellerReply: "Thank you for choosing Nordic Audio!",
        avatarTone: "primary",
      },
      {
        id: "anc-2",
        author: "Sadia Karim",
        initials: "SK",
        date: "Nov 28, 2026",
        rating: 5,
        comment:
          "Clean neutral sound signature without muddy bass. Packaging was sealed and authentic.",
        helpfulCount: 9,
        avatarTone: "accent",
      },
    ],
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "apex-titanium-watch",
    title: "Apex Titanium Smartwatch",
    shortTitle: "Apex Titanium Watch",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳20,900",
    originalPrice: "৳29,900",
    savings: "৳9,000",
    discountBadge: "-30% OFF",
    rating: "4.8",
    reviewCount: 289,
    soldCount: "980 sold",
    stockCount: 16,
    images: [
      {
        src: "/images/product-titanium-watch.jpg",
        alt: "Apex Titanium Smartwatch front view",
      },
      {
        src: "/images/products-hd/watch-2.jpg",
        alt: "Chronograph wristwatch craftsmanship closeup",
      },
      {
        src: "/images/pdp-headphones-studio.jpg",
        alt: "Apex Titanium Smartwatch paired with desk setup",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-titanium-watch.jpg",
    variants: [
      {
        name: "Case Finish",
        options: [
          { label: "Natural Titanium" },
          { label: "Midnight Slate" },
        ],
      },
      {
        name: "Strap Size",
        options: [{ label: "42mm" }, { label: "46mm" }],
      },
    ],
    description:
      "Machined from aerospace-grade titanium with sapphire crystal glass, dual-frequency GPS, and a crisp always-on AMOLED display built for everyday productivity and endurance workouts.",
    highlights: [
      "Up to 72 hours battery life with fast magnetic charging",
      "50m water resistance with swim and trail tracking modes",
      "Heart rate, SpO2, sleep stages, and instant call notifications",
    ],
    specifications: [
      { label: "Case Material", value: "Grade 5 Titanium" },
      { label: "Display", value: "Sapphire AMOLED" },
      { label: "Water Resistance", value: "5 ATM (50m)" },
      { label: "Battery Life", value: "72 Hours" },
      { label: "Warranty", value: "1 Year Official Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "barista-espresso-maker",
    title: "Barista Pro Espresso Maker",
    shortTitle: "Barista Espresso Maker",
    category: "Home & Living",
    categoryHref: "/#categories",
    price: "৳31,200",
    originalPrice: "৳39,900",
    savings: "৳8,700",
    discountBadge: "-22% OFF",
    rating: "4.9",
    reviewCount: 174,
    soldCount: "540 sold",
    stockCount: 11,
    images: [
      {
        src: "/images/product-espresso-maker.jpg",
        alt: "Barista Pro Espresso Maker front view",
      },
      {
        src: "/images/product-desk-lamp.jpg",
        alt: "Minimal home interior accent",
      },
      {
        src: "/images/promo-lumina-home.jpg",
        alt: "Modern kitchen lifestyle setting",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-espresso-maker.jpg",
    variants: [
      {
        name: "Finish",
        options: [
          { label: "Brushed Steel" },
          { label: "Matte Charcoal" },
        ],
      },
    ],
    description:
      "Cafe-grade 15-bar Italian pump espresso machine with PID digital temperature control, commercial steam wand, and brushed stainless steel chassis engineered for daily home brewing.",
    highlights: [
      "15-bar pressure pump with built-in pressure gauge",
      "PID thermo-coil heating ready in 30 seconds",
      "360° stainless steam wand for silky microfoam lattes",
    ],
    specifications: [
      { label: "Pump Pressure", value: "15 Bar" },
      { label: "Water Tank", value: "1.8 Liters" },
      { label: "Power", value: "1450W / 220V" },
      { label: "Body", value: "Stainless Steel" },
      { label: "Warranty", value: "2 Years Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: VELOCE_DIRECT_SELLER,
  },
  {
    slug: "wireless-keychron-pro",
    title: "Wireless Keychron Pro Mechanical Keyboard",
    shortTitle: "Wireless Keychron Pro",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳8,900",
    originalPrice: "৳11,900",
    savings: "৳3,000",
    discountBadge: "-25% OFF",
    rating: "4.7",
    reviewCount: 530,
    soldCount: "1,860 sold",
    stockCount: 38,
    images: [
      {
        src: "/images/product-keychron-keyboard.jpg",
        alt: "Wireless Keychron Pro Mechanical Keyboard",
      },
      {
        src: "/images/pdp-headphones-studio.jpg",
        alt: "Wireless Keychron Pro desk setup",
      },
      {
        src: "/images/product-mirrorless-camera.jpg",
        alt: "Creator desk essentials",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-keychron-keyboard.jpg",
    variants: [
      {
        name: "Switch Type",
        options: [
          { label: "Tactile Brown" },
          { label: "Linear Red" },
          { label: "Clicky Blue" },
        ],
      },
    ],
    description:
      "Compact 75% wireless mechanical keyboard with CNC aluminum bezel, hot-swappable PCB, PBT double-shot keycaps, and seamless multi-device switching for macOS and Windows.",
    highlights: [
      "Connect up to 3 devices via Bluetooth 5.1 or wired USB-C",
      "Hot-swappable switch sockets with factory-lubed stabilizers",
      "4000mAh rechargeable battery for weeks of wireless typing",
    ],
    specifications: [
      { label: "Layout", value: "75% Compact (84 Keys)" },
      { label: "Keycaps", value: "Double-Shot PBT" },
      { label: "Connectivity", value: "Bluetooth 5.1 / USB-C" },
      { label: "Battery", value: "4000mAh" },
      { label: "Warranty", value: "1 Year Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "mirrorless-camera-24mp",
    title: "24MP Mirrorless Camera with 35mm Lens",
    shortTitle: "24MP Mirrorless Camera",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳84,900",
    originalPrice: "৳96,000",
    savings: "৳11,100",
    discountBadge: "-12% OFF",
    rating: "4.9",
    reviewCount: 128,
    soldCount: "215 sold",
    stockCount: 8,
    images: [
      {
        src: "/images/product-mirrorless-camera.jpg",
        alt: "24MP Mirrorless Camera front view",
      },
      {
        src: "/images/pdp-headphones-studio.jpg",
        alt: "Creator studio environment",
      },
      {
        src: "/images/pdp-headphones-front.jpg",
        alt: "Audio companion gear",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-mirrorless-camera.jpg",
    variants: [
      {
        name: "Kit",
        options: [
          { label: "Body + 35mm Lens" },
          { label: "Creator Bundle" },
        ],
      },
    ],
    description:
      "Classic retro-dial mirrorless camera featuring a 24.2MP APS-C sensor, crisp 4K 30fps video recording, tactile aluminum exposure dials, and fast eye-detection autofocus.",
    highlights: [
      "24.2MP APS-C sensor with rich natural film tones",
      "4K 30fps video and flip-out touchscreen for creators",
      "Compact magnesium-alloy body ideal for travel",
    ],
    specifications: [
      { label: "Sensor", value: "24.2MP APS-C CMOS" },
      { label: "Video", value: "4K 30fps / FHD 120fps" },
      { label: "Lens Mount", value: "Interchangeable Prime" },
      { label: "Weight", value: "383g (Body)" },
      { label: "Warranty", value: "2 Years Service Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "transit-commuter-backpack",
    title: "Transit 22L Commuter Backpack",
    shortTitle: "Transit 22L Backpack",
    category: "Bags & Travel",
    categoryHref: "/#categories",
    price: "৳9,400",
    originalPrice: "৳11,500",
    savings: "৳2,100",
    discountBadge: "-18% OFF",
    rating: "4.8",
    reviewCount: 264,
    soldCount: "1,200 sold",
    stockCount: 31,
    images: [
      {
        src: "/images/product-commuter-backpack.jpg",
        alt: "Transit 22L Commuter Backpack front view",
      },
      {
        src: "/images/products-hd/handbag-1.jpg",
        alt: "Handcrafted leather carry collection",
      },
      {
        src: "/images/product-sunglasses.jpg",
        alt: "Travel accessories pairing",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-commuter-backpack.jpg",
    variants: [
      {
        name: "Color",
        options: [
          { label: "Charcoal Slate" },
          { label: "Deep Navy" },
        ],
      },
    ],
    description:
      "Weather-resistant everyday backpack with dedicated padded 16-inch laptop compartment, quick-access magnetic pockets, and breathable contoured back panel for daily Dhaka commutes.",
    highlights: [
      "Water-resistant recycled matte shell with YKK AquaGuard zippers",
      "Fits up to 16-inch laptop and tablet securely",
      "Luggage pass-through strap for effortless travel",
    ],
    specifications: [
      { label: "Capacity", value: "22 Liters" },
      { label: "Laptop Sleeve", value: "Up to 16-inch" },
      { label: "Material", value: "Recycled Ballistic Nylon" },
      { label: "Weight", value: "920g" },
      { label: "Warranty", value: "3 Years Craft Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: KINETIX_SELLER,
  },
  {
    slug: "merino-wool-overshirt",
    title: "Merino Wool-Blend Overshirt",
    shortTitle: "Merino Overshirt",
    category: "Fashion",
    categoryHref: "/#categories",
    price: "৳13,800",
    originalPrice: "৳16,500",
    savings: "৳2,700",
    discountBadge: "-16% OFF",
    rating: "4.9",
    reviewCount: 192,
    soldCount: "860 sold",
    stockCount: 19,
    images: [
      {
        src: "/images/product-wool-overshirt.jpg",
        alt: "Merino Wool-Blend Overshirt front view",
      },
      {
        src: "/images/promo-atelier-loom.jpg",
        alt: "Atelier Loom tailored seasonal styling",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-wool-overshirt.jpg",
    variants: [
      {
        name: "Size",
        options: [{ label: "S" }, { label: "M" }, { label: "L" }, { label: "XL" }],
      },
      {
        name: "Color",
        options: [{ label: "Charcoal" }, { label: "Olive" }],
      },
    ],
    description:
      "Tailored mid-weight overshirt woven from breathable merino wool blend with horn buttons, twin chest pockets, and structured shoulder seams designed for effortless layering.",
    highlights: [
      "Naturally breathable and odor-resistant wool-blend weave",
      "Twin buttoned chest pockets + discreet side seam pockets",
      "Pre-shrunk tailored silhouette for crisp layering",
    ],
    specifications: [
      { label: "Fabric", value: "60% Merino Wool / 40% Poly" },
      { label: "Fit", value: "Tailored Regular" },
      { label: "Buttons", value: "Natural Corozo" },
      { label: "Care", value: "Cold Gentle / Dry Clean" },
      { label: "Origin", value: "Tailored for Atelier Loom" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: ATELIER_SELLER,
  },
  {
    slug: "opal-sphere-desk-lamp",
    title: "Opal Sphere LED Desk Lamp",
    shortTitle: "Opal Sphere Desk Lamp",
    category: "Home & Living",
    categoryHref: "/#categories",
    price: "৳7,600",
    originalPrice: "৳9,200",
    savings: "৳1,600",
    discountBadge: "-17% OFF",
    rating: "4.8",
    reviewCount: 218,
    soldCount: "940 sold",
    stockCount: 27,
    images: [
      {
        src: "/images/product-desk-lamp.jpg",
        alt: "Opal Sphere LED Desk Lamp",
      },
      {
        src: "/images/promo-lumina-home.jpg",
        alt: "Warm interior ambient lighting",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-desk-lamp.jpg",
    variants: [
      {
        name: "Base Finish",
        options: [{ label: "Matte Black" }, { label: "Brushed Brass" }],
      },
    ],
    description:
      "Minimal architectural desk lamp pairing a hand-blown frosted opal glass globe with a weighted powder-coated steel base and stepless warm LED dimming.",
    highlights: [
      "2700K warm ambient glow with flicker-free eye comfort",
      "Weighted anti-slip base with braided fabric power cord",
      "Touch dimmer integrated neatly along the base",
    ],
    specifications: [
      { label: "Bulb Type", value: "Integrated 8W Warm LED" },
      { label: "Color Temp", value: "2700K Soft Warm" },
      { label: "Shade", value: "Hand-Blown Opal Glass" },
      { label: "Height", value: "42 cm" },
      { label: "Warranty", value: "1 Year Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: VELOCE_DIRECT_SELLER,
  },
  {
    slug: "acetate-polarized-sunglasses",
    title: "Acetate Polarized Sunglasses",
    shortTitle: "Acetate Sunglasses",
    category: "Eyewear",
    categoryHref: "/#categories",
    price: "৳6,800",
    originalPrice: "৳8,400",
    savings: "৳1,600",
    discountBadge: "-19% OFF",
    rating: "4.8",
    reviewCount: 156,
    soldCount: "715 sold",
    stockCount: 22,
    images: [
      {
        src: "/images/product-sunglasses.jpg",
        alt: "Acetate Polarized Sunglasses tortoiseshell",
      },
      {
        src: "/images/products-hd/sunglasses-2.jpg",
        alt: "Minimalist black edition comparison",
      },
      {
        src: "/images/products-hd/sunglasses-1.jpg",
        alt: "Round gold-bridge lens detail",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/product-sunglasses.jpg",
    variants: [
      {
        name: "Frame",
        options: [{ label: "Tortoiseshell" }, { label: "Jet Black" }],
      },
    ],
    description:
      "Hand-polished Italian cellulose acetate frames equipped with CR-39 polarized UV400 lenses and five-barrel stainless steel hinges for all-day glare-free clarity.",
    highlights: [
      "100% UVA/UVB protection with anti-reflective polarized lenses",
      "Hand-finished acetate frame with reinforced metal core wire",
      "Includes hard clamshell case and microfiber cloth",
    ],
    specifications: [
      { label: "Lens", value: "Polarized UV400" },
      { label: "Frame", value: "Cellulose Acetate" },
      { label: "Hinges", value: "5-Barrel Steel" },
      { label: "Bridge", value: "21 mm" },
      { label: "Warranty", value: "6 Months Hinge Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: OPTICHUB_SELLER,
  },
  {
    slug: "apple-macbook-pro-14-inch-space-grey",
    title: "Apple MacBook Pro 14 Inch Space Grey",
    shortTitle: "MacBook Pro 14\"",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳2,15,000",
    originalPrice: "৳2,29,000",
    savings: "৳14,000",
    discountBadge: "-6% OFF",
    rating: "4.9",
    reviewCount: 94,
    soldCount: "180 sold",
    stockCount: 9,
    images: [
      {
        src: "/images/products-hd/macbook-2.jpg",
        alt: "MacBook Pro 14 on dark wood desk",
      },
      {
        src: "/images/products-hd/macbook-1.jpg",
        alt: "MacBook Pro 14 studio white view",
      },
      {
        src: "/images/pdp-headphones-studio.jpg",
        alt: "MacBook Pro 14 minimal desk setup",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/macbook-2.jpg",
    variants: [
      {
        name: "Memory / Storage",
        options: [
          { label: "16GB / 512GB" },
          { label: "16GB / 1TB" },
        ],
      },
    ],
    description:
      "The MacBook Pro 14 Inch in Space Grey delivers pro-grade silicon performance, a vivid Liquid Retina XDR display, studio-quality speakers, and all-day battery life for developers and creators.",
    highlights: [
      "Liquid Retina XDR display with ProMotion up to 120Hz",
      "HDMI, SDXC slot, MagSafe 3, and three Thunderbolt 4 ports",
      "All-day battery efficiency with whisper-quiet thermals",
    ],
    specifications: [
      { label: "Display", value: "14.2\" Liquid Retina XDR" },
      { label: "Chip", value: "Apple M-Series Pro" },
      { label: "Memory", value: "16GB Unified" },
      { label: "Storage", value: "512GB NVMe SSD" },
      { label: "Warranty", value: "1 Year Official Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "nike-air-jordan-1-red-and-black",
    title: "Air Jordan Knit High-Top Sneakers",
    shortTitle: "Air Jordan Knit High-Top",
    category: "Shoes",
    categoryHref: "/#categories",
    price: "৳16,500",
    originalPrice: "৳18,900",
    savings: "৳2,400",
    discountBadge: "-13% OFF",
    rating: "4.8",
    reviewCount: 241,
    soldCount: "690 sold",
    stockCount: 7,
    images: [
      {
        src: "/images/products-hd/sneakers-1.jpg",
        alt: "Air Jordan Knit High-Top grey and gold sneakers",
      },
      {
        src: "/images/products-hd/sneakers-2.jpg",
        alt: "Modern athletic sneakers floating studio view",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/sneakers-1.jpg",
    variants: [
      {
        name: "Size (EU)",
        options: [{ label: "40" }, { label: "41" }, { label: "42" }, { label: "43" }],
      },
    ],
    description:
      "Iconic high-top leather silhouette pairing crisp full-grain overlays, encapsulated Air-Sole cushioning, and grippy rubber pivot-circle outsole for unmistakable street style.",
    highlights: [
      "Full-grain leather upper with perforated toe box",
      "Encapsulated Air cushioning for comfortable everyday wear",
      "Authenticated sealed box with extra black laces",
    ],
    specifications: [
      { label: "Upper", value: "Full-Grain Leather" },
      { label: "Outsole", value: "Solid Rubber Cupsole" },
      { label: "Closure", value: "Lace-Up High Top" },
      { label: "Fit", value: "True to Size" },
      { label: "Authenticity", value: "100% Verified" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: ATELIER_SELLER,
  },
  {
    slug: "brown-leather-belt-watch",
    title: "Chronograph Steel & Gold Wristwatch",
    shortTitle: "Chronograph Gold Watch",
    category: "Watches",
    categoryHref: "/#categories",
    price: "৳9,800",
    originalPrice: "৳11,500",
    savings: "৳1,700",
    discountBadge: "-15% OFF",
    rating: "4.7",
    reviewCount: 163,
    soldCount: "520 sold",
    stockCount: 32,
    images: [
      {
        src: "/images/products-hd/watch-2.jpg",
        alt: "Chronograph steel and gold wristwatch closeup",
      },
      {
        src: "/images/product-titanium-watch.jpg",
        alt: "Everyday timepiece comparison",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/watch-2.jpg",
    variants: [
      {
        name: "Strap Color",
        options: [{ label: "Saddle Brown" }, { label: "Espresso" }],
      },
    ],
    description:
      "Refined dress chronograph paired with a stitched full-grain brown leather strap, warm polished case, and precision multi-dial calendar movement for formal and smart-casual wear.",
    highlights: [
      "Hardened mineral crystal resists daily scratches",
      "Supple stitched genuine leather band with pin buckle",
      "Splash-resistant 3 ATM stainless case back",
    ],
    specifications: [
      { label: "Case Size", value: "40mm" },
      { label: "Movement", value: "Precision Automatic" },
      { label: "Strap", value: "Genuine Leather (20mm)" },
      { label: "Water Resistance", value: "3 ATM" },
      { label: "Warranty", value: "1 Year Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: OPTICHUB_SELLER,
  },
  {
    slug: "calvin-klein-ck-one",
    title: "Dolce & Gabbana The One Gold Edition",
    shortTitle: "The One Gold Fragrance",
    category: "Beauty & Care",
    categoryHref: "/#categories",
    price: "৳5,400",
    originalPrice: "৳6,200",
    savings: "৳800",
    discountBadge: "-13% OFF",
    rating: "4.6",
    reviewCount: 207,
    soldCount: "880 sold",
    stockCount: 29,
    images: [
      {
        src: "/images/products-hd/perfume-2.jpg",
        alt: "Dolce & Gabbana The One Gold Edition bottle",
      },
      {
        src: "/images/products-hd/perfume-1.jpg",
        alt: "Curated designer fragrance collection",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/perfume-2.jpg",
    variants: [
      {
        name: "Volume",
        options: [{ label: "100 ml" }, { label: "200 ml" }],
      },
    ],
    description:
      "Clean, refreshing unisex eau de toilette balancing bright bergamot, crisp green tea, and soft musk — an effortless signature fragrance for warm everyday climates.",
    highlights: [
      "Fresh citrus top notes with warm amber-musk dry down",
      "100% authentic factory-sealed retail packaging",
      "Minimal frosted glass apothecary bottle with atomizer",
    ],
    specifications: [
      { label: "Type", value: "Eau de Toilette (EDT)" },
      { label: "Gender", value: "Unisex" },
      { label: "Volume", value: "100 ml / 200 ml" },
      { label: "Family", value: "Citrus Aromatic" },
      { label: "Origin", value: "Imported Authentic" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: VELOCE_DIRECT_SELLER,
  },
  {
    slug: "blue-women-s-handbag",
    title: "Handcrafted Saddle Leather Messenger Bag",
    shortTitle: "Leather Messenger Bag",
    category: "Bags & Travel",
    categoryHref: "/#categories",
    price: "৳5,900",
    originalPrice: "৳7,200",
    savings: "৳1,300",
    discountBadge: "-18% OFF",
    rating: "4.7",
    reviewCount: 148,
    soldCount: "610 sold",
    stockCount: 76,
    images: [
      {
        src: "/images/products-hd/handbag-1.jpg",
        alt: "Handcrafted saddle leather messenger bag",
      },
      {
        src: "/images/products-hd/handbag-2.jpg",
        alt: "Minimalist chain shoulder bag",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/handbag-1.jpg",
    variants: [
      {
        name: "Color",
        options: [{ label: "Cobalt Blue" }, { label: "Classic Black" }],
      },
    ],
    description:
      "Polished structured tote crafted from supple pebbled faux leather with reinforced rolled handles, detachable shoulder strap, and organized zippered interior compartments.",
    highlights: [
      "Spacious dual compartments fit tablet, wallet, and essentials",
      "Gold-tone hardware with smooth top zipper closure",
      "Detachable adjustable crossbody strap included",
    ],
    specifications: [
      { label: "Material", value: "Pebbled PU Leather" },
      { label: "Dimensions", value: "30 × 23 × 13 cm" },
      { label: "Strap", value: "Handle + Crossbody" },
      { label: "Hardware", value: "Brushed Gold Tone" },
      { label: "Care", value: "Wipe with Soft Dry Cloth" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: KINETIX_SELLER,
  },
  {
    slug: "amazon-echo-plus",
    title: "Walnut Smart Home Speaker",
    shortTitle: "Smart Home Speaker",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳11,200",
    originalPrice: "৳12,800",
    savings: "৳1,600",
    discountBadge: "-12% OFF",
    rating: "4.9",
    reviewCount: 312,
    soldCount: "1,140 sold",
    stockCount: 61,
    images: [
      {
        src: "/images/products-hd/speaker-1.jpg",
        alt: "Walnut wood smart home speaker",
      },
      {
        src: "/images/products-hd/speaker-2.jpg",
        alt: "Matte black studio audio headphones",
      },
      {
        src: "/images/pdp-headphones-studio.jpg",
        alt: "Smart desk environment",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/speaker-1.jpg",
    variants: [
      {
        name: "Color",
        options: [{ label: "Charcoal" }, { label: "Heather Gray" }],
      },
    ],
    description:
      "360-degree room-filling smart speaker featuring Dolby-tuned neodymium woofer, far-field voice recognition, and integrated smart-home hub for effortless lighting and music control.",
    highlights: [
      "Rich 360° sound with dedicated woofer and tweeter",
      "Built-in Zigbee smart home hub + temperature sensor",
      "Far-field microphones hear voice commands across the room",
    ],
    specifications: [
      { label: "Audio", value: "360° Dolby Tuned" },
      { label: "Connectivity", value: "Wi-Fi / Bluetooth / 3.5mm" },
      { label: "Smart Hub", value: "Built-in Zigbee" },
      { label: "Power", value: "Included Adapter" },
      { label: "Warranty", value: "1 Year Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "black-sun-glasses",
    title: "Minimalist Black Acetate Sunglasses",
    shortTitle: "Black Acetate Sunglasses",
    category: "Eyewear",
    categoryHref: "/#categories",
    price: "৳3,200",
    originalPrice: "৳3,900",
    savings: "৳700",
    discountBadge: "-18% OFF",
    rating: "4.6",
    reviewCount: 118,
    soldCount: "790 sold",
    stockCount: 60,
    images: [
      {
        src: "/images/products-hd/sunglasses-2.jpg",
        alt: "Minimalist black acetate sunglasses studio view",
      },
      {
        src: "/images/products-hd/sunglasses-1.jpg",
        alt: "Round mirrored gold-bridge sunglasses",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/sunglasses-2.jpg",
    variants: [
      {
        name: "Lens Tint",
        options: [{ label: "Smoke Black" }, { label: "G-15 Green" }],
      },
    ],
    description:
      "Lightweight everyday sunglasses featuring timeless rectangular geometry, scratch-resistant tinted UV400 lenses, and ergonomic temple tips for comfortable sunny-day commutes.",
    highlights: [
      "UV400 protective glare-reducing lenses",
      "Lightweight durable frame built for all-day comfort",
      "Ships in protective pouch with cleaning cloth",
    ],
    specifications: [
      { label: "UV Rating", value: "UV400 Protection" },
      { label: "Frame Shape", value: "Classic Wayfarer" },
      { label: "Fit", value: "Universal Medium" },
      { label: "Weight", value: "28g" },
      { label: "Included", value: "Pouch + Cloth" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: OPTICHUB_SELLER,
  },
  {
    slug: "iphone-5s",
    title: "Silver Smartphone & Wireless Earbuds",
    shortTitle: "Smartphone & Earbuds",
    category: "Electronics",
    categoryHref: "/#categories",
    price: "৳18,500",
    originalPrice: "৳21,200",
    savings: "৳2,700",
    discountBadge: "-13% OFF",
    rating: "4.4",
    reviewCount: 86,
    soldCount: "340 sold",
    stockCount: 25,
    images: [
      {
        src: "/images/products-hd/phone-1.jpg",
        alt: "Silver smartphone paired with wireless earbuds",
      },
      {
        src: "/images/products-hd/macbook-2.jpg",
        alt: "Minimalist mobile workspace setup",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/phone-1.jpg",
    variants: [
      {
        name: "Storage",
        options: [{ label: "16GB" }, { label: "32GB" }],
      },
    ],
    description:
      "Compact aluminum smartphone with crisp 4-inch Retina display, Touch ID fingerprint security, and reliable everyday call, messaging, and media capabilities.",
    highlights: [
      "Anodized aluminum unibody with chamfered diamond edges",
      "Touch ID fingerprint sensor integrated into Home button",
      "Quality-tested and verified by seller before dispatch",
    ],
    specifications: [
      { label: "Display", value: "4.0\" Retina" },
      { label: "Security", value: "Touch ID" },
      { label: "Camera", value: "8MP Rear" },
      { label: "Build", value: "Aluminum & Glass" },
      { label: "Warranty", value: "6 Months Seller Warranty" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: NORDIC_AUDIO_SELLER,
  },
  {
    slug: "essence-mascara-lash-princess",
    title: "The Ordinary Botanical Skincare Set",
    shortTitle: "Botanical Skincare Set",
    category: "Beauty & Care",
    categoryHref: "/#categories",
    price: "৳2,450",
    originalPrice: "৳2,890",
    savings: "৳440",
    discountBadge: "-15% OFF",
    rating: "4.8",
    reviewCount: 412,
    soldCount: "2,100 sold",
    stockCount: 99,
    images: [
      {
        src: "/images/products-hd/beauty-2.jpg",
        alt: "The Ordinary minimalist skincare bottles",
      },
      {
        src: "/images/products-hd/beauty-1.jpg",
        alt: "Luxury cream and serum skincare collection",
      },
    ],
    videoUrl: "/videos/product-demo.mp4",
    videoPoster: "/images/products-hd/beauty-2.jpg",
    variants: [
      {
        name: "Shade",
        options: [{ label: "False Lash Black" }],
      },
    ],
    description:
      "Award-winning sculpted volume mascara featuring a conic fiber brush that lifts, lengthens, and separates every lash without clumping or flaking throughout the day.",
    highlights: [
      "Dramatic false-lash volume and clean length in two coats",
      "Cruelty-free, paraben-free, ophthalmologist tested",
      "Smudge-resistant long-wear formula",
    ],
    specifications: [
      { label: "Finish", value: "Sculpted Volume" },
      { label: "Color", value: "Rich Black" },
      { label: "Net Weight", value: "12 ml" },
      { label: "Formula", value: "Cruelty-Free" },
      { label: "Origin", value: "Made in EU" },
    ],
    ratingBreakdown: DEFAULT_BREAKDOWN,
    reviews: DEFAULT_REVIEWS,
    seller: VELOCE_DIRECT_SELLER,
  },
];

export function getProductBySlug(slug: string): ProductDetail | undefined {
  return PRODUCTS_CATALOG.find((product) => product.slug === slug);
}

export function getRelatedProducts(slug: string, limit = 4): ProductDetail[] {
  const current = getProductBySlug(slug);
  const others = PRODUCTS_CATALOG.filter((product) => product.slug !== slug);
  if (!current) return others.slice(0, limit);

  const sameSellerOrCategory = others.filter(
    (p) => p.seller.name === current.seller.name || p.category === current.category
  );
  const fallback = others.filter((p) => !sameSellerOrCategory.includes(p));
  return [...sameSellerOrCategory, ...fallback].slice(0, limit);
}
