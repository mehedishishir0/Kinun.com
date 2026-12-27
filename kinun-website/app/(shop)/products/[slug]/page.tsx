import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductBreadcrumb } from "@/components/product/ProductBreadcrumb";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { ProductReviews } from "@/components/product/ProductReviews";
import { ProductSpecifications } from "@/components/product/ProductSpecifications";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { Container } from "@/components/ui/Container";
import {
  getProductBySlug,
  getRelatedProducts,
  PRODUCTS_CATALOG,
} from "@/data/products";
import { SITE_CONFIG } from "@/data/site";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

function parsePriceNumber(formatted: string): number {
  const digits = formatted.replace(/[^\d.]/g, "");
  return Number(digits) || 0;
}

export function generateStaticParams() {
  return PRODUCTS_CATALOG.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  const productUrl = `/products/${product.slug}`;
  const primaryImage = product.images[0]?.src ?? "/og-image.png";

  return {
    title: product.title,
    description: product.description,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      type: "website",
      url: `${SITE_CONFIG.url}${productUrl}`,
      siteName: SITE_CONFIG.name,
      title: `${product.title} — ${SITE_CONFIG.name}`,
      description: product.description,
      images: [
        {
          url: primaryImage,
          alt: product.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.title} — ${SITE_CONFIG.name}`,
      description: product.description,
      images: [primaryImage],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = getRelatedProducts(slug, 4);
  const productUrl = `${SITE_CONFIG.url}/products/${product.slug}`;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: product.title,
        description: product.description,
        image: product.images.map((img) => `${SITE_CONFIG.url}${img.src}`),
        sku: product.slug,
        brand: {
          "@type": "Brand",
          name: product.seller.name.replace(" Official", ""),
        },
        offers: {
          "@type": "Offer",
          url: productUrl,
          priceCurrency: SITE_CONFIG.currency,
          price: parsePriceNumber(product.price),
          availability:
            product.stockCount > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          seller: {
            "@type": "Organization",
            name: product.seller.name,
          },
        },
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: product.rating,
          reviewCount: product.reviewCount,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_CONFIG.url,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: product.category,
            item: `${SITE_CONFIG.url}${product.categoryHref}`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: product.shortTitle,
            item: productUrl,
          },
        ],
      },
    ],
  };

  return (
    <Container className="flex flex-col gap-8 py-6 md:gap-10 md:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd),
        }}
      />

      <ProductBreadcrumb
        category={product.category}
        categoryHref={product.categoryHref}
        productTitle={product.shortTitle}
      />

      <ProductDetailClient product={product} />

      <ProductSpecifications
        description={product.description}
        highlights={product.highlights}
        specifications={product.specifications}
      />

      <ProductReviews
        rating={product.rating}
        reviewCount={product.reviewCount}
        ratingBreakdown={product.ratingBreakdown}
        reviews={product.reviews}
      />

      <RelatedProducts
        sellerName={product.seller.name.replace(" Official", "")}
        products={relatedProducts}
      />
    </Container>
  );
}
