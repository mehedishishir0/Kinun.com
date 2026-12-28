"use client";

import { useState } from "react";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductInfoCard } from "@/components/product/ProductInfoCard";
import { SellerChatWidget } from "@/components/product/SellerChatWidget";
import { SellerInfoCard } from "@/components/product/SellerInfoCard";
import type { ProductDetail } from "@/types/marketplace";

interface ProductDetailClientProps {
  product: ProductDetail;
}

export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const [isChatOpen, setIsChatOpen] = useState(false);

  return (
    <>
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ProductGallery
          images={product.images}
          videoUrl={product.videoUrl}
          videoPoster={product.videoPoster}
          discountBadge={product.discountBadge}
          productTitle={product.title}
        />

        <div className="flex flex-col gap-5">
          <ProductInfoCard product={product} />
          <SellerInfoCard
            seller={product.seller}
            onOpenChat={() => setIsChatOpen(true)}
          />
        </div>
      </section>

      <SellerChatWidget
        seller={product.seller}
        productTitle={product.shortTitle}
        isOpen={isChatOpen}
        onToggle={() => setIsChatOpen((prev) => !prev)}
      />
    </>
  );
}
