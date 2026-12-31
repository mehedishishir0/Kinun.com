"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronDown,
  ExternalLink,
  Loader2,
  MessageSquare,
  Package,
  Send,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { formatTaka } from "@/components/cart/CartContext";
import { ApiError, apiRequest } from "@/lib/api";
import { getCustomerChatSocket } from "@/lib/chat-socket";
import type { SellerInfo } from "@/types/marketplace";

interface ChatProductRefData {
  id?: string;
  slug: string;
  title: string;
  image: string | null;
  price: number;
  originalPrice: number;
}

interface ApiChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: "CUSTOMER" | "SELLER" | "ADMIN" | "SUPPORT";
  body: string;
  product: ChatProductRefData | null;
  readAt: string | null;
  createdAt: string;
}

interface ProductRefPreview {
  id?: string;
  slug: string;
  title: string;
  image: string | null;
  price: string;
  originalPrice?: string | null;
}

interface SellerChatWidgetProps {
  seller: SellerInfo;
  productRef: ProductRefPreview;
  isOpen: boolean;
  onToggle: () => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function TypingBubble({ label }: { label: string }) {
  return (
    <div className="flex items-start gap-1">
      <div
        role="status"
        aria-label={label}
        className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-2 text-[12px] text-on-surface-muted"
      >
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.25s]" />
          <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.12s]" />
          <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted" />
        </span>
        <span>{label}</span>
      </div>
    </div>
  );
}

