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
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { useLanguage } from "@/components/LanguageProvider";
import { localizeMessage, localizeRelativeDate } from "@/lib/demoLocalization";

function NotifIcon({ kind }: { kind: AppNotification["icon"] }) {
  switch (kind) {
    case "escrow":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
          <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "alert":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--warning-bg)] text-[#D97706]">
          <AlertTriangle size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "quote":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
          <FileText size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    case "job":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
          <Briefcase size={16} strokeWidth={1.75} className="shrink-0" />
        </span>
      );
    default:
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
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
  const { tr, locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);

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
    <div ref={containerRef} className="relative" data-i18n-native="true">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={tr("Open notifications", "Buka notifikasi")}
        aria-expanded={open}
        className={`relative flex h-9 w-9 items-center justify-center rounded-[10px] border transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          darkSurface
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        }`}
      >
        <Bell size={18} strokeWidth={1.75} />
        {preferences.orderAlerts && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-md bg-[var(--accent-primary)] px-1 text-center text-[10px] font-extrabold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] w-full max-w-[var(--tm-shell-w)] touch-none overscroll-contain bg-[#302421]/50"
          />

          <div
            role="dialog"
            aria-label={tr("Notifications", "Notifikasi")}
            className="fixed bottom-0 left-1/2 -translate-x-1/2 z-[70] flex max-h-[80dvh] w-full max-w-[var(--tm-shell-w)] flex-col overflow-hidden rounded-t-[24px] border-t border-x border-[var(--border-subtle)] bg-[var(--bg-card)] animate-sheet-up"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

            <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-divider)] px-4 py-3">
              <div className="text-left">
                <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  {tr("Notifications", "Notifikasi")}
                </h3>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  {!preferences.orderAlerts
                    ? tr(
                        "Order & quote alerts are paused",
                        "Notifikasi pesanan & penawaran dijeda"
                      )
                    : unreadCount > 0
                      ? tr(
                          `${unreadCount} unread update${unreadCount > 1 ? "s" : ""}`,
                          `${unreadCount} kabar belum dibaca`
                        )
                      : tr("All caught up", "Semua sudah dibaca")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <CheckCheck
                      size={12}
                      strokeWidth={1.65}
                      className="shrink-0"
                    />
                    <span>{tr("Mark read", "Tandai dibaca")}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={tr("Close notifications", "Tutup notifikasi")}
                  className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                >
                  <X size={14} strokeWidth={1.65} />
                </button>
              </div>
            </div>

            {!preferences.orderAlerts && (
              <div className="shrink-0 border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] px-4 py-2 text-left text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "Order & quote alerts are paused. Manage in",
                  "Notifikasi pesanan & penawaran dijeda. Atur di"
                )}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push("/profile");
                  }}
                  className="font-bold text-[var(--accent-primary)] underline"
                >
                  {tr("Profile Settings", "Pengaturan Profil")}
                </button>
                .
              </div>
            )}

            <div className="flex-1 min-h-0 divide-y divide-[var(--border-divider)] overflow-y-auto overscroll-contain px-2 py-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {visibleNotifications.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[var(--text-secondary)]">
                  {tr("No notifications yet.", "Belum ada notifikasi.")}
                </div>
              ) : (
                visibleNotifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors hover:bg-[var(--bg-subtle)] ${
                      item.read ? "opacity-75" : ""
                    }`}
                  >
                    <NotifIcon kind={item.icon} />
                    <div className="flex-1 min-w-0 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-[13px] font-bold text-[var(--text-primary)]">
                          {localizeMessage(locale, item.title)}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-[var(--text-subtle)]">
                          {localizeRelativeDate(locale, item.timeLabel)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-secondary)]">
                        {localizeMessage(locale, item.body)}
                      </p>
                    </div>
                    {!item.read && (
                      <span
                        aria-label={tr("Unread", "Belum dibaca")}
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)]"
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
