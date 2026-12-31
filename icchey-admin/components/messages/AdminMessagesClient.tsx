"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SupportQueueClient } from "@/components/messages/SupportQueueClient";

function AdminSellerChatInner() {
  const searchParams = useSearchParams();
  const subscriptionId = searchParams.get("subscriptionId") ?? undefined;
  const storeId = searchParams.get("storeId") ?? undefined;

  return (
    <SupportQueueClient
      type="SELLER"
      title="Seller Chat"
      emptyLabel="No seller support requests yet"
      initialSubscriptionId={subscriptionId}
      initialStoreId={storeId}
    />
  );
}

export function AdminMessagesClient() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[320px] items-center justify-center border border-border bg-surface text-[13px] text-on-surface-muted shadow-card">
          Loading seller chat...
        </div>
      }
    >
      <AdminSellerChatInner />
    </Suspense>
  );
}
