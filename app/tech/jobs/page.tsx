"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  Lock,
  MapPin,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationCenter";
import { HandyMascot } from "@/components/HandyMascot";
import { LightSwitchToggle } from "@/components/LightSwitchToggle";
import { TechGuidedTourModal } from "@/components/TechGuidedTourModal";
import { TechQuickGuideCard, openTechQuickGuide } from "@/components/TechQuickGuideCard";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import { OrderHistoryAndReceiptSection } from "@/components/OrderHistoryAndReceiptSection";
import { getEscrowFundPosition } from "@/lib/escrowDisplay";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { OnlineConsultSheet } from "@/components/OnlineConsultSheet";
import { UserAvatar } from "@/components/UserAvatar";
import {
  HAZARD_FLAG_CATEGORY_OPTIONS,
  extractBookingHazardFlag,
  resolveAcceptsOnlineConsult,
  type HazardFlagCategory,
  type OnlineConsultRecord,
} from "@/lib/consultDefaults";
import type { TradeCategory } from "@/types/database";
import {
  DEMO_HOMEOWNER_AVATAR,
  DEMO_TECHNICIAN_AVATAR,
  resolveTechnicianAvatarUrl,
} from "@/lib/avatars";
import { TECH_PRE_ARRIVAL_SAFETY_CHIPS } from "@/lib/consultSafety";
import {
  formatCountdown,
  getInitials,
  useDemoApp,
} from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import {
  formatRupiahLocale,
  localizeComplaint,
  localizeHazardCategory,
  localizeHazardNote,
  localizeSlotLabel,
  localizeSpecialty,
  localizeTechSafetyChips,
  resolveText,
} from "@/lib/demoLocalization";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { getBookingStatusMeta, getTechBookingRoute } from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";

