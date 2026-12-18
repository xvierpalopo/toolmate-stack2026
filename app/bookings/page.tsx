"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  Clock,
  Lock,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  extractBookingHazardFlag,
  getHazardCategoryLabel,
} from "@/lib/consultDefaults";
import { DepokMap } from "@/components/DepokMap";
import { NotificationBell } from "@/components/NotificationCenter";
import { EscrowAuditTrail } from "@/components/EscrowAuditTrail";
import {
  BookingReceiptSheet,
  OrderHistoryAndReceiptSection,
} from "@/components/OrderHistoryAndReceiptSection";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import { getEscrowFundPosition } from "@/lib/escrowDisplay";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { UserAvatar } from "@/components/UserAvatar";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { FALLBACK_TECHNICIANS } from "@/lib/demoFallback";
import {
  formatCountdown,
  useDemoApp,
} from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  formatRupiahLocale,
  localizeComplaint,
  localizeHazardCategory,
  localizeHazardNote,
  localizeSpecialty,
} from "@/lib/demoLocalization";
import {
  getBookingStatusMeta,
  getHomeownerBookingRoute,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";

export default function BookingsTrackingPage() {
  const router = useRouter();
  const { locale, tr } = useLanguage();
  const {
    authUser,
    activeRole,
    activeBookingId,
    liveBooking,
    selectedTechId,
    selectedTechName,
    selectedTechInitials,
    selectedTechAvatarUrl,
    selectedTechSpecialty,
    selectedTechRating,
    homeownerProfile,
    triageResult,
    userLocation,
    countdownSeconds,
    bookingStage,
    quoteItems,
    serverTotalQuote,
    serverRemainingAmount,
    liveTechnicians,
    isOutsideDepokPilot,
    nearestServiceHub,
    setLocationModalOpen,
    startNewRepair,
    refreshBookings,
    refreshTechnicians,
    cancelUnpaidBooking,
    expireBookingSla,
  } = useDemoApp();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [safetyChatOpen, setSafetyChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");
  const openChat = useCallback((channel: "order" | "support" = "order") => {
    setChatInitialChannel(channel);
    setSafetyChatOpen(true);
  }, []);
  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "homeowner",
    liveBooking?.issue_report?.order_chat
  );
  const chatShortTechName = getChatShortName(selectedTechName, "Pro");
  const [arrivedPreparingQuote, setArrivedPreparingQuote] = useState(false);
  const [cancellingUnpaid, setCancellingUnpaid] = useState(false);
  const [cancelUnpaidError, setCancelUnpaidError] = useState<string | null>(
    null
  );
  const autoAdvanceRef = useRef(false);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const autoExpireTriggeredForRef = useRef<string | null>(null);

  useEffect(() => {
    void refreshBookings("homeowner");
    void refreshTechnicians("all");
  }, [refreshBookings, refreshTechnicians]);

  const safeSeconds = Math.max(0, countdownSeconds);
  const progressPct = Math.max(
    4,
    Math.min(100, Math.round((safeSeconds / 900) * 100))
  );

  const mapSource =
    liveTechnicians.length > 0 ? liveTechnicians : FALLBACK_TECHNICIANS;
  const mapTechs = mapSource;
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-ORDER";

  const dbStatus = liveBooking?.status ?? null;

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, []);

  const handleTechArrived = useCallback(() => {
    if (
      authUser ||
      activeRole !== "homeowner" ||
      dbStatus !== "ACCEPTED" ||
      autoAdvanceRef.current
    ) {
      return;
    }
    autoAdvanceRef.current = true;
    setArrivedPreparingQuote(true);
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      void refreshBookings("homeowner", { silent: true });
    }, 1500);
  }, [activeRole, authUser, dbStatus, refreshBookings]);
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const statusMeta = getBookingStatusMeta(dbStatus, locale);
  const primaryRoute = getHomeownerBookingRoute(dbStatus, {
    disputeOrigin: liveBooking?.issue_report?.dispute_origin ?? null,
    issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
    hasHandoverReport,
  });

  const stage1Tx = liveBooking?.escrow_transactions?.find(
    (tx) => tx.stage === "INSPECTION_FEE"
  );
  const bookingHazardFlag = extractBookingHazardFlag(liveBooking?.issue_report);
  const isStage1Paid =
    stage1Tx?.status === "HELD_IN_ESCROW" || stage1Tx?.status === "PAID_OUT";
  const isAwaitingInspectionPayment =
    dbStatus === "WAITING_TECH" && !isStage1Paid;

  const activeFundPos = liveBooking
    ? getEscrowFundPosition({
        bookingStatus: dbStatus,
        transactions: liveBooking.escrow_transactions,
        totalQuote: liveBooking.total_quote ?? serverTotalQuote,
        role: "homeowner",
        locale,
      })
    : null;

  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

  useLiveSync({
    enabled: isBookingNonTerminal && !cancellingUnpaid,
    intervalMs: 4500,
    onSync: async () => {
      await refreshBookings("homeowner", { silent: true, throwOnError: true });
    },
  });

  // Auto-expire SLA exactly once when timer hits 00:00 on a paid WAITING_TECH booking
  useEffect(() => {
    if (
      dbStatus !== "WAITING_TECH" ||
      !isStage1Paid ||
      !liveBooking?.id ||
      !liveBooking.expires_at
    ) {
      return;
    }
    const expiresMs = new Date(liveBooking.expires_at).getTime();
    if (!Number.isFinite(expiresMs)) return;
    if (safeSeconds > 0 || Date.now() < expiresMs) return;
    if (autoExpireTriggeredForRef.current === liveBooking.id) return;

    autoExpireTriggeredForRef.current = liveBooking.id;
    void (async () => {
      const res = await expireBookingSla();
      if (res.ok) {
        router.push("/bookings/fallback");
      }
    })();
  }, [
    dbStatus,
    isStage1Paid,
    liveBooking?.id,
    liveBooking?.expires_at,
    safeSeconds,
    expireBookingSla,
    router,
  ]);

  async function handleCancelUnpaidRequest() {
    if (cancellingUnpaid || !activeBookingId) return;
    setCancelUnpaidError(null);
    setCancellingUnpaid(true);
    const res = await cancelUnpaidBooking(activeBookingId);
    setCancellingUnpaid(false);
    if (!res.ok) {
      setCancelUnpaidError(
        res.error || "Unable to cancel this request right now."
      );
    }
  }

  const techAccepted =
    dbStatus === "ACCEPTED" ||
    dbStatus === "QUOTE_SENT" ||
    dbStatus === "DECLINED_PENDING_REPORT" ||
    dbStatus === "HANDOVER_REVIEW" ||
    dbStatus === "HANDOVER_COMPLETED" ||
    dbStatus === "IN_PROGRESS" ||
    dbStatus === "PENDING_CONFIRMATION" ||
    dbStatus === "DISPUTED" ||
    dbStatus === "UNDER_CS_REVIEW" ||
    dbStatus === "COMPLETED";

  const showSlaCountdown = dbStatus === "WAITING_TECH" && isStage1Paid;

  const serverMaskedArea =
    liveBooking?.masked_area?.trim() || userLocation.area;
  const serverFullAddress =
    liveBooking?.full_address?.trim() || userLocation.address;
  const isMaskedForTech =
    typeof liveBooking?.address_masked === "boolean" &&
    liveBooking.address_masked
      ? true
      : !techAccepted;

  const quoteReady =
    dbStatus === "QUOTE_SENT" ||
    dbStatus === "DECLINED_PENDING_REPORT" ||
    dbStatus === "HANDOVER_REVIEW" ||
    dbStatus === "HANDOVER_COMPLETED" ||
    dbStatus === "IN_PROGRESS" ||
    dbStatus === "PENDING_CONFIRMATION" ||
    dbStatus === "DISPUTED" ||
    dbStatus === "UNDER_CS_REVIEW" ||
    dbStatus === "COMPLETED";

  const repairDone =
    dbStatus === "PENDING_CONFIRMATION" || dbStatus === "COMPLETED";

  const statusCardSubtitle =
    dbStatus === "WAITING_TECH"
      ? tr("1-Tap Rebook unlocks automatically if missed", "Pindah Teknisi 1-Tap terbuka otomatis jika terlewat")
      : dbStatus === "REBOOK_REQUIRED"
        ? tr("Your Rp 35,000 carries over with zero extra charge", "Biaya Rp 35.000 Anda diteruskan tanpa biaya tambahan")
        : dbStatus === "ACCEPTED"
          ? tr("30-min travel buffer locked · Preparing on-site check", "Jeda perjalanan 30 mnt dikunci · Menyiapkan pengecekan")
          : dbStatus === "QUOTE_SENT"
            ? tr("Review parts & labor before approving repair", "Tinjau rincian suku cadang & jasa sebelum menyetujui")
            : dbStatus === "DECLINED_PENDING_REPORT"
              ? tr(
                  `${selectedTechName} is preparing your diagnostic report`,
                  `${selectedTechName} sedang menyiapkan laporan diagnosa Anda`
                )
              : dbStatus === "HANDOVER_REVIEW"
                ? tr("Inspect the report before releasing Rp 35,000", "Periksa laporan sebelum mencairkan Rp 35.000")
                : dbStatus === "HANDOVER_COMPLETED"
                  ? tr("Rp 35,000 released · Report ready to carry forward", "Rp 35.000 dicairkan · Laporan siap diteruskan")
                  : dbStatus === "IN_PROGRESS"
                    ? tr("Repair underway · Payment held with protection", "Perbaikan berlangsung · Dana ditahan terlindungi")
                    : dbStatus === "PENDING_CONFIRMATION"
                      ? tr("Review completion proof to release payment", "Periksa bukti selesai untuk mencairkan pembayaran")
                      : dbStatus === "DISPUTED"
                        ? tr("Funds paused while your issue is being resolved", "Pencairan ditahan selama kendala diselesaikan")
                        : dbStatus === "UNDER_CS_REVIEW"
                          ? tr("ToolMate Support is mediating · Funds stay protected", "Tim bantuan ToolMate memediasi · Dana tetap terlindungi")
                          : dbStatus === "REFUNDED"
                            ? tr("Your payment has been refunded in full", "Pembayaran Anda telah dikembalikan penuh")
                            : tr("Payment released · Thank you for using ToolMate", "Pembayaran dicairkan · Terima kasih telah memakai ToolMate");

  const primaryCtaLabel =
    dbStatus === "REBOOK_REQUIRED"
      ? tr("Choose Replacement Technician →", "Pilih Teknisi Pengganti →")
      : dbStatus === "QUOTE_SENT"
        ? tr("Review & Pay Quote →", "Tinjau & Bayar Penawaran →")
        : dbStatus === "DECLINED_PENDING_REPORT"
          ? tr("View Report Status →", "Lihat Status Laporan →")
          : dbStatus === "HANDOVER_REVIEW"
            ? tr("Review Diagnostic Report →", "Tinjau Laporan Diagnosa →")
            : dbStatus === "HANDOVER_COMPLETED"
              ? tr("Open Saved Report →", "Buka Laporan Tersimpan →")
              : dbStatus === "IN_PROGRESS"
                ? tr("Track Repair Progress →", "Pantau Perbaikan →")
                : dbStatus === "PENDING_CONFIRMATION"
                  ? tr("Confirm Repair & Release →", "Konfirmasi & Cairkan Dana →")
                  : dbStatus === "DISPUTED" || dbStatus === "UNDER_CS_REVIEW"
                    ? tr("Open Issue Resolution →", "Buka Penyelesaian Kendala →")
                    : dbStatus === "COMPLETED"
                      ? tr("View Receipt & Review →", "Lihat Rincian & Ulasan →")
                      : dbStatus === "REFUNDED"
                        ? tr("Book Another Technician →", "Pesan Teknisi Lain →")
                        : null;

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16"
    >
      {/* Header (Demo pill sits at right-[4.25rem] left of NotificationBell when !authUser) */}
      <header className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label={tr("Back to home", "Kembali ke beranda")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div
          className={`min-w-0 flex-1 text-left ${
            !authUser ? "pr-[88px]" : ""
          }`}
        >
          <h1
            className={`font-display font-extrabold leading-tight text-[var(--text-primary)] ${
              !authUser ? "text-[17px]" : "text-[20px]"
            }`}
          >
            {tr("Live Order Tracking", "Lacak Pesanan")}
          </h1>
          <p className="truncate text-[12px] text-[var(--text-secondary)]">
            {tr(`Order #${shortOrderId}`, `Pesanan #${shortOrderId}`)}
          </p>
        </div>
        <div className="shrink-0">
          <NotificationBell />
        </div>
      </header>

      {bookingStage === "idle" ? (
        <div className="mt-4 space-y-4">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
            <h2 className="font-display text-[17px] font-extrabold text-[var(--text-primary)]">
              {tr("No Active Booking Yet", "Belum Ada Pesanan Aktif")}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {tr(
                "Scan a home repair issue or choose a verified nearby technician to lock a protected schedule.",
                "Foto masalah rumah Anda atau pilih teknisi terverifikasi terdekat untuk menjadwalkan kunjungan."
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href="/scan"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
              >
                <Camera size={15} strokeWidth={1.75} />
                <span>{tr("Scan Issue Photo", "Foto & Cek Masalah")}</span>
              </Link>
              <Link
                href="/technicians"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 font-display text-[13.5px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {tr("Browse Technicians", "Lihat Teknisi")}
              </Link>
            </div>
          </section>

          <OrderHistoryAndReceiptSection role="homeowner" />
        </div>
      ) : (
        <div className="mt-3.5 grid grid-cols-1 gap-4">
          <AdminMediationBanner
            mediation={liveBooking?.issue_report?.admin_mediation}
            dbStatus={dbStatus}
            role="homeowner"
            onOpenChat={activeBookingId ? () => openChat("support") : undefined}
          />

          {activeFundPos &&
            (activeFundPos.isMediationPaused || activeFundPos.isHoldWindow48h) && (
              <section
                data-testid="homeowner-escrow-status-callout"
                className={`rounded-xl border p-3.5 text-left ${
                  activeFundPos.isMediationPaused
                    ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-title)]"
                    : "border-[var(--warning-border)] bg-[var(--warning-bg-soft)] text-[var(--warning-title)]"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <ShieldCheck size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-extrabold leading-snug">
                      {activeFundPos.headline}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                      {activeFundPos.detail}
                    </p>
                  </div>
                </div>
              </section>
            )}

          {bookingHazardFlag?.flagged && (
            <section
              data-testid="booking-hazard-flag-banner"
              className="space-y-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-left"
            >
              <div className="flex items-center gap-1.5 font-display text-[13.5px] font-extrabold text-[var(--danger-title)]">
                <AlertTriangle size={15} strokeWidth={2} className="shrink-0" />
                <span>
                  {tr(
                    `Safety Alert from ${bookingHazardFlag.flagged_by_name}`,
                    `Peringatan Keamanan dari ${bookingHazardFlag.flagged_by_name}`
                  )}
                </span>
              </div>
              <div className="inline-flex rounded-md border border-[var(--danger-border)] bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--danger-fg)]">
                {localizeHazardCategory(
                  locale,
                  bookingHazardFlag.category,
                  getHazardCategoryLabel(bookingHazardFlag.category)
                )}
              </div>
              <p className="text-[12.5px] font-semibold leading-snug text-[var(--text-primary)]">
                {localizeHazardNote(
                  locale,
                  bookingHazardFlag.category,
                  bookingHazardFlag.stabilization_note
                )}
              </p>
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "Your on-site booking stays active. Follow these safety steps while your technician is on the way.",
                  "Pesanan kunjungan Anda tetap aktif. Ikuti langkah pengamanan ini sambil menunggu teknisi tiba."
                )}
              </p>
            </section>
          )}

          {/* Assigned Technician Profile Card + Order Chat (above the fold, separate from Handy AI FAB) */}
          <div className="space-y-3">
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left">
              <div className="flex items-center gap-3">
                <UserAvatar
                  src={resolveTechnicianAvatarUrl(
                    selectedTechId,
                    selectedTechAvatarUrl
                  )}
                  name={selectedTechName}
                  initials={selectedTechInitials}
                  size="md"
                  tone="dark"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                    {selectedTechName}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)]">
                    <span className="truncate">{localizeSpecialty(locale, selectedTechSpecialty)}</span>
                    <span>·</span>
                    <Star
                      size={11}
                      strokeWidth={1.75}
                      className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span className="font-bold text-[var(--text-primary)]">
                      {selectedTechRating.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>

              {canOpenOrderChatForStatus(dbStatus) && (
                <button
                  type="button"
                  data-testid="homeowner-pre-arrival-chat-btn"
                  onClick={() => openChat("order")}
                  className="tm-tactile mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 text-[12.5px] font-bold text-[var(--accent-primary)] transition-colors hover:opacity-90"
                >
                  <MessageSquare size={14} strokeWidth={2} />
                  <span>Chat {chatShortTechName}</span>
                  {unreadChatCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1.5 text-[10px] font-extrabold text-white">
                      {unreadChatCount}
                    </span>
                  )}
                </button>
              )}
            </section>

            <DepokMap
              compact
              hideOtherPins
              animateTechnicianAlongRoute={dbStatus === "ACCEPTED"}
              onArrived={handleTechArrived}
              technicians={mapTechs}
              selectedTechId={selectedTechId}
              userLat={userLocation.coords?.lat}
              userLng={userLocation.coords?.lng}
              userAreaLabel={`${tr("You", "Anda")} · ${homeownerProfile.fullName}`}
            />

            {isOutsideDepokPilot && (
              <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left">
                <p className="min-w-0 text-[11.5px] font-medium text-[var(--text-primary)]">
                  {tr("Showing nearest service hub", "Menampilkan pusat layanan terdekat")} · {nearestServiceHub.hubName}
                </p>
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
                >
                  {tr("Switch City", "Ganti Kota")}
                </button>
              </div>
            )}

            <section className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-left">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  !isMaskedForTech
                    ? "bg-[var(--success-bg)] text-[var(--success-fg)]"
                    : "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                }`}
              >
                {!isMaskedForTech ? (
                  <ShieldCheck size={14} strokeWidth={1.75} className="shrink-0" />
                ) : (
                  <Lock size={14} strokeWidth={1.65} className="shrink-0" />
                )}
              </span>
              <div className="min-w-0 text-[12px] text-[var(--text-primary)]">
                <div className="font-semibold">
                  {!isMaskedForTech
                    ? tr(`Full address shared with ${selectedTechName}`, `Alamat lengkap dibagikan ke ${selectedTechName}`)
                    : tr("Exact address stays hidden until accepted", "Alamat lengkap tersembunyi sampai teknisi menerima")}
                </div>
                <div className="truncate text-[11px] text-[var(--text-secondary)]">
                  {!isMaskedForTech
                    ? serverFullAddress
                    : `${tr("Visible to technician:", "Terlihat oleh teknisi:")} ${serverMaskedArea}`}
                </div>
              </div>
            </section>

            <section className="rounded-xl bg-[var(--bg-header)] p-4 text-left">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold text-white">
                    {arrivedPreparingQuote
                      ? tr("Arrived · Preparing on-site quote...", "Tiba · Menyiapkan rincian biaya...")
                      : isAwaitingInspectionPayment
                        ? tr("Awaiting inspection payment", "Menunggu pembayaran pengecekan")
                        : dbStatus === "WAITING_TECH"
                          ? tr(`Waiting for ${selectedTechName}`, `Menunggu ${selectedTechName}`)
                          : dbStatus === "ACCEPTED"
                            ? tr(`${selectedTechName} Confirmed Arrival`, `${selectedTechName} Mengonfirmasi Kedatangan`)
                            : statusMeta.label}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#D6CFCB]">
                    {arrivedPreparingQuote
                      ? tr(`${selectedTechName} reached your address. Opening itemized quote...`, `${selectedTechName} tiba di lokasi. Membuka rincian penawaran...`)
                      : isAwaitingInspectionPayment
                        ? tr(`Finish checkout to notify ${selectedTechName} and lock your schedule.`, `Selesaikan pembayaran untuk memberi tahu ${selectedTechName} dan mengunci jadwal.`)
                        : statusCardSubtitle}
                  </p>
                </div>
                {showSlaCountdown && (
                  <div className="shrink-0 text-right">
                    <div className="font-display text-[28px] font-extrabold leading-none tracking-tight text-white">
                      {formatCountdown(safeSeconds)}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#D6CFCB]">
                      {tr("min left", "mnt lagi")}
                    </div>
                  </div>
                )}
              </div>

              {showSlaCountdown && (
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    style={{ width: `${progressPct}%` }}
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500"
                  />
                </div>
              )}

              {isAwaitingInspectionPayment && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/checkout"
                      className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] px-4 text-center font-display text-[13px] font-bold text-white"
                    >
                      {tr("Resume Payment", "Lanjutkan Pembayaran")}
                    </Link>
                    <button
                      type="button"
                      disabled={cancellingUnpaid}
                      onClick={() => void handleCancelUnpaidRequest()}
                      className="inline-flex h-10 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-4 text-center font-display text-[13px] font-bold text-white disabled:opacity-60"
                    >
                      {cancellingUnpaid ? tr("Cancelling...", "Membatalkan...") : tr("Cancel Request", "Batalkan Permintaan")}
                    </button>
                  </div>
                  {cancelUnpaidError && (
                    <p className="text-[11.5px] font-semibold text-[#FCA5A5]">
                      {cancelUnpaidError}
                    </p>
                  )}
                </div>
              )}

              {primaryCtaLabel && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={dbStatus === "REFUNDED" ? "/technicians" : primaryRoute}
                    className={`inline-flex h-10 items-center justify-center rounded-[10px] px-4 text-center font-display text-[13px] font-bold text-white ${
                      dbStatus === "COMPLETED" ||
                      dbStatus === "HANDOVER_COMPLETED" ||
                      dbStatus === "IN_PROGRESS"
                        ? "bg-[#15803D]"
                        : "bg-[var(--accent-primary)]"
                    }`}
                  >
                    {primaryCtaLabel}
                  </Link>
                  {(dbStatus === "COMPLETED" ||
                    dbStatus === "REFUNDED" ||
                    dbStatus === "UNDER_CS_REVIEW") && (
                    <button
                      type="button"
                      onClick={() => {
                        startNewRepair();
                        router.push("/scan");
                      }}
                      className="inline-flex h-10 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-4 text-center font-display text-[13px] font-bold text-white"
                    >
                      {tr("Book a New Repair", "Pesan Perbaikan Baru")}
                    </button>
                  )}
                </div>
              )}
            </section>

            {bookingStage === "quote_sent" && (
              <section className="rounded-xl border-[1.5px] border-[var(--accent-primary)] bg-[var(--bg-card)] p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md bg-[var(--accent-tint)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--accent-primary)]">
                    {tr("Itemized Quote Ready", "Penawaran Rinci Siap")}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {tr(`From ${selectedTechName}`, `Dari ${selectedTechName}`)}
                  </span>
                </div>
                <p className="mt-1.5 font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                  {tr("Review parts & labor before repair begins", "Tinjau rincian suku cadang & jasa sebelum perbaikan dimulai")}
                </p>

                <div className="mt-2.5 space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[12px]">
                  {(liveBooking?.quote_items && liveBooking.quote_items.length > 0
                    ? liveBooking.quote_items
                    : quoteItems
                  ).map((item, idx) => (
                    <div
                      key={item.id || `preview-q-${idx}`}
                      className="flex items-start justify-between gap-2"
                    >
                      <div className="flex min-w-0 items-start gap-1.5">
                        <span className="mt-0.5 shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[var(--text-secondary)]">
                          {item.section === "labor" ? tr("Labor", "Jasa") : tr("Parts", "Suku Cadang")}
                        </span>
                        <span className="font-medium leading-snug break-words text-[var(--text-primary)]">
                          {localizeComplaint(locale, item.label)}
                        </span>
                      </div>
                      <span className="shrink-0 font-bold text-[var(--text-primary)]">
                        {formatRupiahLocale(locale, item.amount)}
                      </span>
                    </div>
                  ))}
                  <div className="my-1.5 h-px bg-[var(--border-divider)]" />
                  <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--success-fg)]">
                    <span>{tr("Inspection Fee Credited", "Biaya Pengecekan Dipotong")}</span>
                    <span>-{formatRupiahLocale(locale, 35000)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[13px] font-extrabold text-[var(--text-primary)]">
                    <span>{tr("Remaining Balance", "Sisa Pembayaran")}</span>
                    <span>
                      {formatRupiahLocale(
                        locale,
                        serverRemainingAmount ??
                          Math.max(
                            0,
                            (serverTotalQuote ??
                              quoteItems.reduce((s, i) => s + i.amount, 0)) -
                              35000
                          )
                      )}
                    </span>
                  </div>
                </div>

                <Link
                  href="/bookings/quote"
                  className="tm-tactile mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
                >
                  {tr("Review & Pay Quote", "Tinjau & Bayar Penawaran")}
                </Link>
              </section>
            )}
          </div>

          {/* Vertical Timeline + Demo Shortcuts */}
          <div className="space-y-3">
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                {tr("Order Progress", "Progres Pesanan")}
              </h2>

              <div className="mt-3.5 space-y-0">
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${
                        isAwaitingInspectionPayment
                          ? "bg-[#D97706]"
                          : "bg-[#15803D]"
                      }`}
                    >
                      {isAwaitingInspectionPayment ? (
                        <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      )}
                    </span>
                    <span
                      className={`h-6 w-0.5 ${
                        isAwaitingInspectionPayment
                          ? "bg-[#E6E1DE]"
                          : "bg-[#15803D]"
                      }`}
                    />
                  </div>
                  <div className="pb-3">
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {isAwaitingInspectionPayment
                        ? tr("Awaiting inspection payment", "Menunggu pembayaran pengecekan")
                        : stage1Tx?.amount && stage1Tx.amount < 35000
                          ? tr(
                              "Inspection fee paid (Rp 20,000 + Rp 15,000 consult credit)",
                              "Biaya pengecekan dibayar (Rp 20.000 + potongan konsultasi Rp 15.000)"
                            )
                          : tr("Inspection fee paid (Rp 35,000)", "Biaya pengecekan dibayar (Rp 35.000)")}
                    </div>
                    <div
                      className={`text-[11.5px] font-medium ${
                        isAwaitingInspectionPayment
                          ? "text-[var(--warning-fg)]"
                          : "text-[var(--success-fg)]"
                      }`}
                    >
                      {isAwaitingInspectionPayment
                        ? tr("Complete checkout to hold Rp 35,000 with protection", "Selesaikan pembayaran agar Rp 35.000 terlindungi")
                        : tr("Held with payment protection until confirmed", "Ditahan terlindungi sampai dikonfirmasi")}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${
                        techAccepted ? "bg-[#15803D]" : "bg-[var(--accent-primary)]"
                      }`}
                    >
                      {techAccepted ? (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                      )}
                    </span>
                    <span
                      className={`h-6 w-0.5 ${
                        techAccepted ? "bg-[#15803D]" : "bg-[#E6E1DE]"
                      }`}
                    />
                  </div>
                  <div className="pb-3">
                    <div
                      className={`text-[13px] font-bold ${
                        techAccepted ? "text-[var(--text-primary)]" : "text-[var(--accent-primary)]"
                      }`}
                    >
                      {techAccepted
                        ? tr(`${selectedTechName} accepted booking`, `${selectedTechName} menerima pesanan`)
                        : tr(`Sending report to ${selectedTechName}`, `Mengirim laporan ke ${selectedTechName}`)}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {techAccepted
                        ? tr("Confirmed · traveling for on-site check", "Dikonfirmasi · menuju lokasi untuk pengecekan")
                        : tr("Waiting response · report + photo delivered", "Menunggu respons · laporan + foto terkirim")}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                        quoteReady
                          ? "bg-[#15803D] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-subtle)]"
                      }`}
                    >
                      {quoteReady ? (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        "3"
                      )}
                    </span>
                    <span
                      className={`h-5 w-0.5 ${
                        quoteReady ? "bg-[#15803D]" : "bg-[#E6E1DE]"
                      }`}
                    />
                  </div>
                  <div className="pb-2.5">
                    <div
                      className={`text-[13px] font-semibold ${
                        quoteReady ? "font-bold text-[var(--text-primary)]" : "text-[var(--text-subtle)]"
                      }`}
                    >
                      {tr("On-site inspection & itemized quote", "Pengecekan di lokasi & penawaran rinci")}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-subtle)]">
                      {quoteReady ? tr("Itemized quote sent", "Penawaran rinci terkirim") : tr("Pending", "Menunggu")}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                        repairDone
                          ? "bg-[#15803D] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-subtle)]"
                      }`}
                    >
                      {repairDone ? (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        "4"
                      )}
                    </span>
                  </div>
                  <div>
                    <div
                      className={`text-[13px] font-semibold ${
                        repairDone ? "font-bold text-[var(--text-primary)]" : "text-[var(--text-subtle)]"
                      }`}
                    >
                      {tr("Repair & completion", "Perbaikan & penyelesaian")}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-subtle)]">
                      {repairDone ? tr("Ready for confirmation", "Siap dikonfirmasi") : tr("Pending", "Menunggu")}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <EscrowAuditTrail
              transactions={liveBooking?.escrow_transactions}
              bookingStatus={dbStatus}
              role="homeowner"
            />

            {liveBooking && (
              <button
                type="button"
                data-testid="homeowner-open-active-receipt-btn"
                onClick={() => setReceiptOpen(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <Receipt size={15} strokeWidth={1.9} />
                <span>
                  {tr(
                    "View Payment Receipt & Breakdown",
                    "Lihat Bukti & Rincian Transaksi"
                  )}
                </span>
              </button>
            )}

            <OrderHistoryAndReceiptSection
              role="homeowner"
              activeBookingId={activeBookingId}
            />
          </div>
        </div>
      )}

      <BookingReceiptSheet
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        booking={liveBooking}
        role="homeowner"
        homeownerDisplayName={homeownerProfile.fullName}
      />

      <ProChatSheet
        open={safetyChatOpen}
        onClose={() => setSafetyChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={selectedTechName}
        initialChannel={chatInitialChannel}
        bookingStatus={dbStatus}
        hasHazardFlag={Boolean(bookingHazardFlag?.flagged)}
        readOnly={
          dbStatus === "COMPLETED" ||
          dbStatus === "HANDOVER_COMPLETED" ||
          dbStatus === "REFUNDED" ||
          dbStatus === "CANCELLED"
        }
        isHighRisk={Boolean(
          liveBooking?.service_request?.ai_triage_json?.is_hazard ??
            triageResult.is_hazard ??
            triageResult.safety_alert
        )}
      />
    </div>
  );
}
