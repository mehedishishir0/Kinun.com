"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  ImagePlus,
  Loader2,
  Shield,
  ShoppingCart,
  Star,
  Store,
} from "lucide-react";
import { type AppNotification } from "@/components/notifications/NotificationBell";
import { apiRequest } from "@/lib/api";
import { getNotificationsSocket } from "@/lib/notifications-socket";

const TYPE_ICON = {
  ORDER: ShoppingCart,
  STORE: Store,
  REVIEW: Star,
  AD: ImagePlus,
  SUBSCRIPTION: Shield,
  SYSTEM: Bell,
};

function formatTime(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AdminNotificationsClient() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<{ notifications: AppNotification[]; unreadCount: number }>(
      "/notifications?limit=50",
      { method: "GET" }
    )
      .then((res) => {
        if (!active) return;
        setItems(res.notifications ?? []);
        setUnreadCount(res.unreadCount ?? 0);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const socket = getNotificationsSocket();
    const onNew = (incoming: AppNotification) => {
      if (!active) return;
      setItems((prev) =>
        prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev]
      );
      setUnreadCount((prev) => prev + 1);
    };
    socket.on("notification:new", onNew);

    return () => {
      active = false;
      socket.off("notification:new", onNew);
    };
  }, []);

  const visibleItems = useMemo(() => {
    if (filter === "unread") return items.filter((item) => !item.isRead);
    return items;
  }, [items, filter]);

  const markAllRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    apiRequest("/notifications/read-all", { method: "PATCH" }).catch(
      () => undefined
    );
  };

  const markOneRead = (id: string) => {
    const target = items.find((n) => n.id === id);
    if (!target || target.isRead) return;
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    apiRequest(`/notifications/${id}/read`, { method: "PATCH" }).catch(
      () => undefined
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
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-on-surface-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading notifications...</span>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <Bell className="h-6 w-6 text-on-surface-muted" strokeWidth={1.75} />
            <p className="text-[14px] text-on-surface-muted">
              {filter === "unread"
                ? "No unread notifications"
                : "No notifications yet"}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {visibleItems.map((item) => {
              const Icon = TYPE_ICON[item.type] ?? Bell;
              return (
                <li
                  key={item.id}
                  className={`flex items-start gap-3.5 px-5 py-4 transition-colors ${
                    item.isRead ? "bg-surface" : "bg-accent-container/25"
                  }`}
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border border-border bg-surface text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold leading-5 text-primary">
                      {item.href ? (
                        <Link
                          href={item.href}
                          onClick={() => markOneRead(item.id)}
                          className="hover:underline"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </p>
                    {item.body && (
                      <p className="mt-0.5 text-[13px] text-on-surface-muted">
                        {item.body}
                      </p>
                    )}
                    <p className="mt-1 text-[12px] text-on-surface-muted tabular-nums">
                      {formatTime(item.createdAt)}
                    </p>
                  </div>
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => markOneRead(item.id)}
                      className="shrink-0 cursor-pointer border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-primary hover:border-primary"
                    >
                      Mark Read
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
