"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { AppNotification } from "@/types/civic";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/StateFeedback";

interface NotificationCentreProps {
  notifications: AppNotification[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onSelectIssue?: (issueId: string) => void;
  isLoading?: boolean;
  error?: string | null;
}

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function NotificationCentre({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onSelectIssue,
  isLoading = false,
  error = null,
}: NotificationCentreProps) {
  const [open, setOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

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
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const handleMarkAll = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await onMarkAllRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleNotificationClick = async (notification: AppNotification) => {
    if (!notification.isRead) {
      await onMarkRead(notification.id);
    }
    if (notification.issueId && onSelectIssue) {
      onSelectIssue(notification.issueId);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#263C56] bg-[#0B1F36] text-[#F5F8FF] transition-colors hover:border-[#3D8BFF]/60 hover:bg-[#152C48] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF] cursor-pointer"
      >
        <Bell className="h-5 w-5 text-[#63D8E8]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-r from-[#1769FF] to-[#13B8A6] px-1 text-[11px] font-bold text-[#F5F8FF] shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notification centre"
          className="fixed left-3 right-3 top-20 z-50 overflow-hidden rounded-2xl border border-[#263C56] bg-[#10243D] text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:z-40 sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-[#263C56] bg-[#0B1F36] px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#F5F8FF]">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="rounded-full border border-[#3D8BFF]/40 bg-[#1769FF]/20 px-2 py-0.5 text-xs font-semibold text-[#63D8E8]">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                disabled={markingAll}
                onClick={handleMarkAll}
                leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                className="h-7 px-2 text-xs text-[#63D8E8]"
              >
                {markingAll ? "Marking..." : "Mark all read"}
              </Button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-[#263C56] overflow-y-auto">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <div className="h-14 animate-pulse rounded-lg bg-[#152C48]" />
                <div className="h-14 animate-pulse rounded-lg bg-[#152C48]" />
              </div>
            ) : error ? (
              <div className="p-4 text-center text-xs text-red-400">
                {error}
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="You're all caught up"
                  message="Status updates on your reported issues will appear here."
                />
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleNotificationClick(n)}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-[#152C48] cursor-pointer ${
                    n.isRead ? "bg-[#10243D]" : "bg-[#1769FF]/10"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-sm ${
                        n.isRead
                          ? "font-medium text-[#A5B4C8]"
                          : "font-semibold text-[#F5F8FF]"
                      }`}
                    >
                      {n.title}
                    </span>
                    {!n.isRead && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#63D8E8]" />
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[#A5B4C8]">
                    {n.message}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#A5B4C8]/75">
                    <span>{formatRelativeTime(n.createdAt)}</span>
                    {n.issueId && (
                      <span className="inline-flex items-center gap-1 font-medium text-[#63D8E8]">
                        View issue <ExternalLink className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
