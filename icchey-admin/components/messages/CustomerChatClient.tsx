"use client";

import { SupportQueueClient } from "@/components/messages/SupportQueueClient";

export function CustomerChatClient() {
  return (
    <SupportQueueClient
      type="CUSTOMER"
      title="Customer Chat"
      emptyLabel="No customer support requests yet"
    />
  );
}
