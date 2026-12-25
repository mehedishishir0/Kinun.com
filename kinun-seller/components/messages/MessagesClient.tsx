"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Send } from "lucide-react";

interface ChatMessage {
  id: string;
  sender: "seller" | "customer";
  text: string;
  time: string;
}

interface ConversationThread {
  id: string;
  customer: string;
  initials: string;
  orderRef: string;
  lastTime: string;
  unread: boolean;
  messages: ChatMessage[];
}

const INITIAL_THREADS: ConversationThread[] = [
  {
    id: "t-1",
    customer: "Arif Rahman",
    initials: "AR",
    orderRef: "#KS-4108",
    lastTime: "10:24 AM",
    unread: true,
    messages: [
      {
        id: "m-1",
        sender: "customer",
        text: "When will order #KS-4108 arrive in Dhanmondi?",
        time: "10:12 AM",
      },
      {
        id: "m-2",
        sender: "seller",
        text: "It is packed and scheduled for dispatch before 3 PM today.",
        time: "10:24 AM",
      },
    ],
  },
  {
    id: "t-2",
    customer: "Sadia Karim",
    initials: "SK",
    orderRef: "#KS-4104",
    lastTime: "Yesterday",
    unread: false,
    messages: [
      {
        id: "m-3",
        sender: "customer",
        text: "Is the Merino Overshirt true to size?",
        time: "Yesterday",
      },
      {
        id: "m-4",
        sender: "seller",
        text: "Yes, regular tailored fit. Size M works best for 38–40 chest.",
        time: "Yesterday",
      },
    ],
  },
  {
    id: "t-3",
    customer: "Tanvir Hasan",
    initials: "TH",
    orderRef: "#KS-4098",
    lastTime: "Dec 22",
    unread: false,
    messages: [
      {
        id: "m-5",
        sender: "customer",
        text: "Thanks! Please include the invoice inside the parcel.",
        time: "Dec 22",
      },
      {
        id: "m-6",
        sender: "seller",
        text: "Done, the printed invoice is attached inside.",
        time: "Dec 22",
      },
    ],
  },
];

export function MessagesClient() {
  const [threads, setThreads] = useState<ConversationThread[]>(INITIAL_THREADS);
  const [activeId, setActiveId] = useState<string>(INITIAL_THREADS[0].id);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [draft, setDraft] = useState("");

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0];

  const selectThread = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, unread: false } : t))
    );
  };

  const handleSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activeThread) return;

    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === activeThread.id
          ? {
              ...thread,
              lastTime: "Just now",
              messages: [
                ...thread.messages,
                {
                  id: `m-${Date.now()}`,
                  sender: "seller",
                  text,
                  time: "Just now",
                },
              ],
            }
          : thread
      )
    );
    setDraft("");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Messages
      </h1>

      <section className="grid h-[calc(100vh-210px)] min-h-[520px] w-full grid-cols-1 overflow-hidden border border-border bg-surface shadow-card md:grid-cols-[300px_minmax(0,1fr)]">
        {/* Conversation List */}
        <div
          className={`flex min-h-0 flex-col border-border md:border-r ${
            mobileShowChat ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="shrink-0 border-b border-border px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Inbox
          </div>
          <ul className="flex-1 divide-y divide-border overflow-y-auto">
            {threads.map((thread) => {
              const isActive = thread.id === activeThread?.id;
              const lastMsg = thread.messages[thread.messages.length - 1];
              return (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => selectThread(thread.id)}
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
                          {thread.customer}
                        </span>
                        <span className="shrink-0 text-[11px] text-on-surface-muted tabular-nums">
                          {thread.lastTime}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] text-on-surface-muted">
                          {lastMsg?.text}
                        </span>
                        {thread.unread && (
                          <span className="h-2 w-2 shrink-0 bg-accent" />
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
        {activeThread && (
          <div
            className={`flex min-h-0 flex-col ${
              mobileShowChat ? "flex" : "hidden md:flex"
            }`}
          >
            {/* Chat Header */}
            <div className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                aria-label="Back to inbox"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-primary md:hidden"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                {activeThread.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-primary">
                  {activeThread.customer}
                </p>
                <p className="text-[12px] text-on-surface-muted tabular-nums">
                  {activeThread.orderRef}
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
              {activeThread.messages.map((msg) => {
                const isSeller = msg.sender === "seller";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1 ${
                      isSeller ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-5 sm:max-w-[68%] ${
                        isSeller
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

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-border bg-surface p-3 sm:p-4"
            >
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Write a reply..."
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
          </div>
        )}
      </section>
    </div>
  );
}
