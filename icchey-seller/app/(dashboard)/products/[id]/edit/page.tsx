import { Suspense } from "react";
import type { Metadata } from "next";
import { EditProductClient } from "@/components/products/EditProductClient";

export const metadata: Metadata = {
  title: "Edit Product — Icchey Seller",
};

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: EditProductPageProps) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="border border-border bg-surface p-10 text-center text-[13px] text-on-surface-muted shadow-card">
          Loading product...
        </div>
      }
    >
      <EditProductClient productId={id} />
    </Suspense>
  );
}
