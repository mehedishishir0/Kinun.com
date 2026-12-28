import type { CategorySchema, SellerProduct } from "@/types/seller";

/**
 * Static category attribute schema simulating what Admin will manage.
 * Replacing this with GET /api/categories/:id/attributes requires zero UI changes.
 */
export const CATEGORY_SCHEMAS: CategorySchema[] = [
  {
    id: "t-shirt",
    name: "Fashion · T-Shirt & Apparel",
    variantAttributes: [
      {
        key: "Color",
        label: "Color",
        presets: ["Black", "White", "Navy", "Olive", "Charcoal", "Sand"],
        allowCustom: true,
      },
      {
        key: "Size",
        label: "Size",
        presets: ["XS", "S", "M", "L", "XL", "XXL"],
        allowCustom: false,
      },
    ],
    specAttributes: [
      {
        key: "fabric",
        label: "Fabric",
        type: "select",
        options: ["100% Cotton", "Cotton Blend", "Merino Wool", "Linen", "Polyester"],
      },
      {
        key: "fit",
        label: "Fit",
        type: "select",
        options: ["Regular Fit", "Slim Fit", "Oversized", "Tailored Fit"],
      },
      {
        key: "care",
        label: "Wash Care",
        type: "text",
        placeholder: "e.g. Cold gentle wash",
      },
    ],
  },
  {
    id: "mobile",
    name: "Electronics · Mobile Phone",
    variantAttributes: [
      {
        key: "Color",
        label: "Color",
        presets: ["Black", "Silver", "Titanium", "Gold", "Blue"],
        allowCustom: true,
      },
      {
        key: "Storage",
        label: "RAM / Storage",
        presets: ["4/64GB", "6/128GB", "8/128GB", "8/256GB", "12/512GB"],
        allowCustom: true,
      },
    ],
    specAttributes: [
      {
        key: "display",
        label: "Display",
        type: "text",
        placeholder: "e.g. 6.7\" AMOLED 120Hz",
      },
      {
        key: "battery",
        label: "Battery",
        type: "text",
        placeholder: "e.g. 5000mAh",
      },
      {
        key: "warranty",
        label: "Warranty",
        type: "select",
        options: ["No Warranty", "6 Months", "1 Year Official", "2 Years Official"],
      },
    ],
  },
  {
    id: "gadget",
    name: "Electronics · Audio & Gadgets",
    variantAttributes: [
      {
        key: "Color",
        label: "Color",
        presets: ["Obsidian", "Silver", "Deep Navy", "Charcoal"],
        allowCustom: true,
      },
      {
        key: "Edition",
        label: "Edition",
        presets: ["Standard", "Pro Bundle", "With Hard Case"],
        allowCustom: true,
      },
    ],
    specAttributes: [
      {
        key: "connectivity",
        label: "Connectivity",
        type: "select",
        options: ["Bluetooth 5.3", "USB-C Wired", "Wireless 2.4GHz", "Bluetooth + Wired"],
      },
      {
        key: "batteryLife",
        label: "Battery Life",
        type: "text",
        placeholder: "e.g. 45 Hours",
      },
      {
        key: "warranty",
        label: "Warranty",
        type: "select",
        options: ["No Warranty", "6 Months", "1 Year Seller Warranty", "2 Years Warranty"],
      },
    ],
  },
  {
    id: "beauty",
    name: "Beauty · Perfume & Care",
    variantAttributes: [
      {
        key: "Volume",
        label: "Volume",
        presets: ["30 ml", "50 ml", "100 ml", "200 ml"],
        allowCustom: true,
      },
    ],
    specAttributes: [
      {
        key: "type",
        label: "Type",
        type: "select",
        options: ["Eau de Parfum", "Eau de Toilette", "Serum", "Moisturizer", "Cleanser"],
      },
      {
        key: "origin",
        label: "Origin",
        type: "text",
        placeholder: "e.g. France / EU",
      },
      {
        key: "expiry",
        label: "Shelf Life",
        type: "text",
        placeholder: "e.g. 36 Months",
      },
    ],
  },
  {
    id: "home",
    name: "Home & Living",
    variantAttributes: [
      {
        key: "Finish",
        label: "Finish / Color",
        presets: ["Matte Black", "Brushed Brass", "Walnut", "Ivory"],
        allowCustom: true,
      },
    ],
    specAttributes: [
      {
        key: "material",
        label: "Material",
        type: "text",
        placeholder: "e.g. Steel & Opal Glass",
      },
      {
        key: "dimensions",
        label: "Dimensions",
        type: "text",
        placeholder: "e.g. 42 × 22 cm",
      },
      {
        key: "warranty",
        label: "Warranty",
        type: "select",
        options: ["No Warranty", "6 Months", "1 Year Seller Warranty"],
      },
    ],
  },
];

