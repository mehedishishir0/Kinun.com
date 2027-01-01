"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { useSellerAuth } from "@/components/auth/SellerAuthContext";
import { apiRequest } from "@/lib/api";
import { getNotificationsSocket } from "@/lib/notifications-socket";

export interface AppNotification {
  id: string;
  type: "ORDER" | "STORE" | "REVIEW" | "AD" | "SUBSCRIPTION" | "SYSTEM";
  title: string;
  body: string | null;
  href: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function NotificationBell() {
  const { user } = useSellerAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    apiRequest<{ notifications: AppNotification[]; unreadCount: number }>(
      "/notifications?limit=10",
      { method: "GET" }
    )
      .then((res) => {
        if (!active) return;
        setItems(res.notifications ?? []);
        setUnreadCount(res.unreadCount ?? 0);
      })
      .catch(() => undefined);

    const socket = getNotificationsSocket();
    const onNew = (incoming: AppNotification) => {
      if (!active) return;
      setItems((prev) =>
        prev.some((n) => n.id === incoming.id)
          ? prev
          : [incoming, ...prev].slice(0, 10)
      );
      setUnreadCount((prev) => prev + 1);
    };
    socket.on("notification:new", onNew);

    return () => {
      active = false;
      socket.off("notification:new", onNew);
    };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  if (!user) return null;

  const handleMarkRead = async (item: AppNotification) => {
    setOpen(false);
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      apiRequest(`/notifications/${item.id}/read`, { method: "PATCH" }).catch(
        () => undefined
      );
    }
    if (item.href) router.push(item.href);
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    apiRequest("/notifications/read-all", { method: "PATCH" }).catch(
      () => undefined
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-on-surface transition-colors hover:border-primary hover:text-primary"
      >
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold leading-none text-on-primary tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[320px] overflow-hidden rounded-lg border border-border bg-surface shadow-card-hover sm:w-[340px]">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-[13px] font-semibold text-primary">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-on-surface-muted hover:text-primary"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-[340px] divide-y divide-border overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-on-surface-muted">
                No notifications yet.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleMarkRead(item)}
                  className={`flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-surface-subtle ${
                    item.isRead ? "bg-surface" : "bg-accent-container/25"
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.isRead ? "bg-transparent" : "bg-accent"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium leading-[18px] text-primary">
                      {item.title}
                    </span>
                    {item.body && (
                      <span className="mt-0.5 block line-clamp-2 text-[12px] leading-4 text-on-surface-muted">
                        {item.body}
                      </span>
                    )}
                    <span className="mt-1 block text-[11px] text-on-surface-muted/80 tabular-nums">
                      {formatTimeAgo(item.createdAt)}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-border bg-surface-subtle/50 px-4 py-2 text-center text-[12px] font-semibold text-primary hover:text-accent"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
