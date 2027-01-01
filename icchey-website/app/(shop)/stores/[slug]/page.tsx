import { Suspense } from "react";
import type { Metadata } from "next";
import { StorefrontClient } from "@/components/store/StorefrontClient";
import { Container } from "@/components/ui/Container";

interface StorePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: StorePageProps): Promise<Metadata> {
  const { slug } = await params;
  const readable = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

  return {
    title: `${readable} — Store`,
    description: `Browse verified products and details from ${readable} on Icchey.`,
    alternates: {
      canonical: `/stores/${slug}`,
    },
    openGraph: {
      title: `${readable} | Icchey`,
      description: `Shop directly from ${readable} on Icchey — verified sellers across Bangladesh.`,
      url: `/stores/${slug}`,
      type: "website",
    },
  };
}

export default async function StorePage({ params }: StorePageProps) {
  const { slug } = await params;

  return (
    <Container className="py-6 md:py-8">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse border border-border bg-surface-subtle" />
        }
      >
        <StorefrontClient slug={slug} />
      </Suspense>
    </Container>
  );
}