export const INITIAL_SELLER_PRODUCTS: SellerProduct[] = [
  {
    id: "prod-1",
    title: "Studio Wireless ANC Headphones",
    brand: "Nordic Audio",
    categoryId: "gadget",
    categoryName: "Electronics · Audio & Gadgets",
    description:
      "Hybrid active noise cancelling wireless headphones with 45-hour battery life.",
    images: [],
    specs: {
      connectivity: "Bluetooth + Wired",
      batteryLife: "45 Hours",
      warranty: "2 Years Warranty",
    },
    hasVariants: true,
    variantOptions: {
      Color: ["Obsidian", "Silver"],
      Edition: ["Standard", "With Hard Case"],
    },
    variants: [
      { id: "v-1", attrs: { Color: "Obsidian", Edition: "Standard" }, price: 17900, stock: 14, sku: "NA-ANC-OBS-S" },
      { id: "v-2", attrs: { Color: "Obsidian", Edition: "With Hard Case" }, price: 19400, stock: 8, sku: "NA-ANC-OBS-C" },
      { id: "v-3", attrs: { Color: "Silver", Edition: "Standard" }, price: 17900, stock: 10, sku: "NA-ANC-SLV-S" },
      { id: "v-4", attrs: { Color: "Silver", Edition: "With Hard Case" }, price: 19400, stock: 0, sku: "NA-ANC-SLV-C" },
    ],
    status: "Active",
    updatedAt: "Dec 24, 2026",
  },
  {
    id: "prod-2",
    title: "Merino Wool-Blend Overshirt",
    brand: "Atelier Loom",
    categoryId: "t-shirt",
    categoryName: "Fashion · T-Shirt & Apparel",
    description: "Tailored mid-weight overshirt with horn buttons.",
    images: [],
    specs: {
      fabric: "Merino Wool",
      fit: "Tailored Fit",
      care: "Cold gentle wash",
    },
    hasVariants: true,
    variantOptions: {
      Color: ["Charcoal", "Olive"],
      Size: ["M", "L", "XL"],
    },
    variants: [
      { id: "v-5", attrs: { Color: "Charcoal", Size: "M" }, price: 13800, stock: 6, sku: "AL-OV-CHR-M" },
      { id: "v-6", attrs: { Color: "Charcoal", Size: "L" }, price: 13800, stock: 9, sku: "AL-OV-CHR-L" },
      { id: "v-7", attrs: { Color: "Charcoal", Size: "XL" }, price: 13800, stock: 4, sku: "AL-OV-CHR-XL" },
      { id: "v-8", attrs: { Color: "Olive", Size: "M" }, price: 13800, stock: 5, sku: "AL-OV-OLV-M" },
    ],
    status: "Active",
    updatedAt: "Dec 22, 2026",
  },
  {
    id: "prod-3",
    title: "Titanium Smartphone Pro",
    brand: "Apex Mobile",
    categoryId: "mobile",
    categoryName: "Electronics · Mobile Phone",
    description: "Aerospace-grade titanium smartphone with OLED display.",
    images: [],
    specs: {
      display: "6.7\" AMOLED 120Hz",
      battery: "5000mAh",
      warranty: "1 Year Official",
    },
    hasVariants: true,
    variantOptions: {
      Color: ["Titanium", "Black"],
      Storage: ["8/128GB", "8/256GB"],
    },
    variants: [
      { id: "v-9", attrs: { Color: "Titanium", Storage: "8/128GB" }, price: 68500, stock: 3, sku: "AP-PRO-TI-128" },
      { id: "v-10", attrs: { Color: "Titanium", Storage: "8/256GB" }, price: 76500, stock: 2, sku: "AP-PRO-TI-256" },
      { id: "v-11", attrs: { Color: "Black", Storage: "8/128GB" }, price: 68500, stock: 0, sku: "AP-PRO-BK-128" },
    ],
    status: "Active",
    updatedAt: "Dec 20, 2026",
  },
  {
    id: "prod-4",
    title: "Opal Sphere LED Desk Lamp",
    brand: "Lumina Home",
    categoryId: "home",
    categoryName: "Home & Living",
    description: "Hand-blown frosted opal glass lamp with warm dimmer.",
    images: [],
    specs: {
      material: "Steel & Opal Glass",
      dimensions: "42 × 22 cm",
      warranty: "1 Year Seller Warranty",
    },
    hasVariants: true,
    variantOptions: { Finish: ["Matte Black", "Brushed Brass"] },
    variants: [
      { id: "v-12", attrs: { Finish: "Matte Black" }, price: 7600, stock: 12, sku: "LH-OP-BLK" },
      { id: "v-13", attrs: { Finish: "Brushed Brass" }, price: 8200, stock: 7, sku: "LH-OP-BRS" },
    ],
    status: "Draft",
    updatedAt: "Dec 18, 2026",
  },
  {
    id: "prod-5",
    title: "The One Gold Edition",
    brand: "Botanics Lab",
    categoryId: "beauty",
    categoryName: "Beauty · Perfume & Care",
    description: "Warm amber citrus fragrance in sealed retail box.",
    images: [],
    specs: {
      type: "Eau de Parfum",
      origin: "Italy",
      expiry: "36 Months",
    },
    hasVariants: true,
    variantOptions: { Volume: ["50 ml", "100 ml"] },
    variants: [
      { id: "v-14", attrs: { Volume: "50 ml" }, price: 4200, stock: 0, sku: "BL-ONE-50" },
      { id: "v-15", attrs: { Volume: "100 ml" }, price: 5400, stock: 0, sku: "BL-ONE-100" },
    ],
    status: "Active",
    updatedAt: "Dec 15, 2026",
  },
];
