"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { INITIAL_ADMIN_SELLERS } from "@/data/sellers";

interface ChatMessage {
  id: string;
  sender: "admin" | "seller";
  text: string;
  time: string;
}

interface ConversationThread {
  sellerId: string;
  sellerName: string;
  initials: string;
  lastTime: string;
  unread: boolean;
  messages: ChatMessage[];
}

function buildInitialThreads(): ConversationThread[] {
  return INITIAL_ADMIN_SELLERS.map((seller, index) => ({
    sellerId: seller.id,
    sellerName: seller.name,
    initials: seller.initials,
    lastTime: index === 0 ? "10:15 AM" : index === 3 ? "Yesterday" : "Dec 21",
    unread: index === 0 || index === 3,
    messages:
      index === 0
        ? [
            {
              id: `m-${seller.id}-1`,
              sender: "seller",
              text: "Can you approve our winter hero banner request?",
              time: "10:08 AM",
            },
            {
              id: `m-${seller.id}-2`,
              sender: "admin",
              text: "Checking it now — we will update the status shortly.",
              time: "10:15 AM",
            },
          ]
        : index === 3
          ? [
              {
                id: `m-${seller.id}-1`,
                sender: "seller",
                text: "We submitted our store verification documents.",
                time: "Yesterday",
              },
            ]
          : [
              {
                id: `m-${seller.id}-1`,
                sender: "admin",
                text: `Hello ${seller.name}, let us know if you need any support.`,
                time: "Dec 21",
              },
            ],
  }));
}

export function AdminMessagesClient() {
  const searchParams = useSearchParams();
  const requestedSeller = searchParams.get("seller");

  const [threads, setThreads] = useState<ConversationThread[]>(() =>
    buildInitialThreads()
  );
  const [activeSellerId, setActiveSellerId] = useState<string>(() => {
    if (
      requestedSeller &&
      INITIAL_ADMIN_SELLERS.some((s) => s.id === requestedSeller)
    ) {
      return requestedSeller;
    }
    return INITIAL_ADMIN_SELLERS[0].id;
  });
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(
    Boolean(requestedSeller)
  );
  const [draft, setDraft] = useState("");

  const activeThread =
    threads.find((t) => t.sellerId === activeSellerId) ?? threads[0];

  const selectThread = (sellerId: string) => {
    setActiveSellerId(sellerId);
    setMobileShowChat(true);
    setThreads((prev) =>
      prev.map((t) => (t.sellerId === sellerId ? { ...t, unread: false } : t))
    );
  };

  const handleSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activeThread) return;

    setThreads((prev) =>
      prev.map((thread) =>
        thread.sellerId === activeThread.sellerId
          ? {
              ...thread,
              lastTime: "Just now",
              unread: false,
              messages: [
                ...thread.messages,
                {
                  id: `m-${Date.now()}`,
                  sender: "admin",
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
        Seller Chat
      </h1>

      <section className="grid h-[calc(100vh-210px)] min-h-[520px] w-full grid-cols-1 overflow-hidden border border-border bg-surface shadow-card md:grid-cols-[300px_minmax(0,1fr)]">
        {/* Seller List */}
        <div
          className={`flex min-h-0 flex-col border-border md:border-r ${
            mobileShowChat ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="shrink-0 border-b border-border px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
            Sellers
          </div>
          <ul className="flex-1 divide-y divide-border overflow-y-auto">
            {threads.map((thread) => {
              const isActive = thread.sellerId === activeThread?.sellerId;
              const lastMsg = thread.messages[thread.messages.length - 1];
              return (
                <li key={thread.sellerId}>
                  <button
                    type="button"
                    onClick={() => selectThread(thread.sellerId)}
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
                          {thread.sellerName}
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
            <div className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                aria-label="Back to sellers"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-primary md:hidden"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-on-primary">
                {activeThread.initials}
              </span>
              <p className="truncate text-[14px] font-semibold text-primary">
                {activeThread.sellerName}
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background/50 p-4 sm:p-5">
              {activeThread.messages.map((msg) => {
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

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-border bg-surface p-3 sm:p-4"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message to seller..."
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
