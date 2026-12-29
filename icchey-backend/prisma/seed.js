/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const SEED_CATEGORIES = [
  {
    name: "Fashion · T-Shirt & Apparel",
    slug: "t-shirt",
    colorKey: "coral",
    sortOrder: 1,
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
        options: [
          "100% Cotton",
          "Cotton Blend",
          "Merino Wool",
          "Linen",
          "Polyester",
        ],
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
    name: "Electronics · Mobile Phone",
    slug: "mobile",
    colorKey: "blue",
    sortOrder: 2,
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
        placeholder: 'e.g. 6.7" AMOLED 120Hz',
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
        options: [
          "No Warranty",
          "6 Months",
          "1 Year Official",
          "2 Years Official",
        ],
      },
    ],
  },
  {
    name: "Electronics · Audio & Gadgets",
    slug: "gadget",
    colorKey: "teal",
    sortOrder: 3,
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
        options: [
          "Bluetooth 5.3",
          "USB-C Wired",
          "Wireless 2.4GHz",
          "Bluetooth + Wired",
        ],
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
        options: [
          "No Warranty",
          "6 Months",
          "1 Year Seller Warranty",
          "2 Years Warranty",
        ],
      },
    ],
  },
  {
    name: "Beauty · Perfume & Care",
    slug: "beauty",
    colorKey: "rose",
    sortOrder: 4,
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
        options: [
          "Eau de Parfum",
          "Eau de Toilette",
          "Serum",
          "Moisturizer",
          "Cleanser",
        ],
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
    name: "Home & Living",
    slug: "home",
    colorKey: "sage",
    sortOrder: 5,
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

async function main() {
  for (const cat of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        ...cat,
        isActive: true,
      },
    });
  }
  console.log(`Seeded ${SEED_CATEGORIES.length} categories successfully.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
