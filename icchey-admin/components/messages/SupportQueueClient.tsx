"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Check,
  Clock,
  CreditCard,
  Loader2,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import { getAdminSupportSocket } from "@/lib/support-socket";

type SupportStatus = "BOT" | "PENDING" | "LIVE" | "RESOLVED";

interface PaymentReference {
  id: string;
  planName: string;
  durationDays: number;
  totalAmount: number;
  status: string;
  invoiceNumber: string;
  bkashTrxId: string | null;
  payerMsisdn: string | null;
  startAt: string | null;
  expiresAt: string | null;
}

interface SupportSessionItem {
  id: string;
  userId: string;
  type: "SELLER" | "CUSTOMER";
  status: SupportStatus;
  initiatedByAdmin?: boolean;
  assignedAdminName: string | null;
  firstReplyDeadlineAt?: string | null;
  lastMessageText: string | null;
  lastMessageAt: string;
  userName: string;
  userInitials: string;
  userAvatarUrl: string | null;
  userPhone: string | null;
  storeName: string | null;
  storeLogoUrl: string | null;
}

interface SupportMessageItem {
  id: string;
  sessionId: string;
  senderType: "USER" | "BOT" | "ADMIN" | "SYSTEM";
  senderName: string;
  body: string;
  paymentRef?: PaymentReference | null;
  createdAt: string;
}

const STATUS_BADGE: Record<SupportStatus, { label: string; className: string }> =
  {
    BOT: {
      label: "Bot",
      className: "bg-primary-container text-primary",
    },
    PENDING: {
      label: "Pending",
      className: "bg-accent-container text-on-accent-container",
    },
    LIVE: {
      label: "Live",
      className: "bg-success-container text-success-text",
    },
    RESOLVED: {
      label: "Resolved",
      className: "bg-surface-subtle text-on-surface-muted border border-border",
    },
  };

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

