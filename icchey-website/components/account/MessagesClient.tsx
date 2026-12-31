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
  ArrowLeft,
  BadgeCheck,
  Loader2,
  MessageSquare,
  Package,
  Send,
} from "lucide-react";
import { formatTaka } from "@/components/cart/CartContext";
import { ApiError, apiRequest } from "@/lib/api";
import { getCustomerChatSocket } from "@/lib/chat-socket";

interface ChatProductRef {
  id: string;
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
  product: ChatProductRef | null;
  readAt: string | null;
  createdAt: string;
}

interface ApiCustomerConversation {
  id: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  storeLogoUrl: string | null;
  storeInitials: string;
  storeVerified: boolean;
  lastMessageText: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function MessagesClient() {
  const [conversations, setConversations] = useState<ApiCustomerConversation[]>(
    []
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ApiChatMessage[]>([]);
  const [isInboxLoading, setIsInboxLoading] = useState(true);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isRemoteTyping, setIsRemoteTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [draft, setDraft] = useState("");

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const typingStopTimerRef = useRef<number | null>(null);
  const remoteTypingTimerRef = useRef<number | null>(null);
  const isTypingEmittedRef = useRef(false);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const scrollToBottom = useCallback(() => {
    window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 40);
  }, []);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? null;

  const fetchInbox = useCallback(async () => {
    const res = await apiRequest<{
      conversations: ApiCustomerConversation[];
    }>("/chat/conversations", { method: "GET" });
    return res.conversations ?? [];
  }, []);

  const emitTyping = useCallback((conversationId: string | null, typing: boolean) => {
    if (!conversationId) return;
    if (isTypingEmittedRef.current === typing) return;
    isTypingEmittedRef.current = typing;
    getCustomerChatSocket().emit("chat:typing", {
      conversationId,
      isTyping: typing,
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchInbox();
        if (!active) return;
        setConversations(list);
        if (list.length > 0) setActiveId(list[0].id);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Could not load messages."
        );
      } finally {
        if (active) setIsInboxLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchInbox]);

  // Global inbox real-time updates
  useEffect(() => {
    const socket = getCustomerChatSocket();
    const onInboxUpdate = (payload: {
      conversationId: string;
      lastMessageText: string;
      lastMessageAt: string;
      unreadCount: number;
    }) => {
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === payload.conversationId);
        if (!exists) {
          void fetchInbox().then((list) => setConversations(list)).catch(() => undefined);
          return prev;
        }
        return prev
          .map((c) =>
            c.id === payload.conversationId
              ? {
                  ...c,
                  lastMessageText: payload.lastMessageText,
                  lastMessageAt: payload.lastMessageAt,
                  unreadCount:
                    activeIdRef.current === payload.conversationId
                      ? 0
                      : payload.unreadCount,
                }
              : c
          )
          .sort(
            (a, b) =>
              new Date(b.lastMessageAt).getTime() -
              new Date(a.lastMessageAt).getTime()
          );
      });
    };

    socket.on("inbox:update", onInboxUpdate);
    return () => {
      socket.off("inbox:update", onInboxUpdate);
    };
  }, [fetchInbox]);

  // Load messages + subscribe Socket.IO room for active conversation
  useEffect(() => {
    if (!activeId) return;
    let active = true;
    const socket = getCustomerChatSocket();

    const joinRoom = () => {
      socket.emit("conversation:join", { conversationId: activeId });
    };
    if (socket.connected) joinRoom();
    socket.on("connect", joinRoom);

    (async () => {
      setIsMessagesLoading(true);
      setIsRemoteTyping(false);
      try {
        const res = await apiRequest<{ messages: ApiChatMessage[] }>(
          `/chat/conversations/${activeId}/messages`,
          { method: "GET" }
        );
        if (!active) return;
        const list = res.messages ?? [];
        seenIdsRef.current = new Set(list.map((m) => m.id));
        setMessages(list);
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c))
        );
        scrollToBottom();
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load conversation."
        );
      } finally {
        if (active) setIsMessagesLoading(false);
      }
    })();

    const onMessage = (payload: {
      conversationId: string;
      message: ApiChatMessage;
    }) => {
      if (payload.conversationId !== activeId) return;
      const incoming = payload.message;
      if (seenIdsRef.current.has(incoming.id)) return;
      seenIdsRef.current.add(incoming.id);
      setMessages((prev) => [...prev, incoming]);
      if (incoming.senderRole === "SELLER") {
        setIsRemoteTyping(false);
        void apiRequest(`/chat/conversations/${activeId}/messages`, {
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
        payload.conversationId !== activeId ||
        payload.senderRole !== "SELLER"
      ) {
        return;
      }
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
      setIsRemoteTyping(payload.isTyping);
      if (payload.isTyping) {
        scrollToBottom();
        remoteTypingTimerRef.current = window.setTimeout(() => {
          setIsRemoteTyping(false);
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
        payload.conversationId !== activeId ||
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
      active = false;
      emitTyping(activeId, false);
      socket.emit("conversation:leave", { conversationId: activeId });
      socket.off("connect", joinRoom);
      socket.off("chat:message", onMessage);
      socket.off("chat:typing", onTyping);
      socket.off("chat:read", onRead);
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
    };
  }, [activeId, emitTyping, scrollToBottom]);

  const selectConversation = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
    );
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!activeId) return;
    if (!value.trim()) {
      if (typingStopTimerRef.current !== null) {
        window.clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      emitTyping(activeId, false);
      return;
    }
    emitTyping(activeId, true);
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      emitTyping(activeId, false);
      typingStopTimerRef.current = null;
    }, 1600);
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !activeId || isSending) return;

    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    emitTyping(activeId, false);

    setIsSending(true);
    try {
      const res = await apiRequest<{ message: ApiChatMessage }>(
        `/chat/conversations/${activeId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ body }),
        }
      );
      const created = res.message;
      if (!seenIdsRef.current.has(created.id)) {
        seenIdsRef.current.add(created.id);
        setMessages((prev) => [...prev, created]);
      }
      setDraft("");
      scrollToBottom();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not send message."
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Messages
      </h1>

      {error && (
        <div className="border border-error/25 bg-error-container px-4 py-2.5 text-[13px] font-medium text-error-text">
          {error}
        </div>
      )}

      {isInboxLoading ? (
        <div className="flex h-[360px] items-center justify-center gap-2 border border-border bg-surface text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading inbox...</span>
        </div>
      ) : conversations.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-3 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-12 w-12 items-center justify-center bg-surface-subtle text-on-surface-muted">
            <MessageSquare
              className="h-6 w-6"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
          <h2 className="text-[17px] font-semibold text-primary">
            No conversations yet
          </h2>
          <p className="max-w-sm text-[13px] text-on-surface-muted">
            Visit any product page and click &ldquo;Chat with Seller&rdquo; to
            ask questions directly.
          </p>
          <Link
            href="/products"
            className="mt-1 inline-flex h-10 items-center bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            Browse Products
          </Link>
        </section>
      ) : (
        <section className="grid h-[calc(100vh-210px)] min-h-[520px] w-full grid-cols-1 overflow-hidden border border-border bg-surface shadow-card md:grid-cols-[300px_minmax(0,1fr)]">
          {/* Conversation List */}
          <div
            className={`flex min-h-0 flex-col border-border md:border-r ${
              mobileShowChat ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="shrink-0 border-b border-border px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              Inbox ({conversations.length})
            </div>
            <ul className="flex-1 divide-y divide-border overflow-y-auto">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversation?.id;
                return (
                  <li key={conv.id}>
                    <button
                      type="button"
                      onClick={() => selectConversation(conv.id)}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        isActive
                          ? "bg-surface-subtle"
                          : "hover:bg-surface-subtle/50"
                      }`}
                    >
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[12px] font-semibold text-on-primary">
                        {conv.storeLogoUrl ? (
                          <Image
                            src={conv.storeLogoUrl}
                            alt={conv.storeName}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <span>{conv.storeInitials}</span>
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold text-primary">
                            {conv.storeName}
                          </span>
                          <span className="shrink-0 text-[11px] text-on-surface-muted tabular-nums">
                            {formatShortTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="truncate text-[12px] text-on-surface-muted">
                            {isActive && isRemoteTyping
                              ? "Typing..."
                              : conv.lastMessageText || "Start a conversation"}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="flex h-4 min-w-4 shrink-0 items-center justify-center bg-accent px-1 text-[10px] font-semibold text-primary tabular-nums">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Active Chat Thread */}
          {activeConversation && (
            <div
              className={`flex min-h-0 flex-col ${
                mobileShowChat ? "flex" : "hidden md:flex"
              }`}
            >
              {/* Header */}
              <div className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Back to inbox"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-primary md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  href={`/stores/${encodeURIComponent(activeConversation.storeSlug)}`}
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[11px] font-semibold text-on-primary"
                >
                  {activeConversation.storeLogoUrl ? (
                    <Image
                      src={activeConversation.storeLogoUrl}
                      alt={activeConversation.storeName}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  ) : (
                    <span>{activeConversation.storeInitials}</span>
                  )}
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/stores/${encodeURIComponent(activeConversation.storeSlug)}`}
                      className="truncate text-[14px] font-semibold text-primary hover:underline underline-offset-2"
                    >
                      {activeConversation.storeName}
                    </Link>
                    {activeConversation.storeVerified && (
                      <BadgeCheck
                        className="h-3.5 w-3.5 shrink-0 text-success"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="text-[12px] text-on-surface-muted">
                    {isRemoteTyping ? "Typing..." : "Verified Store"}
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
                {isMessagesLoading ? (
                  <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-on-surface-muted">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading messages...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <p className="my-auto text-center text-[13px] text-on-surface-muted">
                    No messages yet. Say hello!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.senderRole === "CUSTOMER";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-1 ${
                          isUser ? "items-end" : "items-start"
                        }`}
                      >
                        {msg.product && (
                          <Link
                            href={`/products/${msg.product.slug}`}
                            className="flex w-[260px] max-w-[85%] items-center gap-2.5 border border-border bg-surface p-2 text-left transition-colors hover:border-primary"
                          >
                            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                              {msg.product.image ? (
                                <Image
                                  src={msg.product.image}
                                  alt={msg.product.title}
                                  fill
                                  sizes="48px"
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
                                {msg.product.originalPrice >
                                  msg.product.price && (
                                  <span className="ml-1.5 text-[11px] font-normal text-on-surface-muted line-through">
                                    {formatTaka(msg.product.originalPrice)}
                                  </span>
                                )}
                              </p>
                            </div>
                          </Link>
                        )}

                        <div
                          className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-5 sm:max-w-[68%] ${
                            isUser
                              ? "bg-primary text-on-primary"
                              : "border border-border bg-surface text-on-surface"
                          }`}
                        >
                          {msg.body}
                        </div>
                        <span className="text-[11px] text-on-surface-muted tabular-nums">
                          {formatShortTime(msg.createdAt)}
                          {isUser && msg.readAt ? " · Seen" : ""}
                        </span>
                      </div>
                    );
                  })
                )}

                {isRemoteTyping && (
                  <div className="flex items-start">
                    <div
                      role="status"
                      className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-2 text-[12px] text-on-surface-muted"
                    >
                      <span
                        className="inline-flex items-center gap-0.5"
                        aria-hidden="true"
                      >
                        <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.25s]" />
                        <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.12s]" />
                        <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted" />
                      </span>
                      <span>{activeConversation.storeName} is typing</span>
                    </div>
                  </div>
                )}
                <div ref={listEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => void handleSend(e)}
                className="flex items-center gap-2 border-t border-border bg-surface p-3 sm:p-4"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(event) => handleDraftChange(event.target.value)}
                  onBlur={() => emitTyping(activeId, false)}
                  placeholder="Write a message..."
                  className="h-10 min-w-0 flex-1 border border-border-strong bg-surface-subtle px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSending || !draft.trim()}
                  aria-label="Send message"
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
