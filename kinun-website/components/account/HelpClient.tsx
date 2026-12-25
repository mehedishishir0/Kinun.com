"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bot,
  Check,
  Clock,
  Headset,
  Send,
  UserCheck,
  X,
} from "lucide-react";

type ChatMode = "ai" | "pending" | "live";

interface SupportMessage {
  id: string;
  sender: "user" | "ai" | "admin" | "system";
  text: string;
  time: string;
}

const ESCALATION_KEYWORDS = [
  "admin",
  "agent",
  "human",
  "real person",
  "live chat",
  "representative",
  "support team",
  "operator",
  "manush",
  "talk to someone",
  "connect me",
  "need admin",
  "admin need",
];

const QUICK_TOPICS = [
  "Track my order",
  "Delivery fee",
  "Return policy",
  "Payment methods",
  "Talk to an admin",
];

function nowLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function wantsAdmin(input: string): boolean {
  const lower = input.toLowerCase();
  return ESCALATION_KEYWORDS.some((kw) => lower.includes(kw));
}

function getAiReply(input: string): string {
  const lower = input.toLowerCase();

  if (lower.includes("order") || lower.includes("track") || lower.includes("2048")) {
    return "Your latest order #VM-2048 is currently shipped and expected to arrive before 6 PM today. Order #VM-2039 is being packed.";
  }
  if (lower.includes("delivery") || lower.includes("shipping") || lower.includes("fee") || lower.includes("charge")) {
    return "Delivery is ৳70 inside Dhaka (1–2 days) and ৳150 outside Dhaka (3–5 days).";
  }
  if (lower.includes("return") || lower.includes("refund") || lower.includes("exchange")) {
    return "You can request a return or exchange within 14 days of delivery for unused items in original packaging.";
  }
  if (lower.includes("payment") || lower.includes("bkash") || lower.includes("nagad") || lower.includes("cod")) {
    return "We accept Visa, Mastercard, bKash, Nagad, and Cash on Delivery.";
  }
  if (lower.includes("promo") || lower.includes("coupon") || lower.includes("discount")) {
    return "You can apply valid promo codes directly in your Cart under Order Summary.";
  }
  if (lower.includes("hi") || lower.includes("hello") || lower.includes("hey")) {
    return "Hello! How can I help you today? Ask about orders, delivery, returns, or type 'admin' to request live support.";
  }

  return "I can help with orders, delivery fees, returns, and payments. If you need direct assistance, type 'talk to admin' to request a live agent.";
}

function getAdminReply(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes("order") || lower.includes("2048") || lower.includes("2039")) {
    return "I checked your account — #VM-2048 is with the Dhaka courier hub and I have flagged it for priority delivery.";
  }
  if (lower.includes("refund") || lower.includes("return") || lower.includes("cancel")) {
    return "I can start that request right away. Please confirm your order ID and reason.";
  }
  return "Got it — I am looking into this for you now and will confirm shortly.";
}

const INITIAL_MESSAGES: SupportMessage[] = [
  {
    id: "init-1",
    sender: "ai",
    text: "Hi Arif, I am Veloce AI Assistant. Ask me about orders, delivery, or returns — or type 'admin' anytime to connect with a live agent.",
    time: "Just now",
  },
];