function formatCountdown(remainingSec: number): string {
  const safe = Math.max(0, remainingSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface SupportQueueClientProps {
  type: "SELLER" | "CUSTOMER";
  title: string;
  emptyLabel: string;
  initialSubscriptionId?: string;
  initialStoreId?: string;
}

const initiateCache = new Map<
  string,
  {
    ts: number;
    promise: Promise<{
      session: SupportSessionItem;
      messages: SupportMessageItem[];
      paymentRef: PaymentReference | null;
    }>;
  }
>();

function initiateSellerChatOnce(
  subscriptionId?: string,
  storeId?: string
) {
  const key = `${subscriptionId ?? ""}:${storeId ?? ""}`;
  const existing = initiateCache.get(key);
  if (existing && Date.now() - existing.ts < 5000) {
    return existing.promise;
  }
  const promise = apiRequest<{
    session: SupportSessionItem;
    messages: SupportMessageItem[];
    paymentRef: PaymentReference | null;
  }>("/admin/support/sessions/initiate-seller", {
    method: "POST",
    body: JSON.stringify({ subscriptionId, storeId }),
  }).catch((err) => {
    initiateCache.delete(key);
    throw err;
  });
  initiateCache.set(key, { ts: Date.now(), promise });
  return promise;
}

export function SupportQueueClient({
  type,
  title,
  emptyLabel,
  initialSubscriptionId,
  initialStoreId,
}: SupportQueueClientProps) {
  const [sessions, setSessions] = useState<SupportSessionItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [attachedPaymentRef, setAttachedPaymentRef] =
    useState<PaymentReference | null>(null);
  const [isQueueLoading, setIsQueueLoading] = useState(true);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [draft, setDraft] = useState("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const endRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const typingStopTimerRef = useRef<number | null>(null);
  const remoteTypingTimerRef = useRef<number | null>(null);
  const isTypingEmittedRef = useRef(false);

  const scrollToBottom = useCallback(() => {
    window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 40);
  }, []);

  const fetchQueue = useCallback(async () => {
    const res = await apiRequest<{ sessions: SupportSessionItem[] }>(
      `/admin/support/sessions?type=${type}`,
      { method: "GET" }
    );
    return res.sessions ?? [];
  }, [type]);

  const emitTyping = useCallback((sessionId: string | null, typing: boolean) => {
    if (!sessionId) return;
    if (isTypingEmittedRef.current === typing) return;
    isTypingEmittedRef.current = typing;
    getAdminSupportSocket().emit("support:typing", {
      sessionId,
      isTyping: typing,
    });
  }, []);

  // Load queue initially (and initiate direct seller chat if navigated from Subscribers)
  useEffect(() => {
    let active = true;
    const shouldInitiate =
      type === "SELLER" && Boolean(initialSubscriptionId || initialStoreId);

    (async () => {
      try {
        let initiatedSession: SupportSessionItem | null = null;
        if (shouldInitiate) {
          const initRes = await initiateSellerChatOnce(
            initialSubscriptionId,
            initialStoreId
          );
          if (!active) return;
          initiatedSession = initRes.session;
          if (initRes.paymentRef) {
            setAttachedPaymentRef(initRes.paymentRef);
          }
          setMobileShowChat(true);
        }

        const list = await fetchQueue();
        if (!active) return;
        const merged =
          initiatedSession && !list.some((s) => s.id === initiatedSession.id)
            ? [initiatedSession, ...list]
            : list;
        setSessions(merged);
        if (initiatedSession) {
          setActiveId(initiatedSession.id);
        } else if (merged.length > 0) {
          setActiveId((prev) => prev ?? merged[0].id);
        }
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Could not load support queue."
        );
      } finally {
        if (active) setIsQueueLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchQueue, initialStoreId, initialSubscriptionId, type]);

  // Listen for live queue updates from any seller/customer requesting admin
  useEffect(() => {
    const socket = getAdminSupportSocket();
    const onQueueUpdate = () => {
      void fetchQueue()
        .then((list) => {
          setSessions(list);
          setActiveId((prev) => prev ?? (list[0]?.id ?? null));
        })
        .catch(() => undefined);
    };

    socket.on("support:queue_update", onQueueUpdate);
    return () => {
      socket.off("support:queue_update", onQueueUpdate);
    };
  }, [fetchQueue]);

  // Load messages + subscribe to Socket.IO room for active session
  useEffect(() => {
    if (!activeId) return;
    let active = true;
    const socket = getAdminSupportSocket();

    const join = () => {
      socket.emit("support:join", { sessionId: activeId });
    };
    if (socket.connected) join();
    socket.on("connect", join);

    (async () => {
      setIsMessagesLoading(true);
      setIsUserTyping(false);
      try {
        const res = await apiRequest<{ messages: SupportMessageItem[] }>(
          `/admin/support/sessions/${activeId}/messages`,
          { method: "GET" }
        );
        if (!active) return;
        const list = res.messages ?? [];
        seenIdsRef.current = new Set(list.map((m) => m.id));
        setMessages(list);
        scrollToBottom();
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Could not load messages."
        );
      } finally {
        if (active) setIsMessagesLoading(false);
      }
    })();

    const onMessage = (payload: {
      sessionId: string;
      message: SupportMessageItem;
    }) => {
      if (payload.sessionId !== activeId) return;
      const incoming = payload.message;
      if (seenIdsRef.current.has(incoming.id)) return;
      seenIdsRef.current.add(incoming.id);
      setMessages((prev) => [...prev, incoming]);
      if (incoming.senderType === "USER") setIsUserTyping(false);
      scrollToBottom();
    };

    const onStatus = (payload: {
      sessionId: string;
      status: SupportStatus;
      assignedAdminName: string | null;
      initiatedByAdmin?: boolean;
      firstReplyDeadlineAt?: string | null;
    }) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === payload.sessionId
            ? {
                ...s,
                status: payload.status,
                assignedAdminName: payload.assignedAdminName,
                ...(typeof payload.initiatedByAdmin === "boolean"
                  ? { initiatedByAdmin: payload.initiatedByAdmin }
                  : {}),
                firstReplyDeadlineAt: payload.firstReplyDeadlineAt ?? null,
              }
            : s
        )
      );
      if (payload.firstReplyDeadlineAt) setNowMs(Date.now());
      if (payload.sessionId === activeId && payload.status !== "LIVE") {
        setIsUserTyping(false);
      }
    };

    const onTyping = (payload: {
      sessionId: string;
      senderType: string;
      isTyping: boolean;
    }) => {
      if (payload.sessionId !== activeId || payload.senderType !== "USER") {
        return;
      }
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
      setIsUserTyping(payload.isTyping);
      if (payload.isTyping) {
        scrollToBottom();
        remoteTypingTimerRef.current = window.setTimeout(() => {
          setIsUserTyping(false);
          remoteTypingTimerRef.current = null;
        }, 3500);
      }
    };

    socket.on("support:message", onMessage);
    socket.on("support:status", onStatus);
    socket.on("support:typing", onTyping);

    return () => {
      active = false;
      emitTyping(activeId, false);
      socket.emit("support:leave", { sessionId: activeId });
      socket.off("connect", join);
      socket.off("support:message", onMessage);
      socket.off("support:status", onStatus);
      socket.off("support:typing", onTyping);
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
    };
  }, [activeId, emitTyping, scrollToBottom]);

  const activeSession = sessions.find((s) => s.id === activeId) ?? null;
  const pendingCount = sessions.filter((s) => s.status === "PENDING").length;
  const activeFirstReplyDeadline =
    activeSession?.status === "LIVE"
      ? (activeSession.firstReplyDeadlineAt ?? null)
      : null;

  useEffect(() => {
    if (!activeFirstReplyDeadline) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeFirstReplyDeadline]);

  const firstReplyRemainingSec = activeFirstReplyDeadline
    ? Math.max(
        0,
        Math.ceil(
          (new Date(activeFirstReplyDeadline).getTime() - nowMs) / 1000
        )
      )
    : null;

  const getDisplayName = (s: SupportSessionItem) =>
    type === "SELLER" && s.storeName ? s.storeName : s.userName;

  const getDisplayAvatar = (s: SupportSessionItem) =>
    type === "SELLER" && s.storeLogoUrl ? s.storeLogoUrl : s.userAvatarUrl;

  const handleAction = async (
    sessionId: string,
    action: "approve" | "reject" | "end"
  ) => {
    setIsBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{
        session: SupportSessionItem;
        message: SupportMessageItem;
        messages?: SupportMessageItem[];
      }>(`/admin/support/sessions/${sessionId}/${action}`, {
        method: "POST",
      });
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? res.session : s))
      );
      if (res.session.firstReplyDeadlineAt) {
        setNowMs(Date.now());
      }
      const incomingList =
        res.messages && res.messages.length > 0
          ? res.messages
          : res.message
            ? [res.message]
            : [];
      const fresh = incomingList.filter((m) => !seenIdsRef.current.has(m.id));
      if (fresh.length > 0) {
        for (const m of fresh) seenIdsRef.current.add(m.id);
        setMessages((prev) => [...prev, ...fresh]);
      }
      scrollToBottom();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : `Could not ${action} request.`
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!activeSession || activeSession.status !== "LIVE") return;
    if (!value.trim()) {
      if (typingStopTimerRef.current !== null) {
        window.clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      emitTyping(activeSession.id, false);
      return;
    }
    emitTyping(activeSession.id, true);
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      emitTyping(activeSession.id, false);
      typingStopTimerRef.current = null;
    }, 1600);
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !activeSession || activeSession.status !== "LIVE" || isSending) {
      return;
    }

    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    emitTyping(activeSession.id, false);

    setIsSending(true);
    try {
      const refId = attachedPaymentRef?.id;
      const res = await apiRequest<{ message: SupportMessageItem }>(
        `/admin/support/sessions/${activeSession.id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            body,
            ...(refId ? { subscriptionId: refId } : {}),
          }),
        }
      );
      if (!seenIdsRef.current.has(res.message.id)) {
        seenIdsRef.current.add(res.message.id);
        setMessages((prev) => [...prev, res.message]);
      }
      setDraft("");
      if (refId) setAttachedPaymentRef(null);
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
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          {title}
        </h1>
        {pendingCount > 0 && (
          <span className="bg-accent-container px-2.5 py-0.5 text-[12px] font-semibold text-on-accent-container tabular-nums">
            {pendingCount} Pending
          </span>
        )}
      </div>

      {error && (
        <div className="border border-error/25 bg-error-container px-4 py-2.5 text-[13px] font-medium text-error-text">
          {error}
        </div>
      )}

      {isQueueLoading ? (
        <div className="flex h-[360px] items-center justify-center gap-2 border border-border bg-surface text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading support queue...</span>
        </div>
      ) : sessions.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-12 w-12 items-center justify-center bg-surface-subtle text-on-surface-muted">
            <MessageSquare className="h-6 w-6" strokeWidth={1.5} />
          </span>
          <h2 className="text-[17px] font-semibold text-primary">
            {emptyLabel}
          </h2>
          <p className="max-w-sm text-[13px] text-on-surface-muted">
            When someone requests a live admin agent from Help &amp; Support,
            their request will appear here instantly.
          </p>
        </section>
      ) : (
        <section className="grid h-[calc(100vh-210px)] min-h-[520px] w-full grid-cols-1 overflow-hidden border border-border bg-surface shadow-card md:grid-cols-[310px_minmax(0,1fr)]">
          {/* Queue Sidebar */}
          <div
            className={`flex min-h-0 flex-col border-border md:border-r ${
              mobileShowChat ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="shrink-0 border-b border-border px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
              Support Queue ({sessions.length})
            </div>
            <ul className="flex-1 divide-y divide-border overflow-y-auto">
              {sessions.map((session) => {
                const isActive = session.id === activeSession?.id;
                const badge = STATUS_BADGE[session.status];
                const avatar = getDisplayAvatar(session);
                const name = getDisplayName(session);

                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(session.id);
                        setMobileShowChat(true);
                      }}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        isActive
                          ? "bg-surface-subtle"
                          : "hover:bg-surface-subtle/50"
                      }`}
                    >
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[12px] font-semibold text-on-primary">
                        {avatar ? (
                          <Image
                            src={avatar}
                            alt={name}
                            fill
                            unoptimized
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <span>{session.userInitials}</span>
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold text-primary">
                            {name}
                          </span>
                          <span className="shrink-0 text-[11px] text-on-surface-muted tabular-nums">
                            {formatShortTime(session.lastMessageAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-on-surface-muted">
                          {isActive && isUserTyping
                            ? "Typing..."
                            : session.lastMessageText || "Waiting for reply"}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase leading-[14px] ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {session.initiatedByAdmin && (
                            <span className="inline-block border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium leading-[14px] text-on-surface-muted">
                              Admin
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

          {/* Active Session */}
          {activeSession && (
            <div
              className={`flex min-h-0 flex-col ${
                mobileShowChat ? "flex" : "hidden md:flex"
              }`}
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to queue"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-primary md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary text-[11px] font-semibold text-on-primary">
                    {getDisplayAvatar(activeSession) ? (
                      <Image
                        src={getDisplayAvatar(activeSession) as string}
                        alt={getDisplayName(activeSession)}
                        fill
                        unoptimized
                        sizes="36px"
                        className="object-cover"
                      />
                    ) : (
                      <span>{activeSession.userInitials}</span>
                    )}
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-primary">
                      {getDisplayName(activeSession)}
                    </p>
                    <p className="text-[12px] text-on-surface-muted tabular-nums">
                      {isUserTyping
                        ? "Typing..."
                        : activeSession.userPhone || activeSession.userName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeSession.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(activeSession.id, "reject")
                        }
                        className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-3 text-[12px] font-semibold text-on-surface-muted hover:border-error/40 hover:text-error disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(activeSession.id, "approve")
                        }
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-success px-3 text-[12px] font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve &amp; Join</span>
                      </button>
                    </>
                  )}

                  {activeSession.status === "LIVE" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAction(activeSession.id, "end")}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary disabled:opacity-50"
                    >
                      <span>End Chat</span>
                    </button>
                  )}
                </div>
              </div>

              {/* First Reply Auto-Close Notice */}
              {firstReplyRemainingSec !== null && (
                <div className="flex items-center justify-between gap-3 border-b border-accent/40 bg-accent-container px-4 py-2 text-[12px] font-medium text-on-accent-container sm:px-5">
                  <span className="inline-flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Waiting for first reply — auto-closes in{" "}
                      <strong className="font-semibold tabular-nums">
                        {formatCountdown(firstReplyRemainingSec)}
                      </strong>
                    </span>
                  </span>
                </div>
              )}

              {/* Messages */}
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
                {isMessagesLoading ? (
                  <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-on-surface-muted">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading messages...</span>
                  </div>
                ) : (
                  messages.map((msg) => {
                    if (msg.senderType === "SYSTEM") {
                      return (
                        <div
                          key={msg.id}
                          className="flex items-center gap-3 py-1"
                        >
                          <span className="h-px flex-1 bg-border" />
                          <span className="text-[11px] font-medium text-on-surface-muted">
                            {msg.body}
                          </span>
                          <span className="h-px flex-1 bg-border" />
                        </div>
                      );
                    }

                    const isAdmin = msg.senderType === "ADMIN";
                    const isBot = msg.senderType === "BOT";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-1 ${
                          isAdmin ? "items-end" : "items-start"
                        }`}
                      >
                        {isBot && (
                          <span className="text-[10px] font-semibold uppercase tracking-[0.3px] text-on-surface-muted">
                            AI Assistant
                          </span>
                        )}
                        <div
                          className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-5 sm:max-w-[68%] ${
                            isAdmin
                              ? "bg-primary text-on-primary"
                              : isBot
                                ? "border border-border bg-surface-subtle text-on-surface-muted"
                                : "border border-border bg-surface text-on-surface"
                          }`}
                        >
                          {msg.paymentRef && (
                            <div
                              className={`mb-2 border p-2.5 text-[12px] tabular-nums ${
                                isAdmin
                                  ? "border-on-primary/20 bg-on-primary/10 text-on-primary"
                                  : "border-border bg-background text-on-surface"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-semibold">
                                  <CreditCard className="h-3.5 w-3.5 shrink-0" />
                                  <span>{msg.paymentRef.planName}</span>
                                </span>
                                <span className="font-semibold">
                                  {formatTaka(msg.paymentRef.totalAmount)}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] opacity-85">
                                {msg.paymentRef.durationDays} days &middot;{" "}
                                {msg.paymentRef.status}
                                {msg.paymentRef.bkashTrxId
                                  ? ` · TrxID: ${msg.paymentRef.bkashTrxId}`
                                  : ""}
                              </p>
                              <p className="text-[11px] opacity-75">
                                Invoice: {msg.paymentRef.invoiceNumber}
                              </p>
                            </div>
                          )}
                          {msg.body}
                        </div>
                        <span className="text-[11px] text-on-surface-muted tabular-nums">
                          {formatShortTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}

                {isUserTyping && (
                  <div className="flex items-start">
                    <div className="inline-flex items-center gap-1 border border-border bg-surface px-4 py-2.5">
                      <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.25s]" />
                      <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.12s]" />
                      <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted" />
                    </div>
                  </div>
                )}

                <div ref={endRef} />
              </div>

              {/* Footer */}
              {activeSession.status === "PENDING" ? (
                <div className="flex items-center justify-between gap-3 border-t border-accent/40 bg-accent-container px-4 py-3 text-[13px] font-medium text-on-accent-container sm:px-5">
                  <span className="inline-flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>Approve request to start live chat</span>
                  </span>
                </div>
              ) : activeSession.status === "RESOLVED" ? (
                <div className="border-t border-border bg-surface-subtle/60 px-4 py-3 text-center text-[13px] text-on-surface-muted">
                  This chat has been ended. No further messages can be sent.
                </div>
              ) : (
                <div className="border-t border-border bg-surface">
                  {attachedPaymentRef && (
                    <div className="flex items-center justify-between gap-3 border-b border-border bg-background px-3.5 py-2.5 text-[12px] sm:px-4">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary-container text-primary">
                          <CreditCard className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 tabular-nums">
                          <p className="truncate font-semibold text-primary">
                            Payment Reference: {attachedPaymentRef.planName} (
                            {formatTaka(attachedPaymentRef.totalAmount)})
                          </p>
                          <p className="truncate text-[11px] text-on-surface-muted">
                            {attachedPaymentRef.invoiceNumber}
                            {attachedPaymentRef.bkashTrxId
                              ? ` · TrxID: ${attachedPaymentRef.bkashTrxId}`
                              : ""}{" "}
                            · {attachedPaymentRef.status}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachedPaymentRef(null)}
                        aria-label="Remove payment reference"
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-border text-on-surface-muted hover:border-primary hover:text-primary"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handleSend(e)}
                    className="flex items-center gap-2 p-3 sm:p-4"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      onBlur={() => emitTyping(activeSession.id, false)}
                      placeholder={
                        attachedPaymentRef
                          ? "Write a message about this payment..."
                          : `Write a reply to ${type === "SELLER" ? "seller" : "customer"}...`
                      }
                      className="h-10 min-w-0 flex-1 border border-border-strong bg-surface-subtle px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !draft.trim()}
                      aria-label="Send message"
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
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
            </div>
          )}
        </section>
      )}
    </div>
  );
}
