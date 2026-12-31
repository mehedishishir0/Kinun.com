"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Bot,
  Check,
  Clock,
  CreditCard,
  Headset,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import { getSellerSupportSocket } from "@/lib/support-socket";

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

interface SupportMessage {
  id: string;
  sessionId: string;
  senderType: "USER" | "BOT" | "ADMIN" | "SYSTEM";
  senderName: string;
  body: string;
  paymentRef?: PaymentReference | null;
  createdAt: string;
}

interface SupportSession {
  id: string;
  status: SupportStatus;
  initiatedByAdmin?: boolean;
  assignedAdminName: string | null;
  firstReplyDeadlineAt?: string | null;
}

const QUICK_TOPICS = [
  "Store status",
  "Active products",
  "Flash Deals status",
  "Promo codes",
  "Payout schedule",
  "Talk to an agent",
];

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCountdown(remainingSec: number): string {
  const safe = Math.max(0, remainingSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function HelpClient() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [status, setStatus] = useState<SupportStatus>("BOT");
  const [initiatedByAdmin, setInitiatedByAdmin] = useState(false);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [firstReplyDeadlineAt, setFirstReplyDeadlineAt] = useState<
    string | null
  >(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isAdminTyping, setIsAdminTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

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

  const emitTyping = useCallback(
    (typing: boolean) => {
      if (!sessionId || status !== "LIVE") return;
      if (isTypingEmittedRef.current === typing) return;
      isTypingEmittedRef.current = typing;
      getSellerSupportSocket().emit("support:typing", {
        sessionId,
        isTyping: typing,
      });
    },
    [sessionId, status]
  );

  const loadSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest<{
        session: SupportSession;
        messages: SupportMessage[];
      }>("/support/session", { method: "GET" });
      const list = res.messages ?? [];
      seenIdsRef.current = new Set(list.map((m) => m.id));
      setSessionId(res.session.id);
      setStatus(res.session.status);
      setInitiatedByAdmin(Boolean(res.session.initiatedByAdmin));
      setAdminName(res.session.assignedAdminName);
      setFirstReplyDeadlineAt(res.session.firstReplyDeadlineAt ?? null);
      setNowMs(Date.now());
      setMessages(list);
      setError(null);
      scrollToBottom();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load help & support."
      );
    } finally {
      setIsLoading(false);
    }
  }, [scrollToBottom]);

  // Initial load
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          session: SupportSession;
          messages: SupportMessage[];
        }>("/support/session", { method: "GET" });
        if (!active) return;
        const list = res.messages ?? [];
        seenIdsRef.current = new Set(list.map((m) => m.id));
        setSessionId(res.session.id);
        setStatus(res.session.status);
        setInitiatedByAdmin(Boolean(res.session.initiatedByAdmin));
        setAdminName(res.session.assignedAdminName);
        setFirstReplyDeadlineAt(res.session.firstReplyDeadlineAt ?? null);
        setNowMs(Date.now());
        setMessages(list);
        setError(null);
        scrollToBottom();
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load help & support."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [scrollToBottom]);

  // Live 1-second ticker while waiting for first reply after admin joins
  useEffect(() => {
    if (status !== "LIVE" || !firstReplyDeadlineAt) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status, firstReplyDeadlineAt]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    if (!sessionId) return;
    const socket = getSellerSupportSocket();

    const join = () => {
      socket.emit("support:join", { sessionId });
    };
    if (socket.connected) join();
    socket.on("connect", join);

    const onMessage = (payload: {
      sessionId: string;
      message: SupportMessage;
    }) => {
      if (payload.sessionId !== sessionId) return;
      const incoming = payload.message;
      if (seenIdsRef.current.has(incoming.id)) return;
      seenIdsRef.current.add(incoming.id);
      setMessages((prev) => [...prev, incoming]);
      if (incoming.senderType === "ADMIN") {
        setIsAdminTyping(false);
      }
      scrollToBottom();
    };

    const onStatus = (payload: {
      sessionId: string;
      status: SupportStatus;
      assignedAdminName: string | null;
      initiatedByAdmin?: boolean;
      firstReplyDeadlineAt?: string | null;
    }) => {
      if (payload.sessionId !== sessionId) return;
      setStatus(payload.status);
      setAdminName(payload.assignedAdminName);
      if (typeof payload.initiatedByAdmin === "boolean") {
        setInitiatedByAdmin(payload.initiatedByAdmin);
      }
      setFirstReplyDeadlineAt(payload.firstReplyDeadlineAt ?? null);
      if (payload.firstReplyDeadlineAt) setNowMs(Date.now());
      if (payload.status !== "LIVE") setIsAdminTyping(false);
      scrollToBottom();
    };

    const onTyping = (payload: {
      sessionId: string;
      senderType: string;
      isTyping: boolean;
    }) => {
      if (payload.sessionId !== sessionId || payload.senderType !== "ADMIN") {
        return;
      }
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
      setIsAdminTyping(payload.isTyping);
      if (payload.isTyping) {
        scrollToBottom();
        remoteTypingTimerRef.current = window.setTimeout(() => {
          setIsAdminTyping(false);
          remoteTypingTimerRef.current = null;
        }, 3500);
      }
    };

    socket.on("support:message", onMessage);
    socket.on("support:status", onStatus);
    socket.on("support:typing", onTyping);

    return () => {
      socket.emit("support:typing", { sessionId, isTyping: false });
      isTypingEmittedRef.current = false;
      socket.emit("support:leave", { sessionId });
      socket.off("connect", join);
      socket.off("support:message", onMessage);
      socket.off("support:status", onStatus);
      socket.off("support:typing", onTyping);
      if (remoteTypingTimerRef.current !== null) {
        window.clearTimeout(remoteTypingTimerRef.current);
        remoteTypingTimerRef.current = null;
      }
    };
  }, [sessionId, scrollToBottom]);

  const appendUnique = (incoming: SupportMessage[]) => {
    const fresh = incoming.filter((m) => !seenIdsRef.current.has(m.id));
    if (fresh.length === 0) return;
    for (const m of fresh) seenIdsRef.current.add(m.id);
    setMessages((prev) => [...prev, ...fresh]);
    scrollToBottom();
  };

  const sendText = async (rawText: string) => {
    const body = rawText.trim();
    if (!body || isSending) return;
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    emitTyping(false);

    setIsSending(true);
    setError(null);
    setDraft("");

    try {
      const res = await apiRequest<{
        status: SupportStatus;
        messages: SupportMessage[];
      }>("/support/messages", {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setStatus(res.status);
      if (res.status === "LIVE") {
        setFirstReplyDeadlineAt(null);
      }
      appendUnique(res.messages ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not send message."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleRequestAgent = async () => {
    if (status !== "BOT" || isSending) return;
    setIsSending(true);
    try {
      const res = await apiRequest<{
        status: SupportStatus;
        messages: SupportMessage[];
      }>("/support/request-agent", { method: "POST" });
      setStatus(res.status);
      if (res.status === "LIVE") {
        setFirstReplyDeadlineAt(null);
      }
      appendUnique(res.messages ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not request admin."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleCancelRequest = async () => {
    setIsSending(true);
    try {
      const res = await apiRequest<{
        status: SupportStatus;
        messages: SupportMessage[];
      }>("/support/cancel-request", { method: "POST" });
      setStatus(res.status);
      if (res.status === "LIVE") {
        setFirstReplyDeadlineAt(null);
      }
      appendUnique(res.messages ?? []);
    } finally {
      setIsSending(false);
    }
  };

  const handleEndLiveChat = async () => {
    setIsSending(true);
    try {
      const res = await apiRequest<{
        status: SupportStatus;
        messages: SupportMessage[];
      }>("/support/end", { method: "POST" });
      setStatus(res.status);
      setAdminName(null);
      setFirstReplyDeadlineAt(null);
      appendUnique(res.messages ?? []);
    } finally {
      setIsSending(false);
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (status !== "LIVE") return;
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendText(draft);
  };

  const stepOrder: SupportStatus[] = ["BOT", "PENDING", "LIVE"];
  const currentIdx = Math.max(0, stepOrder.indexOf(status));
  const firstReplyRemainingSec =
    status === "LIVE" && firstReplyDeadlineAt
      ? Math.max(
          0,
          Math.ceil((new Date(firstReplyDeadlineAt).getTime() - nowMs) / 1000)
        )
      : null;

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Help &amp; Support
        </h1>

        <span
          className={`inline-flex items-center gap-2 px-3 py-1 text-[12px] font-semibold ${
            status === "LIVE"
              ? "bg-success-container text-success-text"
              : status === "PENDING"
                ? "bg-accent-container text-on-accent-container"
                : status === "RESOLVED"
                  ? "border border-border bg-surface-subtle text-on-surface-muted"
                  : "bg-primary-container text-primary"
          }`}
        >
          <span
            className={`h-2 w-2 ${
              status === "LIVE"
                ? "bg-success"
                : status === "PENDING"
                  ? "animate-pulse bg-accent"
                  : status === "RESOLVED"
                    ? "bg-on-surface-muted"
                    : "bg-primary"
            }`}
          />
          <span>
            {status === "LIVE"
              ? "Live Admin Connected"
              : status === "PENDING"
                ? "Waiting for Admin"
                : status === "RESOLVED"
                  ? "Chat Closed"
                  : "AI Assistant"}
          </span>
        </span>
      </div>

      {error && (
        <div className="border border-error/25 bg-error-container px-4 py-2.5 text-[13px] font-medium text-error-text">
          {error}
        </div>
      )}

      <div className="grid w-full grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* Main Chat Surface */}
        <section className="flex h-[calc(100vh-210px)] min-h-[520px] flex-col overflow-hidden border border-border bg-surface shadow-card">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center ${
                  status === "LIVE"
                    ? "bg-primary text-on-primary"
                    : status === "PENDING"
                      ? "bg-accent-container text-on-accent-container"
                      : "bg-surface-subtle text-primary"
                }`}
              >
                {status === "LIVE" ? (
                  <Headset className="h-4 w-4" strokeWidth={1.75} />
                ) : status === "PENDING" ? (
                  <Clock className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Bot className="h-4 w-4" strokeWidth={1.75} />
                )}
              </span>

              <div>
                <p className="text-[14px] font-semibold text-primary">
                  {status === "LIVE"
                    ? `${adminName ?? "Admin"} — Support`
                    : status === "PENDING"
                      ? "Waiting for Admin Approval"
                      : status === "RESOLVED"
                        ? "Chat Closed"
                        : "Icchey AI Assistant"}
                </p>
                <p className="text-[12px] text-on-surface-muted">
                  {status === "LIVE"
                    ? isAdminTyping
                      ? "Typing..."
                      : "Live chat active"
                    : status === "PENDING"
                      ? "Request sent — admin will join shortly"
                      : status === "RESOLVED"
                        ? "Start a new chat anytime"
                        : "Instant replies from live store data"}
                </p>
              </div>
            </div>

            {status === "BOT" && (
              <button
                type="button"
                disabled={isSending || isLoading}
                onClick={() => void handleRequestAgent()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-3.5 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                <Headset className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Connect Admin</span>
              </button>
            )}

            {status === "PENDING" && (
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleCancelRequest()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border px-3 text-[12px] font-semibold text-on-surface-muted transition-colors hover:border-error/40 hover:text-error disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel Request</span>
              </button>
            )}

            {status === "LIVE" &&
              (initiatedByAdmin ? (
                <span className="border border-border bg-surface-subtle px-3 py-1.5 text-[11px] font-semibold text-on-surface-muted">
                  Admin-started chat
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => void handleEndLiveChat()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border px-3 text-[12px] font-semibold text-on-surface-muted transition-colors hover:border-error/40 hover:text-error disabled:opacity-50"
                >
                  <span>End Chat</span>
                </button>
              ))}

            {status === "RESOLVED" && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadSession()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-3.5 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                <span>Start New Chat</span>
              </button>
            )}
          </div>

          {/* Pending Banner */}
          {status === "PENDING" && (
            <div className="flex items-center gap-2 border-b border-accent/40 bg-accent-container px-4 py-2.5 text-[12px] font-medium text-on-accent-container sm:px-5">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Your live support request is waiting for admin approval. You can
                leave a note below while waiting.
              </span>
            </div>
          )}

          {/* First Reply 1-Minute Auto-Close Countdown */}
          {firstReplyRemainingSec !== null && (
            <div className="flex items-center justify-between gap-3 border-b border-accent/40 bg-accent-container px-4 py-2.5 text-[12px] font-medium text-on-accent-container sm:px-5">
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  অনুগ্রহ করে ১ মিনিটের মধ্যে প্রথম রিপ্লাই দিন, অন্যথায় চ্যাটটি
                  স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যাবে।
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatCountdown(firstReplyRemainingSec)}
              </span>
            </div>
          )}

          {/* Messages */}
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
            {isLoading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-on-surface-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading support chat...</span>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.senderType === "SYSTEM") {
                  return (
                    <div key={msg.id} className="flex items-center gap-3 py-1">
                      <span className="h-px flex-1 bg-border" />
                      <span className="text-[11px] font-medium text-on-surface-muted">
                        {msg.body}
                      </span>
                      <span className="h-px flex-1 bg-border" />
                    </div>
                  );
                }

                const isUser = msg.senderType === "USER";
                const isAdmin = msg.senderType === "ADMIN";

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    {!isUser && (
                      <span className="text-[11px] font-semibold text-on-surface-muted">
                        {msg.senderName}
                      </span>
                    )}
                    <div
                      className={`max-w-[85%] px-4 py-2.5 text-[13px] leading-5 sm:max-w-[70%] ${
                        isUser
                          ? "bg-primary text-on-primary"
                          : isAdmin
                            ? "border border-success/30 bg-success-container text-success-text"
                            : "border border-border bg-surface text-on-surface"
                      }`}
                    >
                      {msg.paymentRef && (
                        <div className="mb-2 border border-border bg-surface p-2.5 text-[12px] text-on-surface tabular-nums">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                              <CreditCard className="h-3.5 w-3.5 shrink-0" />
                              <span>{msg.paymentRef.planName}</span>
                            </span>
                            <span className="font-semibold text-primary">
                              {formatTaka(msg.paymentRef.totalAmount)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-on-surface-muted">
                            {msg.paymentRef.durationDays} days &middot;{" "}
                            {msg.paymentRef.status}
                            {msg.paymentRef.bkashTrxId
                              ? ` · TrxID: ${msg.paymentRef.bkashTrxId}`
                              : ""}
                          </p>
                          <p className="text-[11px] text-on-surface-muted">
                            Invoice: {msg.paymentRef.invoiceNumber}
                          </p>
                        </div>
                      )}
                      {msg.body}
                    </div>
                    <span className="text-[11px] text-on-surface-muted tabular-nums">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}

            {isAdminTyping && (
              <div className="flex flex-col items-start gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">
                  {adminName ?? "Admin"}
                </span>
                <div className="inline-flex items-center gap-1 border border-border bg-surface px-4 py-2.5">
                  <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.25s]" />
                  <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted [animation-delay:-0.12s]" />
                  <span className="h-1.5 w-1.5 animate-bounce bg-on-surface-muted" />
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Composer */}
          {status === "RESOLVED" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/60 px-4 py-3 text-[13px] text-on-surface-muted sm:px-5">
              <span>
                {initiatedByAdmin
                  ? "This chat was ended by Admin. No further messages can be sent."
                  : "This chat session has been closed."}
              </span>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadSession()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                <span>Start New Chat</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-border bg-surface p-3 sm:p-4"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                onBlur={() => emitTyping(false)}
                disabled={isLoading}
                placeholder={
                  status === "LIVE"
                    ? "Message admin..."
                    : status === "PENDING"
                      ? "Add a note while waiting..."
                      : "Ask AI or type 'agent' for live admin..."
                }
                className="h-11 min-w-0 flex-1 border border-border-strong bg-surface-subtle px-3.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading || isSending || !draft.trim()}
                aria-label="Send message"
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          )}
        </section>

        {/* Right Info Rail */}
        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-3 border border-border bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
              Chat Status
            </h2>

            <ol className="flex flex-col gap-3 text-[13px]">
              {[
                { key: "BOT", label: "AI Assistant", icon: Bot },
                { key: "PENDING", label: "Pending Approval", icon: Clock },
                { key: "LIVE", label: "Live Admin", icon: Headset },
              ].map((step) => {
                const Icon = step.icon;
                const stepIdx = stepOrder.indexOf(step.key as SupportStatus);
                const isDone = stepIdx < currentIdx;
                const isActive = stepIdx === currentIdx;

                return (
                  <li key={step.key} className="flex items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center border ${
                        isActive
                          ? "border-primary bg-primary text-on-primary"
                          : isDone
                            ? "border-success/30 bg-success-container text-success-text"
                            : "border-border bg-surface-subtle text-on-surface-muted"
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span
                      className={
                        isActive
                          ? "font-semibold text-primary"
                          : isDone
                            ? "font-medium text-success-text"
                            : "text-on-surface-muted"
                      }
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="flex flex-col gap-3 border border-border bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
              Quick Questions
            </h2>

            <div className="flex flex-col gap-1.5">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  disabled={isLoading || isSending}
                  onClick={() => void sendText(topic)}
                  className="cursor-pointer border border-border bg-background px-3 py-2 text-left text-[13px] font-medium text-on-surface transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                >
                  {topic}
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