export function HelpClient() {
  const [mode, setMode] = useState<ChatMode>("ai");
  const [messages, setMessages] = useState<SupportMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const replyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping, mode]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const appendMessage = (
    sender: SupportMessage["sender"],
    text: string
  ) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `${sender}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        text,
        time: nowLabel(),
      },
    ]);
  };

  const requestAdminHandoff = () => {
    if (mode !== "ai") return;
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setIsTyping(false);
    setMode("pending");
    appendMessage(
      "system",
      "Admin support requested. Waiting for approval..."
    );
  };

  const approveAdminRequest = () => {
    if (mode !== "pending") return;
    setMode("live");
    appendMessage("system", "Tanvir (Admin) joined the live chat.");
    setIsTyping(true);
    replyTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
      appendMessage(
        "admin",
        "Hi Arif, this is Tanvir from Veloce Support. I have reviewed your chat — how can I assist you?"
      );
      replyTimerRef.current = null;
    }, 650);
  };

  const cancelPendingRequest = () => {
    setMode("ai");
    appendMessage(
      "system",
      "Request cancelled. You are back with AI Assistant."
    );
  };

  const endLiveChat = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setIsTyping(false);
    setMode("ai");
    appendMessage(
      "system",
      "Live chat ended. You are now chatting with AI Assistant."
    );
  };

  const sendText = (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    appendMessage("user", text);
    setDraft("");

    if (mode === "pending") {
      return;
    }

    if (mode === "ai") {
      if (wantsAdmin(text)) {
        setIsTyping(true);
        replyTimerRef.current = window.setTimeout(() => {
          setIsTyping(false);
          appendMessage(
            "ai",
            "Sure, I am forwarding your request to an admin agent. Please wait for approval."
          );
          setMode("pending");
          appendMessage(
            "system",
            "Admin support requested. Waiting for approval..."
          );
          replyTimerRef.current = null;
        }, 550);
        return;
      }

      setIsTyping(true);
      replyTimerRef.current = window.setTimeout(() => {
        setIsTyping(false);
        appendMessage("ai", getAiReply(text));
        replyTimerRef.current = null;
      }, 650);
      return;
    }

    // Live admin mode
    setIsTyping(true);
    replyTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
      appendMessage("admin", getAdminReply(text));
      replyTimerRef.current = null;
    }, 800);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendText(draft);
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Help &amp; Support
        </h1>

        <span
          className={`inline-flex items-center gap-2 px-3 py-1 text-[12px] font-semibold ${
            mode === "live"
              ? "bg-success-container text-success-text"
              : mode === "pending"
                ? "bg-accent-container text-on-accent-container"
                : "bg-primary-container text-primary"
          }`}
        >
          <span
            className={`h-2 w-2 ${
              mode === "live"
                ? "bg-success"
                : mode === "pending"
                  ? "animate-pulse bg-accent"
                  : "bg-primary"
            }`}
          />
          <span>
            {mode === "live"
              ? "Live Admin Connected"
              : mode === "pending"
                ? "Pending Approval"
                : "AI Assistant"}
          </span>
        </span>
      </div>

      <div className="grid w-full grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* Main Chat Surface */}
        <section className="flex h-[calc(100vh-210px)] min-h-[520px] flex-col overflow-hidden border border-border bg-surface shadow-card">
          {/* Chat Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center ${
                  mode === "live"
                    ? "bg-primary text-on-primary"
                    : mode === "pending"
                      ? "bg-accent-container text-on-accent-container"
                      : "bg-surface-subtle text-primary"
                }`}
              >
                {mode === "live" ? (
                  <Headset className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : mode === "pending" ? (
                  <Clock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Bot className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </span>

              <div>
                <p className="text-[14px] font-semibold text-primary">
                  {mode === "live"
                    ? "Tanvir — Support Admin"
                    : mode === "pending"
                      ? "Waiting for Admin"
                      : "Veloce AI Assistant"}
                </p>
                <p className="text-[12px] text-on-surface-muted">
                  {mode === "live"
                    ? "Live chat active"
                    : mode === "pending"
                      ? "Request sent for approval"
                      : "Instant replies"}
                </p>
              </div>
            </div>

            {mode === "ai" && (
              <button
                type="button"
                onClick={requestAdminHandoff}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-3.5 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <Headset className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Connect Admin</span>
              </button>
            )}

            {mode === "pending" && (
              <button
                type="button"
                onClick={cancelPendingRequest}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border px-3 text-[12px] font-semibold text-on-surface-muted transition-colors hover:border-error/40 hover:text-error"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}

            {mode === "live" && (
              <button
                type="button"
                onClick={endLiveChat}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border px-3 text-[12px] font-semibold text-on-surface-muted transition-colors hover:border-error/40 hover:text-error"
              >
                <span>End Chat</span>
              </button>
            )}
          </div>

          {/* Pending Approval Banner */}
          {mode === "pending" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-accent/40 bg-accent-container px-4 py-3 text-[13px] text-on-accent-container sm:px-5">
              <span className="inline-flex items-center gap-2 font-medium">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Request pending admin approval</span>
              </span>

              <button
                type="button"
                onClick={approveAdminRequest}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Approve (Demo)</span>
              </button>
            </div>
          )}

          {/* Message Feed */}
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
            {messages.map((msg) => {
              if (msg.sender === "system") {
                return (
                  <div
                    key={msg.id}
                    className="flex items-center gap-3 py-1"
                  >
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                    <span className="text-[11px] font-medium text-on-surface-muted">
                      {msg.text}
                    </span>
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                  </div>
                );
              }

              const isUser = msg.sender === "user";
              const isAdmin = msg.sender === "admin";

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 ${
                    isUser ? "items-end" : "items-start"
                  }`}
                >
                  {!isUser && (
                    <span className="text-[11px] font-semibold text-on-surface-muted">
                      {isAdmin ? "Tanvir (Admin)" : "AI Assistant"}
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
                    {msg.text}
                  </div>
                  <span className="text-[11px] text-on-surface-muted tabular-nums">
                    {msg.time}
                  </span>
                </div>
              );
            })}

            {isTyping && (
              <div className="flex flex-col items-start gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">
                  {mode === "live" ? "Tanvir (Admin)" : "AI Assistant"}
                </span>
                <div className="inline-flex items-center gap-1 border border-border bg-surface px-4 py-3">
                  <span className="h-1.5 w-1.5 animate-pulse bg-on-surface-muted" />
                  <span className="h-1.5 w-1.5 animate-pulse bg-on-surface-muted [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse bg-on-surface-muted [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-border bg-surface p-3 sm:p-4"
          >
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                mode === "live"
                  ? "Message admin..."
                  : mode === "pending"
                    ? "Add a note while waiting..."
                    : "Ask AI or type 'admin' for live chat..."
              }
              className="h-11 min-w-0 flex-1 border border-border-strong bg-surface-subtle px-3.5 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>

        {/* Right Info Rail */}
        <aside className="flex flex-col gap-4">
          {/* Status Steps */}
          <section className="flex flex-col gap-3 border border-border bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
              Chat Status
            </h2>

            <ol className="flex flex-col gap-3 text-[13px]">
              {[
                { key: "ai", label: "AI Assistant", icon: Bot },
                { key: "pending", label: "Pending Approval", icon: Clock },
                { key: "live", label: "Live Admin", icon: Headset },
              ].map((step) => {
                const Icon = step.icon;
                const order = ["ai", "pending", "live"];
                const currentIdx = order.indexOf(mode);
                const stepIdx = order.indexOf(step.key);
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
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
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

          {/* Quick Topics */}
          <section className="flex flex-col gap-3 border border-border bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
              Quick Topics
            </h2>

            <div className="flex flex-col gap-1.5">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => sendText(topic)}
                  className="cursor-pointer border border-border bg-background px-3 py-2 text-left text-[13px] font-medium text-on-surface transition-colors hover:border-primary hover:text-primary"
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
