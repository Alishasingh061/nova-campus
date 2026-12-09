"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellOff, CalendarDays, CheckSquare, MessageSquareWarning, Settings } from "lucide-react";
import type { NotificationItem } from "../lib/portal-data";

const TYPE_ICONS = {
  complaint: MessageSquareWarning,
  attendance: CheckSquare,
  schedule: CalendarDays,
  system: Settings,
} as const;

export default function NotificationsClient({
  items,
  unreadCount,
}: {
  items: NotificationItem[];
  unreadCount: number;
}) {
  const router = useRouter();
  const [markingAll, setMarkingAll] = useState(false);

  async function markAllRead() {
    setMarkingAll(true);
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      router.refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  async function markOneRead(notificationId: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ notificationId }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={markingAll}
            onClick={() => void markAllRead()}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-60"
          >
            <BellOff size={14} aria-hidden="true" />
            {markingAll ? "Marking…" : `Mark all ${unreadCount} as read`}
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center shadow-xs">
          <Bell size={32} className="mx-auto text-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-ink">No notifications yet</p>
          <p className="mt-1 text-xs text-muted">
            You will see alerts for attendance warnings, complaint updates, and schedule changes here.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const Icon = TYPE_ICONS[item.type];
            return (
              <div
                key={item.id}
                className={`flex items-start gap-4 rounded-2xl border p-4 transition-colors ${
                  item.isRead
                    ? "border-line bg-surface/60"
                    : "border-brand/20 bg-brand-soft/40"
                }`}
              >
                <div
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
                    item.isRead ? "bg-canvas" : "bg-brand-soft"
                  }`}
                >
                  <Icon
                    size={18}
                    aria-hidden="true"
                    className={item.isRead ? "text-muted" : "text-brand"}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className={`text-sm font-semibold ${item.isRead ? "text-muted" : "text-ink"}`}>
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted">
                      {new Date(item.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <p className="mt-0.5 text-sm text-muted">{item.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {item.link && (
                      <Link
                        href={item.link}
                        onClick={() => !item.isRead && void markOneRead(item.id)}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        View details →
                      </Link>
                    )}
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void markOneRead(item.id)}
                        className="text-xs text-muted hover:text-ink hover:underline"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
