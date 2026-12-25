"use client";

import { useState, type FormEvent } from "react";
import { ChevronDown, MessageSquare, Paperclip, Send } from "lucide-react";
import type { SellerInfo } from "@/types/marketplace";

interface ChatMessage {
  id: string;
  sender: "seller" | "buyer";
  text: string;
  meta: string;
}

interface SellerChatWidgetProps {
  seller: SellerInfo;
  productTitle: string;
  isOpen: boolean;
  onToggle: () => void;
}

export function SellerChatWidget({
  seller,
  productTitle,
  isOpen,
  onToggle,
}: SellerChatWidgetProps) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "m-1",
      sender: "seller",
      text: `Hi! Welcome to ${seller.name}. Let us know if you have questions about the ${productTitle}.`,
      meta: "10:14 AM",
    },
    {
      id: "m-2",
      sender: "buyer",
      text: "Is this item ready for same-day delivery in Dhaka?",
      meta: "10:15 AM · Read",
    },
  ]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${prev.length + 1}`,
        sender: "buyer",
        text: trimmed,
        meta: "Just now",
      },
    ]);
    setDraft("");
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={`Open chat with ${seller.name}`}
        className="fixed bottom-4 right-4 z-40 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-[13px] font-semibold text-on-primary shadow-card-hover transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span>Chat with Seller</span>
      </button>
    );
  }

  return (
    <aside
      aria-label={`Direct chat with ${seller.name}`}
      className="fixed bottom-4 right-4 z-40 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card-hover"
    >
      <div className="flex items-center justify-between gap-3 bg-primary px-4 py-3 text-on-primary">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-[13px] font-semibold text-primary">
            {seller.initials}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-primary bg-success" />
          </span>
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold leading-5">
              {seller.name}
            </span>
            <span className="text-[11px] leading-4 text-on-primary/80">
              Online &middot; Replies in {seller.replyTime}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-label="Minimize seller chat"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-on-primary/80 transition-colors hover:bg-primary-hover hover:text-on-primary"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex max-h-[260px] flex-col gap-3 overflow-y-auto bg-background p-3.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1 ${
              msg.sender === "buyer" ? "items-end" : "items-start"
            }`}
          >
            <p
              className={`max-w-[85%] rounded-lg px-3 py-2 text-[13px] leading-[18px] ${
                msg.sender === "buyer"
                  ? "bg-primary text-on-primary"
                  : "border border-border bg-surface text-on-surface"
              }`}
            >
              {msg.text}
            </p>
            <span className="text-[11px] leading-3 text-on-surface-muted">
              {msg.meta}
            </span>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 border-t border-border bg-surface p-2"
      >
        <button
          type="button"
          aria-label="Attach image"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
        >
          <Paperclip className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message seller..."
          aria-label="Message seller"
          className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-primary text-on-primary transition-colors hover:bg-primary-hover"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}
