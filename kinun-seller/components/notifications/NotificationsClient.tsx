"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  ImagePlus,
  MessageSquare,
  ShoppingCart,
  Star,
  Wallet,
} from "lucide-react";

type NotifCategory = "order" | "message" | "review" | "ad" | "payout";

interface SellerNotification {
  id: string;
  title: string;
  time: string;
  category: NotifCategory;
  unread: boolean;
  href: string;
}

const INITIAL_NOTIFICATIONS: SellerNotification[] = [
  {
    id: "sn-1",
    title: "New order #KS-4108 placed by Arif Rahman",
    time: "12 min ago",
    category: "order",
    unread: true,
    href: "/orders",
  },
  {
    id: "sn-2",
    title: "New message from Arif Rahman",
    time: "28 min ago",
    category: "message",
    unread: true,
    href: "/messages",
  },
  {
    id: "sn-3",
    title: "Arif Rahman left a 5-star review",
    time: "2 hr ago",
    category: "review",
    unread: true,
    href: "/reviews",
  },
  {
    id: "sn-4",
    title: "Hero banner is now live on homepage",
    time: "Yesterday",
    category: "ad",
    unread: false,
    href: "/hero-ads",
  },
  {
    id: "sn-5",
    title: "Payout of ৳42,800 settled",
    time: "Dec 20",
    category: "payout",
    unread: false,
    href: "/payouts",
  },
];

const CATEGORY_ICON = {
  order: ShoppingCart,
  message: MessageSquare,
  review: Star,
  ad: ImagePlus,
  payout: Wallet,
};

export function NotificationsClient() {
  const [items, setItems] =
    useState<SellerNotification[]>(INITIAL_NOTIFICATIONS);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const visibleItems = useMemo(() => {
    if (filter === "unread") return items.filter((item) => item.unread);
    return items;
  }, [items, filter]);

  const unreadCount = items.filter((item) => item.unread).length;

  const markAllRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  const markOneRead = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    );
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Notifications
          </h1>
          {unreadCount > 0 && (
            <span className="bg-primary px-2 py-0.5 text-[12px] font-semibold leading-4 text-on-primary tabular-nums">
              {unreadCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex border border-border bg-surface-subtle p-0.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`cursor-pointer px-3 py-1 text-[12px] font-semibold ${
                filter === "all"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-primary"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`cursor-pointer px-3 py-1 text-[12px] font-semibold ${
                filter === "unread"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-primary"
              }`}
            >
              Unread
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      <section className="w-full overflow-hidden border border-border bg-surface shadow-card">
        {visibleItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <Bell className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
            <p className="text-[14px] text-on-surface-muted">
              No unread notifications
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {visibleItems.map((item) => {
              const Icon = CATEGORY_ICON[item.category];
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => markOneRead(item.id)}
                    className={`flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-subtle/60 ${
                      item.unread ? "bg-surface-subtle/35" : ""
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-surface-subtle text-primary">
                      <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14px] leading-5 ${
                          item.unread
                            ? "font-semibold text-primary"
                            : "font-medium text-on-surface"
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="text-[12px] text-on-surface-muted tabular-nums">
                        {item.time}
                      </span>
                    </div>

                    {item.unread && (
                      <span
                        aria-label="Unread"
                        className="h-2.5 w-2.5 shrink-0 bg-accent"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