export function SellerChatWidget({
  seller,
  productRef,
  isOpen,
  onToggle,
}: SellerChatWidgetProps) {
  const { user } = useAuth();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ApiChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isSellerTyping, setIsSellerTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [attachedProduct, setAttachedProduct] =
    useState<ProductRefPreview | null>(productRef);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const typingStopTimerRef = useRef<number | null>(null);
  const remoteTypingTimerRef = useRef<number | null>(null);
  const isTypingEmittedRef = useRef(false);

  const scrollToBottom = useCallback(() => {
    window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 40);
  }, []);

  const emitTyping = useCallback(
    (typing: boolean) => {
      if (!conversationId || !user) return;
      if (isTypingEmittedRef.current === typing) return;
      isTypingEmittedRef.current = typing;
      const socket = getCustomerChatSocket();
      socket.emit("chat:typing", { conversationId, isTyping: typing });
    },
    [conversationId, user]
  );

  // Open or create conversation when widget opens
  useEffect(() => {
    if (!isOpen || !user || (!seller.storeId && !seller.slug)) return;
    let active = true;

    (async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{
          conversation: { id: string };
          messages: ApiChatMessage[];
        }>("/chat/conversations", {
          method: "POST",
          body: JSON.stringify({
            ...(seller.storeId ? { storeId: seller.storeId } : {}),
            ...(seller.slug ? { storeSlug: seller.slug } : {}),
          }),
        });
        if (!active) return;

        const list = res.messages ?? [];
        seenIdsRef.current = new Set(list.map((m) => m.id));
        setConversationId(res.conversation.id);
        setMessages(list);
        scrollToBottom();
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not start chat with seller."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isOpen, user, seller.storeId, seller.slug, scrollToBottom]);

  // Real-time Socket.IO subscription (instant messages, typing indicator, read receipts)
  useEffect(() => {
    if (!isOpen || !conversationId || !user) return;

    const socket = getCustomerChatSocket();

    const joinRoom = () => {
      socket.emit("conversation:join", { conversationId });
    };

    if (socket.connected) joinRoom();
    socket.on("connect", joinRoom);

    const onMessage = (payload: {
      conversationId: string;
      message: ApiChatMessage;
    }) => {
      if (payload.conversationId !== conversationId) return;
      const incoming = payload.message;
      if (seenIdsRef.current.has(incoming.id)) return;
      seenIdsRef.current.add(incoming.id);
      setMessages((prev) => [...prev, incoming]);
      if (incoming.senderRole === "SELLER") {
        setIsSellerTyping(false);
        // Mark newly received seller message as read immediately
        void apiRequest(`/chat/conversations/${conversationId}/messages`, {
          method: "GET",
        }).catch(() => undefined);
      }
      scrollToBottom();
    };

    const onTyping = (payload: {
      conversationId: string;
      senderRole: string;
      isTyping: boolean;
    }) => {
      if (
        payload.conversationId !== conversationId ||
        payload.senderRole !== "SELLER"
      ) {
        return;
      }
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
      setIsSellerTyping(payload.isTyping);
      if (payload.isTyping) {
        scrollToBottom();
        remoteTypingTimerRef.current = window.setTimeout(() => {
          setIsSellerTyping(false);
          remoteTypingTimerRef.current = null;
        }, 3500);
      }
    };

    const onRead = (payload: {
      conversationId: string;
      readerRole: string;
      readAt: string;
    }) => {
      if (
        payload.conversationId !== conversationId ||
        payload.readerRole !== "SELLER"
      ) {
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.senderRole === "CUSTOMER" && !m.readAt
            ? { ...m, readAt: payload.readAt }
            : m
        )
      );
    };

    socket.on("chat:message", onMessage);
    socket.on("chat:typing", onTyping);
    socket.on("chat:read", onRead);

    return () => {
      socket.emit("chat:typing", { conversationId, isTyping: false });
      isTypingEmittedRef.current = false;
      socket.emit("conversation:leave", { conversationId });
      socket.off("connect", joinRoom);
      socket.off("chat:message", onMessage);
      socket.off("chat:typing", onTyping);
      socket.off("chat:read", onRead);
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
      if (typingStopTimerRef.current !== null) {
        window.clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
    };
  }, [isOpen, conversationId, user, scrollToBottom]);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!value.trim()) {
      if (typingStopTimerRef.current !== null) {
        window.clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      emitTyping(false);
      return;
    }

    emitTyping(true);
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      emitTyping(false);
      typingStopTimerRef.current = null;
    }, 1600);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !conversationId || isSending) return;

    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    emitTyping(false);

    setIsSending(true);
    setError(null);
    const refToSend = attachedProduct;

    try {
      const res = await apiRequest<{ message: ApiChatMessage }>(
        `/chat/conversations/${conversationId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            body: trimmed,
            ...(refToSend?.id ? { productId: refToSend.id } : {}),
            ...(refToSend?.slug ? { productSlug: refToSend.slug } : {}),
          }),
        }
      );

      const created = res.message;
      if (!seenIdsRef.current.has(created.id)) {
        seenIdsRef.current.add(created.id);
        setMessages((prev) => [...prev, created]);
      }
      setDraft("");
      setAttachedProduct(null);
      scrollToBottom();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not send message."
      );
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={`Open chat with ${seller.name}`}
        className="fixed bottom-4 right-4 z-40 inline-flex cursor-pointer items-center gap-2 bg-primary px-4 py-2.5 text-[13px] font-semibold text-on-primary shadow-card-hover transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span>Chat with Seller</span>
      </button>
    );
  }

  return (
    <aside
      aria-label={`Direct chat with ${seller.name}`}
      className="fixed bottom-4 right-4 z-40 flex w-[360px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden border border-border bg-surface shadow-card-hover"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 bg-primary px-4 py-3 text-on-primary">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-on-primary/20 bg-surface text-[12px] font-semibold text-primary">
            {seller.logoUrl ? (
              <Image
                src={seller.logoUrl}
                alt={seller.name}
                fill
                sizes="36px"
                className="object-cover"
              />
            ) : (
              <span>{seller.initials}</span>
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-5">
              {seller.name}
            </p>
            <p className="text-[11px] leading-4 text-on-primary/75">
              {isSellerTyping ? "Typing..." : `Replies in ${seller.replyTime}`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/account/messages"
            title="Open full inbox"
            aria-label="Open full inbox"
            className="flex h-7 w-7 items-center justify-center text-on-primary/80 transition-colors hover:bg-primary-hover hover:text-on-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={onToggle}
            aria-label="Minimize seller chat"
            className="flex h-7 w-7 cursor-pointer items-center justify-center text-on-primary/80 transition-colors hover:bg-primary-hover hover:text-on-primary"
          >
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Message Thread */}
      <div className="flex h-[270px] flex-col gap-3 overflow-y-auto bg-background p-3.5">
        {isLoading ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-[12px] text-on-surface-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading conversation...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-4 text-center">
            <MessageSquare
              className="h-6 w-6 text-on-surface-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-[13px] font-medium text-primary">
              Ask {seller.name} about this product
            </p>
            <p className="text-[12px] text-on-surface-muted">
              The product card below will be sent automatically with your first
              message.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isBuyer = msg.senderRole === "CUSTOMER";
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 ${
                  isBuyer ? "items-end" : "items-start"
                }`}
              >
                {msg.product && (
                  <Link
                    href={`/products/${msg.product.slug}`}
                    className="flex w-[240px] max-w-[88%] items-center gap-2.5 border border-border bg-surface p-2 text-left transition-colors hover:border-primary"
                  >
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                      {msg.product.image ? (
                        <Image
                          src={msg.product.image}
                          alt={msg.product.title}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      ) : (
                        <Package className="h-4 w-4 text-on-surface-muted" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold text-primary">
                        {msg.product.title}
                      </p>
                      <p className="text-[12px] font-semibold text-on-surface tabular-nums">
                        {formatTaka(msg.product.price)}
                        {msg.product.originalPrice > msg.product.price && (
                          <span className="ml-1.5 text-[11px] font-normal text-on-surface-muted line-through">
                            {formatTaka(msg.product.originalPrice)}
                          </span>
                        )}
                      </p>
                    </div>
                  </Link>
                )}

                <p
                  className={`max-w-[85%] px-3 py-2 text-[13px] leading-[18px] ${
                    isBuyer
                      ? "bg-primary text-on-primary"
                      : "border border-border bg-surface text-on-surface"
                  }`}
                >
                  {msg.body}
                </p>

                <span className="text-[10px] leading-3 text-on-surface-muted tabular-nums">
                  {formatTime(msg.createdAt)}
                  {isBuyer && msg.readAt ? " · Seen" : ""}
                </span>
              </div>
            );
          })
        )}

        {isSellerTyping && <TypingBubble label={`${seller.name} is typing`} />}
        <div ref={listEndRef} />
      </div>

      {/* Attached Product Reference Preview above Input */}
      {attachedProduct ? (
        <div className="flex items-center gap-2.5 border-t border-border bg-surface-subtle/60 px-3 py-2">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface">
            {attachedProduct.image ? (
              <Image
                src={attachedProduct.image}
                alt={attachedProduct.title}
                fill
                sizes="40px"
                className="object-cover"
              />
            ) : (
              <Package className="h-4 w-4 text-on-surface-muted" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.4px] text-on-surface-muted">
              Asking about
            </p>
            <p className="truncate text-[12px] font-semibold text-primary">
              {attachedProduct.title}
            </p>
            <p className="text-[11px] font-semibold text-on-surface tabular-nums">
              {attachedProduct.price}
              {attachedProduct.originalPrice && (
                <span className="ml-1.5 font-normal text-on-surface-muted line-through">
                  {attachedProduct.originalPrice}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAttachedProduct(null)}
            aria-label="Remove product reference"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center text-on-surface-muted hover:text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between border-t border-border bg-surface-subtle/40 px-3 py-1.5 text-[11px]">
          <span className="truncate text-on-surface-muted">
            Reference this product?
          </span>
          <button
            type="button"
            onClick={() => setAttachedProduct(productRef)}
            className="shrink-0 cursor-pointer font-semibold text-primary underline underline-offset-2"
          >
            Attach
          </button>
        </div>
      )}

      {error && (
        <p className="border-t border-error/20 bg-error-container px-3 py-1.5 text-[11px] font-medium text-error-text">
          {error}
        </p>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex items-center gap-1.5 border-t border-border bg-surface p-2.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          onBlur={() => emitTyping(false)}
          disabled={isLoading || !conversationId}
          placeholder="Ask about size, stock, delivery..."
          aria-label="Message seller"
          className="h-9 min-w-0 flex-1 border border-border bg-background px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLoading || isSending || !conversationId || !draft.trim()}
          aria-label="Send message"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center bg-primary text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </form>
    </aside>
  );
}
