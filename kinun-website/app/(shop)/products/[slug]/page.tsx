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

interface ProductPageProps {
  params: Promise<{ slug: string }>;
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
    return { title: "Product Not Found — Veloce Market" };
  }
  return {
    title: `${product.title} — Veloce Market`,
    description: product.description,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = getRelatedProducts(slug, 4);

  return (
    <Container className="flex flex-col gap-8 py-6 md:gap-10 md:py-8">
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
