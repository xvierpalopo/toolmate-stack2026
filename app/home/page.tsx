"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  MessageSquare,
  Snowflake,
  Wrench,
  Zap,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationCenter";
import { LightSwitchToggle } from "@/components/LightSwitchToggle";
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
import {
  getBookingStatusMeta,
  getHomeownerBookingRoute,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";

const SERVICES_LIST = [
  {
    label: "AC Repair",
    desc: "Leaks, weak cooling, wash",
    fee: "Rp 35,000",
    category: "ac",
    queryCategory: "AC",
    icon: Snowflake,
  },
  {
    label: "Plumbing",
    desc: "Pipe leaks, clogs, pump fix",
    fee: "Rp 35,000",
    category: "plumbing",
    queryCategory: "Plumbing",
    icon: Wrench,
  },
  {
    label: "Electrical",
    desc: "Tripping MCB, outlets, wiring",
    fee: "Rp 35,000",
    category: "electrical",
    queryCategory: "Electrical",
    icon: Zap,
  },
];

function renderCategoryIcon(category?: string | null) {
  if (category === "ac") return <Snowflake size={18} strokeWidth={1.75} />;
  if (category === "plumbing") return <Wrench size={18} strokeWidth={1.75} />;
  if (category === "electrical") return <Zap size={18} strokeWidth={1.75} />;
  return <ClipboardList size={18} strokeWidth={1.75} />;
}

export default function HomeownerHomePage() {
  const {
    activeBookingId,
    homeownerProfile,
    selectedTechName,
    bookingStage,
    liveBooking,
    countdownSeconds,
    triageResult,
    userLocation,
    liveGpsActive,
    setLocationModalOpen,
    refreshBookings,
  } = useDemoApp();
  const [chatOpen, setChatOpen] = useState(false);
  const { t, locale } = useLanguage();

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  const dbStatus = liveBooking?.status ?? null;
  const canChat = Boolean(
    activeBookingId && liveBooking && canOpenOrderChatForStatus(dbStatus)
  );
  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "homeowner",
    liveBooking?.issue_report?.order_chat
  );
  const chatShortTechName = getChatShortName(selectedTechName, "Pro");
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const stageLabel =
    bookingStage === "idle" || !dbStatus
      ? t("home.noActiveBooking")
      : dbStatus === "WAITING_TECH"
        ? t("home.waitingTech", {
            name: selectedTechName,
            time: formatCountdown(countdownSeconds),
          })
        : dbStatus === "ACCEPTED"
          ? t("home.acceptedVisit", { name: selectedTechName })
          : getBookingStatusMeta(dbStatus, locale).label;

  const activeCategory =
    liveBooking?.service_request?.ai_triage_json?.trade_category ??
    triageResult.trade_category;

  const bookingHref =
    bookingStage === "idle" || !dbStatus
      ? "/scan"
      : getHomeownerBookingRoute(dbStatus, {
          disputeOrigin: liveBooking?.issue_report?.dispute_origin ?? null,
          issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
          hasHandoverReport,
        });

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)]">
      {/* Solid Dark Cocoa GoPay-style Full-Width Header */}
      <header className="w-full bg-[var(--bg-header)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-9 text-white">
        <div className="w-full">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="tm-tactile inline-flex h-9 max-w-[58%] items-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3 text-left text-[12.5px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <MapPin
                size={14}
                strokeWidth={1.65}
                className="shrink-0 text-[var(--accent-primary)]"
              />
              <span className="truncate">{userLocation.area}</span>
              {liveGpsActive && (
                <span className="shrink-0 rounded border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[var(--success-fg)]">
                  Live GPS
                </span>
              )}
              <ChevronDown size={14} strokeWidth={1.65} className="shrink-0" />
            </button>

            <div className="shrink-0">
              <NotificationBell darkSurface />
            </div>
          </div>

          <div className="mt-5 text-left">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[12px] font-semibold text-[#D6CFCB]">
                    {t("home.hi", { name: homeownerProfile.fullName })}
                  </p>
                  <LanguageTogglePill variant="dark" className="shrink-0" />
                </div>
                <h1 className="mt-1 whitespace-pre-line font-display text-[22px] font-extrabold leading-[1.2] tracking-tight text-white">
                  {t("home.heroTitle")}
                </h1>
                <p className="mt-1.5 text-[13px] leading-snug text-[#E6E1DE]">
                  {t("home.heroSubtitle")}
                </p>
              </div>
              <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] p-1.5">
                <Image
                  src="/mascot/handy-idle.png"
                  alt="Handy mascot"
                  width={84}
                  height={84}
                  loading="eager"
                  unoptimized
                  style={{ width: "auto", height: "auto" }}
                  className="tm-handy-float max-h-[84px] max-w-[84px] object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.28)] select-none"
                />
              </div>
            </div>

            <Link
              href="/scan"
              data-tour="scan-cta"
              className="tm-tactile mt-4 flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-5 text-center font-display text-[14.5px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Camera size={17} strokeWidth={1.75} className="shrink-0" />
              <span>
                {locale === "id" ? (
                  t("home.scanCta")
                ) : (
                  <>Scan &amp; Consult Issue</>
                )}
              </span>
            </Link>

            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("toolmate:open-handy-ai"))
              }
              className="mt-2.5 flex w-full items-center justify-center py-1 text-center text-[12.5px] font-semibold text-[#E6E1DE] underline decoration-white/35 underline-offset-4 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              {t("home.askHandy")}
            </button>
          </div>
        </div>
      </header>

      {/* Light Content Sheet Overlapping Header */}
      <main className="-mt-4 flex-1 rounded-t-[24px] bg-[var(--bg-canvas)] px-5 pt-5 pb-12">
        <div className="w-full">
          <div className="grid grid-cols-1 gap-4">
            {/* Services: 1 vertical card with 3 flat rows */}
            <section data-tour="verified-pros">
              <h2 className="text-left font-display text-[15px] font-bold text-[var(--text-primary)]">
                {t("home.services")}
              </h2>
              <div className="mt-2 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] divide-y divide-[var(--border-divider)]">
                {SERVICES_LIST.map((svc, idx) => {
                  const Icon = svc.icon;
                  const svcLabel =
                    svc.category === "ac"
                      ? t("service.ac")
                      : svc.category === "plumbing"
                        ? t("service.plumbing")
                        : t("service.electrical");
                  const svcDesc =
                    svc.category === "ac"
                      ? t("service.acDesc")
                      : svc.category === "plumbing"
                        ? t("service.plumbingDesc")
                        : t("service.electricalDesc");
                  const svcFee = locale === "id" ? "Rp 35.000" : svc.fee;
                  return (
                    <Link
                      key={svc.category}
                      href={`/scan?category=${svc.queryCategory}`}
                      style={{ "--i": idx } as React.CSSProperties}
                      className="tm-fade-up tm-tactile active:scale-[0.97] flex items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                        <Icon size={18} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
                          {svcLabel}
                        </div>
                        <p className="truncate text-[12px] text-[var(--text-secondary)]">
                          {svcDesc} · {svcFee}
                        </p>
                      </div>
                      <ChevronRight
                        size={16}
                        strokeWidth={1.75}
                        className="shrink-0 text-[var(--text-secondary)]"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Active Booking */}
            <section>
              <h2 className="text-left font-display text-[15px] font-bold text-[var(--text-primary)]">
                {t("home.activeBooking")}
              </h2>
              <div className="mt-2 flex min-h-[74px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-3 text-left">
                <Link
                  href={bookingHref}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-0.5 transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                    {bookingStage === "idle" ? (
                      <Camera size={18} strokeWidth={1.75} />
                    ) : (
                      renderCategoryIcon(activeCategory)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
                      {bookingStage === "idle"
                        ? t("home.startNewRepair")
                        : `${
                            locale === "id" &&
                            /ac.*leak|leaking.*ac/i.test(triageResult.issue_summary)
                              ? "Unit Indoor AC Bocor Air"
                              : triageResult.issue_summary.replace("Indoor Unit ", "")
                          } · ${selectedTechName}`}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                      <Clock
                        size={12}
                        strokeWidth={1.65}
                        className="shrink-0 text-[var(--accent-primary)]"
                      />
                      <span className="truncate">{stageLabel}</span>
                    </div>
                  </div>
                  {!canChat && (
                    <ChevronRight
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0 text-[var(--text-secondary)]"
                    />
                  )}
                </Link>
                {canChat && (
                  <button
                    type="button"
                    data-testid="home-active-booking-chat-btn"
                    onClick={() => setChatOpen(true)}
                    aria-label={`Chat ${chatShortTechName}`}
                    className="tm-tactile relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 text-[12px] font-bold text-[var(--accent-primary)] transition-colors hover:opacity-90"
                  >
                    <MessageSquare size={14} strokeWidth={2} />
                    <span>Chat</span>
                    {unreadChatCount > 0 && (
                      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[10px] font-extrabold text-white">
                        {unreadChatCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </section>

            {/* 2.5D Tactile Wall Light Switch (Bottom of Homeowner Home) */}
            <LightSwitchToggle className="mt-2" />
          </div>

          <p className="mt-6 text-center text-[11.5px] font-medium text-[var(--text-secondary)]">
            {t("login.support")} · {userLocation.area || "Verified Home Repairs"}
          </p>
        </div>
      </main>

      {canChat && (
        <ProChatSheet
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          mode="pre_arrival"
          bookingId={activeBookingId}
          peerName={selectedTechName}
          bookingStatus={dbStatus}
          hasHazardFlag={Boolean(
            extractBookingHazardFlag(liveBooking?.issue_report)?.flagged
          )}
          isHighRisk={Boolean(
            liveBooking?.service_request?.ai_triage_json?.is_hazard ??
              triageResult.is_hazard ??
              triageResult.safety_alert
          )}
        />
      )}
    </div>
  );
}
