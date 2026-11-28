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
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
          <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "alert":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#D97706]">
          <AlertTriangle size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "quote":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
          <FileText size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "job":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
          <Briefcase size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    default:
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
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
        className={`relative flex h-9 w-9 items-center justify-center rounded-[10px] border transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          darkSurface
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
        }`}
      >
        <Bell size={18} strokeWidth={1.75} />
        {preferences.orderAlerts && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-md bg-[#E63E32] px-1 text-center text-[10px] font-extrabold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[65] bg-[#302421]/50 @3xl:hidden"
          />

          <div
            role="dialog"
            aria-label="Notifications"
            className="fixed inset-x-0 bottom-0 z-[70] flex max-h-[80dvh] flex-col overflow-hidden rounded-t-[24px] border border-[#E6E1DE] bg-white animate-sheet-up @3xl:absolute @3xl:inset-auto @3xl:right-0 @3xl:top-11 @3xl:w-[360px] @3xl:max-h-[440px] @3xl:rounded-[16px]"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE] @3xl:hidden" />

            <div className="flex shrink-0 items-center justify-between border-b border-[#EFECE9] px-4 py-3">
              <div className="text-left">
                <h3 className="font-display text-[15px] font-bold text-[#302421]">
                  Notifications
                </h3>
                <p className="text-[11.5px] text-[#6B625E]">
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
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E6E1DE] bg-[#F6F6F6] px-2.5 text-[11px] font-bold text-[#E63E32] transition-colors hover:bg-[#FAF8F7]"
                  >
                    <CheckCheck
                      size={12}
                      strokeWidth={1.65}
                      className="shrink-0"
                    />
                    <span>Mark read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] @3xl:hidden"
                >
                  <X size={14} strokeWidth={1.65} />
                </button>
              </div>
            </div>

            {!preferences.orderAlerts && (
              <div className="shrink-0 border-b border-[#EFECE9] bg-[#FAF8F7] px-4 py-2 text-left text-[11.5px] text-[#6B625E]">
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

            <div className="flex-1 min-h-0 divide-y divide-[#EFECE9] overflow-y-auto overscroll-contain px-2 py-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {visibleNotifications.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#6B625E]">
                  No notifications yet.
                </div>
              ) : (
                visibleNotifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors hover:bg-[#FAF8F7] ${
                      item.read ? "opacity-75" : ""
                    }`}
                  >
                    <NotifIcon kind={item.icon} />
                    <div className="flex-1 min-w-0 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-[13px] font-bold text-[#302421]">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-[#9C928E]">
                          {item.timeLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] leading-snug text-[#6B625E]">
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
