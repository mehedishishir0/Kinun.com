"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthContext";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductInfoCard } from "@/components/product/ProductInfoCard";
import { SellerChatWidget } from "@/components/product/SellerChatWidget";
import { SellerInfoCard } from "@/components/product/SellerInfoCard";
import type { ProductDetail } from "@/types/marketplace";

interface ProductDetailClientProps {
  product: ProductDetail;
}

export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isChatOpen, setIsChatOpen] = useState(false);

  const handleOpenChat = () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    setIsChatOpen(true);
  };

  const handleToggleChat = () => {
    if (!isChatOpen && !user) {
      router.push(`/login?next=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    setIsChatOpen((prev) => !prev);
  };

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
          <SellerInfoCard seller={product.seller} onOpenChat={handleOpenChat} />
        </div>
      </section>

      <SellerChatWidget
        key={product.slug}
        seller={product.seller}
        productRef={{
          id: product.id,
          slug: product.slug,
          title: product.title,
          image: product.images[0]?.src ?? null,
          price: product.price,
          originalPrice:
            product.originalPrice && product.originalPrice !== product.price
              ? product.originalPrice
              : null,
        }}
        isOpen={isChatOpen}
        onToggle={handleToggleChat}
      />
    </>
  );
}