export default function TechJobsPage() {
  const router = useRouter();
  const { t, tr, locale } = useLanguage();
  const {
    authUser,
    activeBookingId,
    liveBooking,
    liveBookingsRole,
    liveTechnicians,
    homeownerProfile,
    technicianProfile,
    isOnline,
    setIsOnline,
    pendingPayout,
    bookingStage,
    countdownSeconds,
    triageInput,
    triageResult,
    userLocation,
    selectedSlotLabel,
    selectedTechId,
    selectedTechName,
    selectedTechRating,
    issueReport,
    isMutating,
    acceptIncomingJob,
    declineIncomingJob,
    acceptDisputeRefund,
    escalateDisputeToCs,
    refreshBookings,
    authFetch,
  } = useDemoApp();

  const [submitting, setSubmitting] = useState(false);
  const [resolving, setResolving] = useState<"refund" | "cs" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");
  const [activeTab, setActiveTab] = useState<"onsite" | "consult">("onsite");

  function openChat(channel: "order" | "support" = "order") {
    setChatInitialChannel(channel);
    setChatOpen(true);
  }
  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "technician",
    liveBooking?.issue_report?.order_chat
  );

  // Online Tech Consultant opt-in toggle & Open Queue state
  const activeTechId =
    authUser?.role === "technician" && authUser.technicianId
      ? authUser.technicianId
      : selectedTechId;
  const currentTechRecord =
    liveTechnicians.find((t) => t.id === activeTechId) ?? null;
  const resolvedTechName =
    (authUser?.role === "technician" ? authUser.fullName : null) ||
    currentTechRecord?.name ||
    selectedTechName ||
    technicianProfile.fullName ||
    t("common.roleTechnician");
  const [acceptsConsult, setAcceptsConsult] = useState<boolean>(() =>
    resolveAcceptsOnlineConsult(
      activeTechId,
      currentTechRecord?.verification_profile,
      true
    )
  );
  const [togglingConsult, setTogglingConsult] = useState(false);
  const [consultNotice, setConsultNotice] = useState<
    string | BilingualText | null
  >(null);
  const [consultQueue, setConsultQueue] = useState<
    Array<{
      request_id: string;
      homeowner_name: string;
      issue_summary: string;
      job_brief: string;
      photo_url: string;
      trade_category: TradeCategory;
      online_consult: OnlineConsultRecord;
    }>
  >([]);
  const [consultActionId, setConsultActionId] = useState<string | null>(null);
  const [activeConsultItem, setActiveConsultItem] = useState<{
    requestId: string;
    tradeCategory: TradeCategory;
    issueSummary: string;
  } | null>(null);

  // Technician Missed Safety Hazard Flag (on-site booking)
  const [bookingHazardOpen, setBookingHazardOpen] = useState(false);
  const [bookingHazardCategory, setBookingHazardCategory] =
    useState<HazardFlagCategory>("live_electrical");
  // null = untouched default note, rendered in the active language
  const [bookingHazardNoteDraft, setBookingHazardNote] = useState<
    string | null
  >(null);
  const bookingHazardOption =
    HAZARD_FLAG_CATEGORY_OPTIONS.find(
      (opt) => opt.value === bookingHazardCategory
    ) ?? HAZARD_FLAG_CATEGORY_OPTIONS[0];
  const bookingHazardNote =
    bookingHazardNoteDraft ??
    localizeHazardNote(
      locale,
      bookingHazardOption.value,
      bookingHazardOption.defaultNote
    );
  const [flaggingBookingHazard, setFlaggingBookingHazard] = useState(false);
  const techArea =
    currentTechRecord?.area ||
    liveBooking?.technician?.area ||
    userLocation.area ||
    tr("Service Area", "Area Layanan");
  const techJobsCount =
    typeof currentTechRecord?.jobs_count === "number"
      ? currentTechRecord.jobs_count
      : 0;
  const techRating =
    typeof currentTechRecord?.rating === "number"
      ? currentTechRecord.rating
      : typeof liveBooking?.technician?.rating === "number"
        ? liveBooking.technician.rating
        : !authUser && selectedTechRating > 0
          ? selectedTechRating
          : null;
  const homeownerName = homeownerProfile.fullName || t("common.roleHomeowner");
  const dbStatus = liveBooking?.status ?? null;
  const statusMeta = getBookingStatusMeta(dbStatus, locale);
  const activeJobHref = dbStatus
    ? getTechBookingRoute(dbStatus)
    : bookingStage === "declined_report_required"
      ? "/tech/inspection-report"
      : "/tech/active-job";

  const jobsLabel = (count: number) =>
    locale === "id"
      ? t("common.jobsCount", { count })
      : `${count} job${count === 1 ? "" : "s"}`;

  async function handleAcceptRefund() {
    if (resolving || isMutating) return;
    setErrorMsg(null);
    setResolving("refund");
    const res = await acceptDisputeRefund();
    setResolving(null);
    if (!res.ok)
      setErrorMsg(
        res.error ||
          bi("Could not process refund.", "Pengembalian dana belum bisa diproses.")
      );
  }

  async function handleEscalateCs() {
    if (resolving || isMutating) return;
    setErrorMsg(null);
    setResolving("cs");
    const res = await escalateDisputeToCs(
      "Technician requested ToolMate Support mediation."
    );
    setResolving(null);
    if (!res.ok)
      setErrorMsg(
        res.error ||
          bi(
            "Could not escalate to support.",
            "Belum bisa meneruskan ke tim bantuan."
          )
      );
  }

  const isPendingVerification = isTechnicianPendingVerification(authUser);

  const fetchConsultQueue = useCallback(async () => {
    if (isPendingVerification) return;
    const techParam = authUser?.technicianId || selectedTechId;
    if (!techParam) return;
    try {
      const res = await authFetch(
        `/api/online-consult?mode=queue&technicianId=${encodeURIComponent(techParam)}`,
        { cache: "no-store" }
      );
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: {
          accepts_online_consult?: boolean;
          items?: typeof consultQueue;
        };
      } | null;
      if (res.ok && json?.ok && json.data) {
        if (typeof json.data.accepts_online_consult === "boolean") {
          setAcceptsConsult(json.data.accepts_online_consult);
        }
        if (Array.isArray(json.data.items)) {
          setConsultQueue(json.data.items);
        }
      }
    } catch {
      // Silent retry on next poll
    }
  }, [authFetch, authUser?.technicianId, isPendingVerification, selectedTechId]);

  useEffect(() => {
    if (isPendingVerification) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      void refreshBookings("technician");
      void fetchConsultQueue();
    });
    return () => {
      cancelled = true;
    };
  }, [isPendingVerification, refreshBookings, fetchConsultQueue]);

  useLiveSync({
    enabled:
      !isPendingVerification && (Boolean(authUser?.isVerified) || !authUser),
    intervalMs: 4500,
    onSync: async () => {
      await Promise.all([
        refreshBookings("technician", { silent: true, throwOnError: true }),
        fetchConsultQueue(),
      ]);
    },
  });

  async function handleToggleAcceptsConsult() {
    if (togglingConsult) return;
    const nextVal = !acceptsConsult;
    setTogglingConsult(true);
    setConsultNotice(null);
    try {
      const res = await authFetch("/api/technicians", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technician_id: authUser?.technicianId || selectedTechId,
          accepts_online_consult: nextVal,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        setConsultNotice(
          json?.error ||
            bi(
              "Unable to update Online Tech Consultant setting.",
              "Pengaturan Konsultan Teknis Online belum bisa diperbarui."
            )
        );
        return;
      }
      setAcceptsConsult(nextVal);
    } finally {
      setTogglingConsult(false);
    }
  }

  async function handleAcceptConsult(item: (typeof consultQueue)[number]) {
    if (consultActionId) return;
    setConsultActionId(item.request_id);
    setConsultNotice(null);
    try {
      const res = await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "accept",
          request_id: item.request_id,
          technician_id: authUser?.technicianId || selectedTechId,
          technician_name: selectedTechName || technicianProfile.fullName,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        setConsultNotice(
          json?.error ||
            bi(
              "Already taken by another Online Tech Consultant.",
              "Sudah diambil Konsultan Teknis Online lain."
            )
        );
        await fetchConsultQueue();
        return;
      }
      await fetchConsultQueue();
      setActiveConsultItem({
        requestId: item.request_id,
        tradeCategory: item.trade_category,
        issueSummary: item.issue_summary,
      });
    } finally {
      setConsultActionId(null);
    }
  }

  async function handleSkipConsult(requestId: string) {
    if (consultActionId) return;
    setConsultActionId(requestId);
    setConsultNotice(null);
    try {
      await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "skip",
          request_id: requestId,
          technician_id: authUser?.technicianId || selectedTechId,
        }),
      });
      setConsultQueue((prev) => prev.filter((q) => q.request_id !== requestId));
    } finally {
      setConsultActionId(null);
    }
  }

  async function handleFlagBookingHazard(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBookingId || flaggingBookingHazard) return;
    setFlaggingBookingHazard(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/hazard-flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "technician_booking",
          booking_id: activeBookingId,
          category: bookingHazardCategory,
          stabilization_note: bookingHazardNote.trim(),
          technician_id: authUser?.technicianId || selectedTechId,
          technician_name: selectedTechName || technicianProfile.fullName,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        setErrorMsg(
          json?.error ||
            bi(
              "Unable to send safety hazard alert.",
              "Peringatan bahaya belum bisa dikirim."
            )
        );
        return;
      }
      setBookingHazardOpen(false);
      await refreshBookings("technician");
    } finally {
      setFlaggingBookingHazard(false);
    }
  }

  if (isPendingVerification) {
    return <TechPendingVerificationGate />;
  }

  const initials = getInitials(resolvedTechName);
  const techAvatarUrl =
    authUser?.role === "technician" && authUser.avatarUrl
      ? authUser.avatarUrl
      : technicianProfile.avatarUrl ||
        resolveTechnicianAvatarUrl(activeTechId, currentTechRecord?.avatar_url) ||
        DEMO_TECHNICIAN_AVATAR;
  const homeownerAvatarUrl =
    homeownerProfile.avatarUrl || DEMO_HOMEOWNER_AVATAR;
  const canOpenOrderChat = canOpenOrderChatForStatus(dbStatus);
  const chatShortHomeownerName = getChatShortName(
    homeownerName,
    t("common.roleHomeowner")
  );
  const issuePhoto = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-ORDER";

  const techBooking = liveBookingsRole === "technician" ? liveBooking : null;
  const techFundPos = techBooking
    ? getEscrowFundPosition({
        bookingStatus: dbStatus,
        transactions: techBooking.escrow_transactions,
        totalQuote: techBooking.total_quote,
        role: "technician",
        locale,
      })
    : null;
  const stage1Tx = techBooking?.escrow_transactions?.find(
    (tx) => tx.stage === "INSPECTION_FEE"
  );
  const isStage1Paid =
    stage1Tx?.status === "HELD_IN_ESCROW" || stage1Tx?.status === "PAID_OUT";
  const isWaitingUnpaidPayment =
    dbStatus === "WAITING_TECH" && !isStage1Paid;
  const bookingHazardFlag = extractBookingHazardFlag(techBooking?.issue_report);
  const canFlagBookingHazard =
    Boolean(activeBookingId) &&
    (dbStatus === "WAITING_TECH" || dbStatus === "ACCEPTED") &&
    !triageResult.is_hazard &&
    !bookingHazardFlag?.flagged;
  const isAddressMasked =
    techBooking?.address_masked ??
    (bookingStage === "waiting_confirmation" ||
      bookingStage === "fallback_rebook");
  const displayMaskedArea =
    techBooking?.masked_area?.trim() ||
    userLocation.area ||
    tr("Nearby Area", "Area Sekitar");
  const displayFullAddress =
    !isAddressMasked && techBooking?.full_address?.trim()
      ? techBooking.full_address.trim()
      : null;

  async function handleAccept() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await acceptIncomingJob();
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            bi(
              "Unable to accept job right now.",
              "Tugas belum bisa diterima sekarang."
            )
        );
        return;
      }
      router.push("/tech/active-job");
    } catch {
      setErrorMsg(
        bi(
          "Connection issue while accepting this job. Please try again.",
          "Koneksi terganggu saat menerima tugas. Silakan coba lagi."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecline() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await declineIncomingJob();
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            bi(
              "Unable to decline job right now.",
              "Tugas belum bisa ditolak sekarang."
            )
        );
      }
    } catch {
      setErrorMsg(
        bi(
          "Connection issue while declining this job. Please try again.",
          "Koneksi terganggu saat menolak tugas. Silakan coba lagi."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Solid Dark Cocoa Header */}
      <header className="w-full bg-[var(--bg-header)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-9 text-white">
        <div className="w-full">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsOnline(!isOnline)}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-white/15 bg-white/10 px-3 text-[12.5px] font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline ? "bg-[#15803D]" : "bg-[#6B625E]"
                }`}
              />
              <span>
                {isOnline ? t("techJobs.onlineTaking") : tr("Offline · Not Taking Jobs", "Offline · Tidak Terima Tugas")}
              </span>
            </button>

            <div className="shrink-0">
              <NotificationBell darkSurface />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 text-left">
            <UserAvatar
              src={techAvatarUrl}
              name={resolvedTechName}
              initials={initials}
              size="lg"
              tone="dark"
              className="border-white/25"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate font-display text-[19px] font-extrabold text-white">
                  {resolvedTechName}
                </h1>
                <span
                  title={tr("3-Tier Verified", "Terverifikasi 3 Tahap")}
                  className="inline-flex shrink-0 items-center"
                >
                  <BadgeCheck
                    aria-label={tr("3-Tier Verified", "Terverifikasi 3 Tahap")}
                    strokeWidth={2}
                    className="h-4 w-4 shrink-0 text-[#22C55E]"
                  />
                </span>
              </div>
              <p className="mt-0.5 truncate text-[12.5px] text-white/80">
                {localizeSpecialty(locale, technicianProfile.specialty)} · {techArea}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  data-testid="tech-jobs-verified-pill"
                  className="inline-flex items-center rounded-md border border-[#22C55E]/35 bg-[#15803D]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#BBF7D0]"
                >
                  {tr("3-Tier Verified Technician", "Teknisi Terverifikasi 3 Tahap")}
                </span>
              </div>
            </div>
            <button
              type="button"
              data-testid="tech-guide-trigger"
              onClick={openTechQuickGuide}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11.5px] font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <BookOpen size={13} strokeWidth={2} className="shrink-0 text-white/90" />
              <span>{tr("Guide", "Panduan")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Overlapping Flat Sheet */}
      <main className="-mt-5 w-full flex-1 rounded-t-[20px] bg-[var(--bg-canvas)] px-5 pt-5 pb-28">
        {/* Elevated Tonal KPI Strip */}
        <section className="grid grid-cols-2 gap-3">
          <div className="tm-kpi-earnings relative overflow-hidden rounded-xl border p-3.5 text-left">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[3px] bg-[#E63E32]/80"
            />
            <div className="flex items-start gap-1.5 text-[11px] font-semibold leading-tight text-[var(--text-secondary)]">
              <span
                aria-hidden="true"
                className="mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
              />
              <span>{t("techJobs.protectedEarnings")}</span>
            </div>
            <div className="mt-1 font-display text-[18px] font-extrabold text-[var(--text-primary)]">
              {formatRupiahLocale(locale, pendingPayout)}
            </div>
            {techFundPos &&
              (techFundPos.isMediationPaused || techFundPos.isHoldWindow48h) && (
                <div
                  data-testid="tech-kpi-escrow-status"
                  className={`mt-1 text-[10.5px] font-bold leading-snug ${
                    techFundPos.isMediationPaused
                      ? "text-[var(--danger-fg)]"
                      : "text-[var(--warning-fg)]"
                  }`}
                >
                  {techFundPos.badge}
                </div>
              )}
          </div>
          <div className="tm-kpi-jobs relative overflow-hidden rounded-xl border p-3.5 text-left">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[3px] bg-[#F59E0B]/80"
            />
            <div className="flex items-start gap-1.5 text-[11px] font-semibold leading-tight text-[var(--text-secondary)]">
              <span
                aria-hidden="true"
                className="mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B]"
              />
              <span>
                {tr("Verified Jobs Done", "Tugas Selesai Terverifikasi")}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 font-display text-[18px] font-extrabold text-[var(--text-primary)]">
              {techJobsCount > 0 && techRating !== null ? (
                <>
                  <span className="whitespace-nowrap">{jobsLabel(techJobsCount)}</span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-bold text-[var(--text-secondary)]">
                    {techRating.toLocaleString(locale === "id" ? "id-ID" : "en-US", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                    <Star
                      size={13}
                      strokeWidth={1.75}
                      className="fill-[#F59E0B] text-[#F59E0B]"
                    />
                  </span>
                </>
              ) : techJobsCount > 0 ? (
                <span>{jobsLabel(techJobsCount)}</span>
              ) : (
                <span className="whitespace-nowrap">{tr("0 jobs · New", "0 tugas · Baru")}</span>
              )}
            </div>
          </div>
        </section>

        <TechQuickGuideCard className="mt-3.5" />

        {/* Unified 2-Tab Queue Panel (tab switcher seamlessly attached to queue content) */}
        <section
          data-testid="tech-jobs-queue-panel"
          className="mt-3.5 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
        >
          <div className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] p-1.5">
            <div className="grid grid-cols-2 gap-1.5" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "onsite"}
                data-testid="tech-onsite-tab"
                onClick={() => setActiveTab("onsite")}
                className={`flex min-h-10 items-center justify-center rounded-xl px-2.5 py-1.5 text-center font-display text-[12.5px] font-bold leading-tight transition-all focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                  activeTab === "onsite"
                    ? "bg-[#E63E32] text-white shadow-[0_4px_12px_rgba(230,62,50,0.28)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--text-primary)]"
                }`}
              >
                {t("techJobs.onsiteTab")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "consult"}
                data-testid="tech-online-consult-tab"
                onClick={() => setActiveTab("consult")}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-center font-display text-[12.5px] font-bold leading-tight transition-all focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                  activeTab === "consult"
                    ? "bg-[#E63E32] text-white shadow-[0_4px_12px_rgba(230,62,50,0.28)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{t("techJobs.consultTab")}</span>
                {consultQueue.length > 0 && (
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10.5px] font-extrabold ${
                      activeTab === "consult"
                        ? "bg-white text-[#E63E32]"
                        : "bg-[#E63E32] text-white"
                    }`}
                  >
                    {consultQueue.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {consultNotice && (
            <div className="mx-3.5 mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-left text-[12px] font-semibold text-[var(--text-primary)]">
              {resolveText(locale, consultNotice)}
            </div>
          )}

          <div className="p-3.5">
          {activeTab === "consult" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-left">
                <span className="min-w-0 text-[12.5px] font-bold text-[var(--text-primary)]">
                  {tr("Accept consults", "Terima konsultasi")} ·{" "}
                  <span className="whitespace-nowrap text-[var(--text-secondary)]">
                    {t("service.onlineConsultPrice")}
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  data-testid="tech-jobs-consult-toggle"
                  aria-checked={acceptsConsult}
                  aria-label={tr("Accept online consults", "Terima konsultasi online")}
                  disabled={togglingConsult}
                  onClick={() => void handleToggleAcceptsConsult()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11.5px] font-bold text-[var(--text-primary)] disabled:opacity-60"
                >
                  <span
                    className={`relative flex h-4 w-7 items-center rounded-md p-0.5 transition-colors ${
                      acceptsConsult ? "bg-[#15803D]" : "bg-[#6B625E]"
                    }`}
                  >
                    <span
                      className={`h-3 w-2.5 rounded-sm bg-[var(--bg-card)] transition-transform ${
                        acceptsConsult ? "translate-x-3" : "translate-x-0"
                      }`}
                    />
                  </span>
                  <span>{acceptsConsult ? t("common.on") : t("common.off")}</span>
                </button>
              </div>
              {consultQueue.length === 0 ? (
                <div className="py-1.5 text-left">
                  <div className="flex items-center gap-3">
                    <HandyMascot pose="idle" size={52} className="shrink-0" />
                    <div>
                      <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                        {acceptsConsult
                          ? tr("No Online Consults Waiting", "Belum Ada Konsultasi Online")
                          : tr("Online Consults Paused", "Konsultasi Online Dijeda")}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                        {acceptsConsult
                          ? tr(
                              "Paid low-risk consult requests in your trade category will appear here automatically.",
                              "Permintaan konsultasi berbayar sesuai keahlian Anda akan muncul di sini otomatis."
                            )
                          : tr(
                              "Turn it on above to receive paid chat requests for safe, minor fixes.",
                              "Nyalakan di atas untuk menerima chat berbayar perbaikan ringan yang aman."
                            )}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                consultQueue.map((item) => {
                  const isMineActive =
                    item.online_consult.status !== "WAITING_TECH";
                  return (
                    <section
                      key={item.request_id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                          {item.homeowner_name}
                        </span>
                        <span className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success-fg)]">
                          {tr("Rp 15,000 Paid", "Rp 15.000 Lunas")}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-start gap-3">
                        <img
                          src={item.photo_url}
                          alt={tr("Homeowner issue", "Masalah dari pemilik rumah")}
                          className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-bold text-[var(--text-primary)]">
                            {localizeComplaint(locale, item.issue_summary)}
                          </div>
                          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                            {localizeComplaint(locale, item.job_brief)}
                          </p>
                        </div>
                      </div>
                      {isMineActive ? (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveConsultItem({
                              requestId: item.request_id,
                              tradeCategory: item.trade_category,
                              issueSummary: item.issue_summary,
                            })
                          }
                          className="tm-tactile mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13px] font-bold text-white"
                        >
                          <MessageSquare size={14} strokeWidth={2} />
                          <span>{tr("Resume Consult Chat", "Lanjutkan Chat Konsultasi")}</span>
                        </button>
                      ) : (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={consultActionId !== null}
                            onClick={() => void handleSkipConsult(item.request_id)}
                            className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 font-display text-[13px] font-bold text-[var(--text-primary)] disabled:opacity-60"
                          >
                            {tr("Skip", "Lewati")}
                          </button>
                          <button
                            type="button"
                            disabled={consultActionId !== null}
                            onClick={() => void handleAcceptConsult(item)}
                            className="flex h-11 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                          >
                            {consultActionId === item.request_id
                              ? tr("Joining...", "Bergabung...")
                              : tr("Accept & Chat", "Terima & Chat")}
                          </button>
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </div>
          ) : (
          /* Incoming or Active Job Card */
          <div>
            {bookingStage === "idle" ? (
              <div className="py-1.5 text-left">
                <div className="flex items-center gap-3">
                  <HandyMascot pose="idle" size={56} className="shrink-0" />
                  <div>
                    <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      {tr("Waiting for New Requests", "Menunggu Permintaan Baru")}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                      {tr(
                        "No incoming jobs right now. Stay online and new nearby requests will appear here.",
                        "Belum ada tugas masuk. Tetap online, permintaan baru di sekitar Anda akan muncul di sini."
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : bookingStage === "fallback_rebook" ? (
              <div className="py-1.5 text-left">
                <div className="flex items-center gap-3">
                  <HandyMascot pose="waiting" size={56} className="shrink-0" />
                  <div>
                    <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      {tr("Request Reassigned", "Permintaan Dialihkan")}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                      {tr(
                        `Order #${shortOrderId} is queued for 1-Tap Rebook to another nearby specialist.`,
                        `Pesanan #${shortOrderId} sedang dialihkan ke teknisi lain di sekitar.`
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                    {dbStatus === "WAITING_TECH"
                      ? tr("New Job Request", "Permintaan Tugas Baru")
                      : dbStatus === "ACCEPTED"
                        ? tr("Job Accepted · Send Quote", "Tugas Diterima · Kirim Penawaran")
                        : dbStatus === "QUOTE_SENT"
                          ? tr("Quote Sent · Awaiting Approval", "Penawaran Terkirim · Menunggu Persetujuan")
                          : dbStatus === "IN_PROGRESS"
                            ? tr("Repair Approved · Upload Proof", "Perbaikan Disetujui · Unggah Bukti")
                            : dbStatus === "DECLINED_PENDING_REPORT"
                              ? tr("Quote Declined · Report Needed", "Penawaran Ditolak · Perlu Laporan")
                              : statusMeta.label}
                  </span>
                  {dbStatus === "WAITING_TECH" && (
                    <span className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--accent-primary)] bg-[var(--danger-bg)] px-2 text-[11.5px] font-bold text-[var(--accent-primary)]">
                      <Clock size={12} strokeWidth={1.75} />
                      <span>{formatCountdown(countdownSeconds)}</span>
                    </span>
                  )}
                </div>

                {/* Customer Summary */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div className="flex min-w-0 items-center gap-2">
                    <UserAvatar
                      src={homeownerAvatarUrl}
                      name={homeownerName}
                      size="xs"
                      tone="accent"
                    />
                    <div className="min-w-0 font-bold text-[var(--text-primary)]">
                      {homeownerName} · {displayMaskedArea}{" "}
                      <span className="whitespace-nowrap font-semibold text-[var(--text-secondary)]">
                        #{shortOrderId}
                      </span>
                    </div>
                  </div>
                  {isWaitingUnpaidPayment ? (
                    <span className="rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--warning-fg)]">
                      {tr("Waiting for homeowner payment", "Menunggu pembayaran pemilik rumah")}
                    </span>
                  ) : (
                    <span className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                      {tr("Rp 35,000 Paid · Protected", "Rp 35.000 Lunas · Terlindungi")}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                  <MapPin
                    size={13}
                    strokeWidth={1.65}
                    className="shrink-0 text-[var(--accent-primary)]"
                  />
                  <span>
                    {t("common.slot")} {localizeSlotLabel(locale, selectedSlotLabel)} · {displayMaskedArea}
                  </span>
                </div>

                {canOpenOrderChat && activeBookingId && (
                  <button
                    type="button"
                    data-testid="tech-jobs-chat-homeowner-btn"
                    onClick={() => openChat("order")}
                    className="tm-tactile mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 text-[12.5px] font-bold text-[var(--accent-primary)]"
                  >
                    <MessageSquare size={14} strokeWidth={2} />
                    <span>Chat {chatShortHomeownerName}</span>
                    {unreadChatCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1.5 text-[10px] font-extrabold text-white">
                        {unreadChatCount}
                      </span>
                    )}
                  </button>
                )}

                <div className="mt-3">
                  <AdminMediationBanner
                    mediation={techBooking?.issue_report?.admin_mediation}
                    dbStatus={dbStatus}
                    role="technician"
                    onOpenChat={
                      activeBookingId ? () => openChat("support") : undefined
                    }
                  />
                </div>

                {isAddressMasked ? (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 py-1 text-[11px] font-bold text-[var(--danger-fg)]">
                    <Lock size={12} strokeWidth={1.85} className="shrink-0" />
                    <span>
                      {tr(
                        "Exact street hidden until you accept",
                        "Alamat lengkap tersembunyi sampai Anda menerima pesanan"
                      )}
                    </span>
                  </div>
                ) : displayFullAddress ? (
                  <div className="mt-2 rounded-lg border border-[#15803D]/30 bg-[var(--success-bg)] px-3 py-2 text-left">
                    <div className="flex items-center gap-1 text-[10.5px] font-bold text-[var(--success-fg)]">
                      <ShieldCheck size={12} strokeWidth={1.9} />
                      <span>{tr("Full address unlocked", "Alamat lengkap terbuka")}</span>
                    </div>
                    <p className="mt-0.5 text-[12px] font-semibold text-[var(--text-primary)]">
                      {displayFullAddress}
                    </p>
                  </div>
                ) : null}

                {/* Field Photo & Handy AI Brief Box */}
                <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <div className="mb-2 text-[10.5px] font-extrabold tracking-wide text-[var(--text-secondary)]">
                    {tr("PRE-VISIT JOB BRIEF", "RINGKASAN TUGAS PRA-KUNJUNGAN")}
                  </div>
                  <div className="flex items-start gap-3">
                    <img
                      src={issuePhoto}
                      alt={tr("Homeowner uploaded issue", "Foto masalah dari pemilik rumah")}
                      className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {localizeComplaint(locale, triageResult.issue_summary)}
                      </div>
                      <p className="mt-0.5 text-[12px] leading-[1.4] text-[var(--text-secondary)]">
                        {localizeComplaint(locale, triageResult.job_brief)}
                      </p>
                    </div>
                  </div>
                  {triageResult.safety_alert && (
                    <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-[var(--danger-border)] bg-[var(--warning-bg)] p-2 text-[11.5px] font-semibold text-[var(--text-primary)]">
                      <AlertTriangle
                        size={14}
                        strokeWidth={1.75}
                        className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
                      />
                      <span>{localizeComplaint(locale, triageResult.safety_alert)}</span>
                    </div>
                  )}
                  {bookingHazardFlag?.flagged && (
                    <div className="mt-2.5 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2.5 text-[11.5px]">
                      <div className="font-bold text-[var(--danger-title)]">
                        {tr("Safety Hazard Flagged", "Bahaya Keselamatan Ditandai")} ·{" "}
                        {localizeHazardCategory(
                          locale,
                          bookingHazardFlag.category,
                          HAZARD_FLAG_CATEGORY_OPTIONS.find(
                            (opt) => opt.value === bookingHazardFlag.category
                          )?.label ?? "Safety Hazard"
                        )}
                      </div>
                      <p className="mt-0.5 text-[var(--text-primary)]">
                        {localizeComplaint(locale, bookingHazardFlag.stabilization_note)}
                      </p>
                    </div>
                  )}
                  {canFlagBookingHazard && !bookingHazardOpen && (
                    <button
                      type="button"
                      data-testid="tech-jobs-flag-hazard-btn"
                      onClick={() => setBookingHazardOpen(true)}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--danger-fg)] underline underline-offset-2"
                    >
                      <ShieldAlert size={13} strokeWidth={2} />
                      <span>{tr("Flag Safety Hazard", "Tandai Bahaya Keselamatan")}</span>
                    </button>
                  )}
                  {bookingHazardOpen && (
                    <form
                      onSubmit={handleFlagBookingHazard}
                      className="mt-2.5 space-y-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2.5"
                    >
                      <div className="text-[12px] font-bold text-[var(--danger-title)]">
                        {tr(
                          "Send Safety Alert (Order Stays Active)",
                          "Kirim Peringatan Bahaya (Pesanan Tetap Berjalan)"
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {HAZARD_FLAG_CATEGORY_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setBookingHazardCategory(opt.value);
                              setBookingHazardNote(null);
                            }}
                            className={`rounded-md border px-2.5 py-1.5 text-left text-[11.5px] font-bold ${
                              bookingHazardCategory === opt.value
                                ? "border-[var(--accent-primary)] bg-[var(--bg-card)] text-[var(--accent-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                            }`}
                          >
                            {localizeHazardCategory(locale, opt.value, opt.label)}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={bookingHazardNote}
                        onChange={(e) => setBookingHazardNote(e.target.value)}
                        className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11.5px] text-[var(--text-primary)]"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setBookingHazardOpen(false)}
                          className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[11.5px] font-bold text-[var(--text-secondary)]"
                        >
                          {t("common.cancel")}
                        </button>
                        <button
                          type="submit"
                          disabled={
                            flaggingBookingHazard ||
                            bookingHazardNote.trim().length < 5
                          }
                          className="h-8 flex-[1.5] rounded-lg bg-[var(--accent-primary)] text-[11.5px] font-bold text-white disabled:opacity-60"
                        >
                          {flaggingBookingHazard
                            ? tr("Sending...", "Mengirim...")
                            : tr("Send Safety Alert", "Kirim Peringatan")}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {errorMsg && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] font-semibold text-[var(--danger-title)]">
                    <AlertTriangle
                      size={15}
                      strokeWidth={1.75}
                      className="mt-0.5 shrink-0"
                    />
                    <span>{resolveText(locale, errorMsg)}</span>
                  </div>
                )}

                {submitting && (
                  <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3">
                    <ToolParadeLoader
                      size="sm"
                      label={tr("Updating job status...", "Memperbarui status tugas...")}
                    />
                  </div>
                )}

                {dbStatus === "DISPUTED" && (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-left">
                    <div className="text-[13px] font-extrabold text-[var(--danger-title)]">
                      {tr(
                        `Issue Reported by ${homeownerName} · Payout Paused`,
                        `${homeownerName} Melaporkan Masalah · Pencairan Ditahan`
                      )}
                    </div>
                    <p className="text-[11.5px] font-bold text-[var(--danger-fg)]">
                      {tr(
                        "Funds held (awaiting verification / mediation) — safely recorded in escrow, payout paused.",
                        "Dana ditahan (menunggu verifikasi / mediasi) — tercatat aman di sistem, belum cair."
                      )}
                    </p>
                    <p className="text-[12px] text-[var(--text-primary)]">
                      {issueReport?.description ||
                        liveBooking?.issue_report?.reason ||
                        tr(
                          "The homeowner reported an issue. Choose how to resolve below.",
                          "Pemilik rumah melaporkan masalah. Pilih cara penyelesaian di bawah."
                        )}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={resolving !== null || isMutating}
                        onClick={() => void handleAcceptRefund()}
                        className="flex h-10 items-center justify-center rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--danger-fg)] disabled:opacity-60"
                      >
                        {resolving === "refund"
                          ? tr("Refunding...", "Memproses pengembalian...")
                          : tr("Accept Refund", "Setujui Pengembalian Dana")}
                      </button>
                      <button
                        type="button"
                        disabled={resolving !== null || isMutating}
                        onClick={() => void handleEscalateCs()}
                        className="flex h-10 items-center justify-center rounded-xl bg-[var(--bg-header)] px-3 text-[12px] font-bold text-white disabled:opacity-60"
                      >
                        {resolving === "cs"
                          ? tr("Escalating...", "Meneruskan...")
                          : tr("Escalate to Support", "Teruskan ke Tim Bantuan")}
                      </button>
                    </div>
                  </div>
                )}

                {dbStatus === "UNDER_CS_REVIEW" && (
                  <div className="mt-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3 text-left text-[12px]">
                    <p className="font-bold text-[var(--warning-title)]">
                      {tr("Under ToolMate Support Review", "Sedang Ditinjau Tim Bantuan ToolMate")}
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      {tr(
                        "Funds held (awaiting verification / mediation) — recorded safely in escrow until support finishes review.",
                        "Dana ditahan (menunggu verifikasi / mediasi) — tercatat aman di sistem sampai tim bantuan selesai meninjau."
                      )}
                    </p>
                  </div>
                )}

                {dbStatus === "PENDING_CONFIRMATION" && (
                  <div
                    data-testid="tech-jobs-hold48-banner"
                    className="mt-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3 text-left text-[12px]"
                  >
                    <p className="font-bold text-[var(--warning-title)]">
                      {tr(
                        "Funds held (48-hour verification window)",
                        "Dana ditahan (masa tahan 48 jam — menunggu verifikasi)"
                      )}
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      {tr(
                        `Safely recorded in escrow. Payout releases to your account once ${homeownerName} confirms or after 48 hours.`,
                        `Tercatat aman di sistem. Dana cair ke rekening Anda setelah ${homeownerName} konfirmasi atau lewat 48 jam.`
                      )}
                    </p>
                  </div>
                )}

                {dbStatus === "WAITING_TECH" ? (
                  <div className="mt-4 space-y-2">
                    {isWaitingUnpaidPayment && (
                      <p className="text-[11.5px] font-semibold text-[var(--warning-fg)]">
                        {tr(
                          "Accept unlocks automatically once the homeowner finishes payment.",
                          "Tombol Terima aktif otomatis setelah pemilik rumah selesai membayar."
                        )}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={submitting || isMutating}
                        onClick={handleDecline}
                        className="flex h-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center font-display text-[13.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                      >
                        {tr("Decline", "Tolak")}
                      </button>
                      <button
                        type="button"
                        data-testid={
                          isWaitingUnpaidPayment
                            ? "tech-accept-disabled-unpaid"
                            : "tech-accept-job-btn"
                        }
                        disabled={
                          submitting || isMutating || isWaitingUnpaidPayment
                        }
                        onClick={handleAccept}
                        className="flex h-12 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[13.5px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-50"
                      >
                        {submitting
                          ? tr("Accepting...", "Menerima...")
                          : isWaitingUnpaidPayment
                            ? tr("Awaiting Payment", "Menunggu Pembayaran")
                            : tr("Accept Job", "Terima Tugas")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    <Link
                      href={activeJobHref}
                      className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[13.5px] font-bold text-white"
                    >
                      {dbStatus === "DECLINED_PENDING_REPORT"
                        ? tr("Submit Diagnostic Handover Report →", "Kirim Laporan Pemeriksaan →")
                        : tr("Open Job Details →", "Buka Detail Tugas →")}
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
          )}
          </div>
        </section>

        {/* Per-Order Job & Earnings History */}
        <OrderHistoryAndReceiptSection
          role="technician"
          activeBookingId={activeBookingId}
          className="mt-5"
        />

        {/* Quick Links */}
        <section className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-left font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
              {tr("Technician Tools", "Alat Teknisi")}
            </h2>
          </div>
            <div className="divide-y divide-[var(--border-divider)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
              <Link
                href="/tech/active-job"
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
                    <Wrench size={16} strokeWidth={1.65} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      {tr("Active Job & Quote Builder", "Tugas Berjalan & Penawaran")}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {tr(
                        "Send itemized quote & upload completion proof",
                        "Kirim penawaran rinci & unggah bukti selesai"
                      )}
                    </div>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={1.75} className="text-[var(--text-secondary)]" />
              </Link>

              <Link
                href="/tech/inspection-report"
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
                    <FileText size={16} strokeWidth={1.65} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      {tr("Diagnostic Handover Report", "Laporan Pemeriksaan")}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {tr(
                        "Inspection protection & carry-forward proof (Rp 35,000)",
                        "Bukti survei yang bisa dibawa pelanggan (Rp 35.000)"
                      )}
                    </div>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={1.75} className="text-[var(--text-secondary)]" />
              </Link>

              <Link
                href="/tech/schedule"
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
                    <CalendarDays size={16} strokeWidth={1.65} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      {tr("Manage Schedule Blocks", "Atur Jadwal Tutup")}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {tr(
                        "1-tap block offline jobs & working hours",
                        "Tutup jadwal 1-ketuk untuk pekerjaan di luar aplikasi"
                      )}
                    </div>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={1.75} className="text-[var(--text-secondary)]" />
              </Link>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left text-[12px] text-[var(--text-secondary)]">
              <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0 text-[var(--success-fg)]" />
              <span>
                {tr(
                  "Rp 35,000 inspection fees are protected even if homeowner declines full repair.",
                  "Biaya survei Rp 35.000 tetap terlindungi meski pemilik rumah menolak perbaikan penuh."
                )}
              </span>
            </div>
        </section>

        {/* 2.5D Tactile MCB Breaker Lever Switch (Very Bottom of Technician Home) */}
        <LightSwitchToggle className="mt-6" />
      </main>

      <TechGuidedTourModal />

      <ProChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={homeownerName}
        initialChannel={chatInitialChannel}
        bookingStatus={dbStatus}
        hasHazardFlag={Boolean(bookingHazardFlag?.flagged)}
        isHighRisk={Boolean(
          liveBooking?.service_request?.ai_triage_json?.is_hazard ??
            triageResult.is_hazard ??
            triageResult.safety_alert
        )}
        quickChips={localizeTechSafetyChips(locale, TECH_PRE_ARRIVAL_SAFETY_CHIPS)}
      />

      <OnlineConsultSheet
        open={activeConsultItem !== null}
        onClose={() => {
          setActiveConsultItem(null);
          void fetchConsultQueue();
        }}
        role="technician"
        requestId={activeConsultItem?.requestId ?? null}
        tradeCategory={activeConsultItem?.tradeCategory ?? "ac"}
        issueSummary={
          activeConsultItem?.issueSummary ??
          tr("Home Repair Issue", "Masalah Perbaikan Rumah")
        }
        technicianId={authUser?.technicianId || selectedTechId}
        technicianName={selectedTechName || technicianProfile.fullName}
      />
    </div>
  );
}
