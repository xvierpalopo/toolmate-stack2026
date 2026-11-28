"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCheck,
  CheckCircle2,
  FileText,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  useDemoApp,
  type AppNotification,
} from "@/components/DemoAppProvider";

function NotifIcon({ kind }: { kind: AppNotification["icon"] }) {
  switch (kind) {
    case "escrow":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F0FDF4] text-[#16A34A]">
          <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "alert":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FEF3C7] text-[#D97706]">
          <AlertTriangle size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "quote":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF1EC] text-[#E63E32]">
          <FileText size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "job":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFD5CF] text-[#E63E32]">
          <Briefcase size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    default:
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F0FDF4] text-[#16A34A]">
          <CheckCircle2 size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
  }
}

export function NotificationBell({
  darkSurface = false,
}: {
  darkSurface?: boolean;
}) {
  const router = useRouter();
  const {
    activeRole,
    notifications,
    preferences,
    markNotificationRead,
    markAllNotificationsRead,
  } = useDemoApp();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleNotifications = notifications.filter(
    (n) => n.role === activeRole || n.role === "both"
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleItemClick(item: AppNotification) {
    markNotificationRead(item.id);
    setOpen(false);
    router.push(item.href);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open notifications"
        aria-expanded={open}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
          darkSurface
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        }`}
      >
        <Bell size={18} strokeWidth={1.75} />
        {preferences.orderAlerts && unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E63E32] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-[#302421]/40 @3xl:hidden"
          />

          {/* Mobile Bottom Sheet + Desktop Anchored Popover */}
          <div
            role="dialog"
            aria-label="Notifications"
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[75dvh] flex-col rounded-t-[26px] border border-[#EFE3DE] bg-white shadow-card animate-sheet-up @3xl:absolute @3xl:inset-auto @3xl:right-0 @3xl:top-12 @3xl:w-[360px] @3xl:max-h-[440px] @3xl:rounded-[20px]"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#E3D6D1] @3xl:hidden" />

            <div className="flex items-center justify-between border-b border-[#EFE3DE] px-4 py-3">
              <div>
                <h3 className="font-display text-[15px] font-bold text-[#302421]">
                  Notifications
                </h3>
                <p className="text-[11.5px] text-[#7A6A65]">
                  {!preferences.orderAlerts
                    ? "Order & quote alerts are paused"
                    : unreadCount > 0
                      ? `${unreadCount} unread update${unreadCount > 1 ? "s" : ""}`
                      : "All caught up"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFF1EC] px-2.5 py-1 text-[11px] font-bold text-[#E63E32] hover:bg-[#FFD5CF]"
                  >
                    <CheckCheck size={12} strokeWidth={1.65} className="shrink-0" />
                    Mark all as read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3ECE9] text-[#302421] @3xl:hidden"
                >
                  <X size={14} strokeWidth={1.65} />
                </button>
              </div>
            </div>

            {!preferences.orderAlerts && (
              <div className="border-b border-[#EFE3DE] bg-[#FFF8F5] px-4 py-2 text-[11.5px] text-[#7A6A65]">
                Order &amp; quote alerts are paused. Manage in{" "}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push("/profile");
                  }}
                  className="font-bold text-[#E63E32] underline"
                >
                  Profile Settings
                </button>
                .
              </div>
            )}

            <div className="flex-1 divide-y divide-[#F3E9E5] overflow-y-auto px-2 py-1 pb-[max(12px,env(safe-area-inset-bottom))]">
              {visibleNotifications.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#7A6A65]">
                  No notifications yet.
                </div>
              ) : (
                visibleNotifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 rounded-[14px] p-3 text-left transition-colors hover:bg-[#FFF8F5] ${
                      item.read ? "opacity-80" : "bg-[#FFF8F5]/70"
                    }`}
                  >
                    <NotifIcon kind={item.icon} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-[13px] font-bold text-[#302421]">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-[#A8968F]">
                          {item.timeLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] leading-snug text-[#7A6A65]">
                        {item.body}
                      </p>
                    </div>
                    {!item.read && (
                      <span
                        aria-label="Unread"
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#E63E32]"
                      />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
