"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Check, Clock, Send, X } from "lucide-react";

type SupportStatus = "Pending" | "Live" | "Resolved";

interface SupportMessage {
  id: string;
  sender: "customer" | "admin" | "system";
  text: string;
  time: string;
}

interface CustomerThread {
  id: string;
  customerName: string;
  initials: string;
  phone: string;
  status: SupportStatus;
  lastTime: string;
  messages: SupportMessage[];
}

const INITIAL_THREADS: CustomerThread[] = [
  {
    id: "ct-1",
    customerName: "Arif Rahman",
    initials: "AR",
    phone: "01712345678",
    status: "Pending",
    lastTime: "2m ago",
    messages: [
      {
        id: "cm-1",
        sender: "customer",
        text: "Need help with delivery delay for order #KS-4108.",
        time: "10:18 AM",
      },
      {
        id: "cm-2",
        sender: "system",
        text: "Customer requested live admin support.",
        time: "10:19 AM",
      },
    ],
  },
  {
    id: "ct-2",
    customerName: "Sadia Karim",
    initials: "SK",
    phone: "01819876543",
    status: "Live",
    lastTime: "10m ago",
    messages: [
      {
        id: "cm-3",
        sender: "customer",
        text: "Can I change my delivery address for #KS-4104?",
        time: "10:02 AM",
      },
      {
        id: "cm-4",
        sender: "admin",
        text: "Yes, please share the updated address here.",
        time: "10:05 AM",
      },
    ],
  },
  {
    id: "ct-3",
    customerName: "Nusrat Jahan",
    initials: "NJ",
    phone: "01677889900",
    status: "Resolved",
    lastTime: "Yesterday",
    messages: [
      {
        id: "cm-5",
        sender: "customer",
        text: "My refund for the cancelled sunglasses arrived. Thanks!",
        time: "Yesterday",
      },
      {
        id: "cm-6",
        sender: "admin",
        text: "Glad to help. Closing this chat now.",
        time: "Yesterday",
      },
    ],
  },
];

const STATUS_BADGE: Record<SupportStatus, string> = {
  Pending: "bg-accent-container text-on-accent-container",
  Live: "bg-success-container text-success-text",
  Resolved: "bg-surface-subtle text-on-surface-muted border border-border",
};

export function CustomerChatClient() {
  const [threads, setThreads] = useState<CustomerThread[]>(INITIAL_THREADS);
  const [activeId, setActiveId] = useState<string>(INITIAL_THREADS[0].id);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [draft, setDraft] = useState("");

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0];
  const pendingCount = threads.filter((t) => t.status === "Pending").length;

  const approveRequest = (id: string) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: "Live",
              lastTime: "Just now",
              messages: [
                ...t.messages,
                {
                  id: `sys-${Date.now()}`,
                  sender: "system",
                  text: "Admin joined the live chat.",
                  time: "Just now",
                },
              ],
            }
          : t
      )
    );
  };

  const resolveChat = (id: string) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: "Resolved",
              lastTime: "Just now",
              messages: [
                ...t.messages,
                {
                  id: `sys-${Date.now()}`,
                  sender: "system",
                  text: "Chat marked as resolved.",
                  time: "Just now",
                },
              ],
            }
          : t
      )
    );
  };

  const handleSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activeThread || activeThread.status !== "Live") return;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              lastTime: "Just now",
              messages: [
                ...t.messages,
                {
                  id: `cm-${Date.now()}`,
                  sender: "admin",
                  text,
                  time: "Just now",
                },
              ],
            }
          : t
      )
    );
    setDraft("");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Customer Chat
        </h1>
        {pendingCount > 0 && (
          <span className="bg-accent-container px-2.5 py-0.5 text-[12px] font-semibold text-on-accent-container tabular-nums">
            {pendingCount} Pending
          </span>
        )}
      </div>

      <section className="grid h-[calc(100vh-210px)] min-h-[520px] w-full grid-cols-1 overflow-hidden border border-border bg-surface shadow-card md:grid-cols-[310px_minmax(0,1fr)]">
        {/* Customer Queue */}
        <div
          className={`flex min-h-0 flex-col border-border md:border-r ${
            mobileShowChat ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="shrink-0 border-b border-border px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Support Queue
          </div>
          <ul className="flex-1 divide-y divide-border overflow-y-auto">
            {threads.map((thread) => {
              const isActive = thread.id === activeThread?.id;
              const lastMsg = thread.messages[thread.messages.length - 1];
              return (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(thread.id);
                      setMobileShowChat(true);
                    }}
                    className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                      isActive ? "bg-surface-subtle" : "hover:bg-surface-subtle/50"
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-[12px] font-semibold text-on-primary">
                      {thread.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold text-primary">
                          {thread.customerName}
                        </span>
                        <span className="shrink-0 text-[11px] text-on-surface-muted tabular-nums">
                          {thread.lastTime}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-on-surface-muted">
                        {lastMsg?.text}
                      </p>
                      <span
                        className={`mt-1.5 inline-block px-2 py-0.5 text-[10px] font-semibold uppercase leading-[14px] ${STATUS_BADGE[thread.status]}`}
                      >
                        {thread.status}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Active Support Chat */}
        {activeThread && (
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
                <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                  {activeThread.initials}
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-primary">
                    {activeThread.customerName}
                  </p>
                  <p className="text-[12px] text-on-surface-muted tabular-nums">
                    {activeThread.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeThread.status === "Pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => resolveChat(activeThread.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-3 text-[12px] font-semibold text-on-surface-muted hover:border-error/40 hover:text-error"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => approveRequest(activeThread.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-success px-3 text-[12px] font-semibold text-on-primary hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve &amp; Join</span>
                    </button>
                  </>
                )}

                {activeThread.status === "Live" && (
                  <button
                    type="button"
                    onClick={() => resolveChat(activeThread.id)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
                  >
                    <span>End Chat</span>
                  </button>
                )}
              </div>
            </div>

            {/* Messages */}
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
              {activeThread.messages.map((msg) => {
                if (msg.sender === "system") {
                  return (
                    <div key={msg.id} className="flex items-center gap-3 py-1">
                      <span className="h-px flex-1 bg-border" aria-hidden="true" />
                      <span className="text-[11px] font-medium text-on-surface-muted">
                        {msg.text}
                      </span>
                      <span className="h-px flex-1 bg-border" aria-hidden="true" />
                    </div>
                  );
                }

                const isAdmin = msg.sender === "admin";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1 ${
                      isAdmin ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-5 sm:max-w-[68%] ${
                        isAdmin
                          ? "bg-primary text-on-primary"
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
            </div>

            {/* Pending Banner or Composer */}
            {activeThread.status === "Pending" ? (
              <div className="flex items-center justify-between gap-3 border-t border-accent/40 bg-accent-container px-4 py-3 text-[13px] font-medium text-on-accent-container sm:px-5">
                <span className="inline-flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Approve request to start live chat</span>
                </span>
              </div>
            ) : activeThread.status === "Resolved" ? (
              <div className="border-t border-border bg-surface-subtle/60 px-4 py-3 text-center text-[13px] text-on-surface-muted">
                This support chat is resolved.
              </div>
            ) : (
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-border bg-surface p-3 sm:p-4"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a reply to customer..."
                  className="h-10 min-w-0 flex-1 border border-border-strong bg-surface-subtle px-3 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
