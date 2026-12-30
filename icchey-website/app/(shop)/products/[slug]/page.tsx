import { Suspense } from "react";
import type { Metadata } from "next";
import { DynamicProductPageClient } from "@/components/product/DynamicProductPageClient";
import { Container } from "@/components/ui/Container";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const readable = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

  return {
    title: readable,
    description: `View details, price, variants, and availability for ${readable}.`,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  return (
    <Container className="flex flex-col gap-8 py-6 md:gap-10 md:py-8">
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="aspect-square w-full animate-pulse border border-border bg-surface-subtle" />
            <div className="h-[380px] animate-pulse border border-border bg-surface-subtle" />
          </div>
        }
      >
        <DynamicProductPageClient slug={slug} />
      </Suspense>
    </Container>
  );
}
