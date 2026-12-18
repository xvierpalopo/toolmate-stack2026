"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Flag,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { localizeComplaint, localizeSlotLabel } from "@/lib/demoLocalization";
import { SwipeToConfirm } from "@/components/SwipeToConfirm";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
import { EscrowAuditTrail } from "@/components/EscrowAuditTrail";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import {
  getRouteMismatchRedirect,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";

export default function HomeownerHandoverPage() {
  const router = useRouter();
  const { locale, tr } = useLanguage();
  const {
    authUser,
    activeBookingId,
    selectedTechName,
    selectedSlotLabel,
    triageResult,
    inspectionReport,
    issueReport,
    liveBooking,
    activeRole,
    isMutating,
    refreshBookings,
    confirmHandoverReport,
    submitIssueReport,
    withdrawIssueReport,
    setQuickChatOpen,
    startNewRepair,
  } = useDemoApp();

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");
  const [actionError, setActionError] = useState<string | null>(null);
  const [releasing, setReleasing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  function openChat(channel: "order" | "support" = "order") {
    setChatInitialChannel(channel);
    setChatOpen(true);
  }

  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "homeowner",
    liveBooking?.issue_report?.order_chat
  );
  const chatShortTechName = getChatShortName(selectedTechName, "Pro");

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setReportModalOpen(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeRole]);

  const dbStatus = liveBooking?.status ?? null;
  const disputeOrigin =
    liveBooking?.issue_report?.dispute_origin ??
    (liveBooking?.issue_report?.previous_status === "QUOTE_SENT"
      ? "quote"
      : null);
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const mismatch = getRouteMismatchRedirect("/bookings/handover", dbStatus, {
    disputeOrigin,
    issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
    hasHandoverReport,
  }, locale);

  const serverReport =
    liveBooking?.escrow_transactions?.find((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )?.diagnostic_handover_report ?? null;

  const isQuoteOriginNoReport = disputeOrigin === "quote" && !hasHandoverReport;

  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

  useLiveSync({
    enabled: isBookingNonTerminal && !releasing && !withdrawing,
    intervalMs: 4500,
    onSync: async () => {
      await refreshBookings("homeowner", { silent: true, throwOnError: true });
    },
  });

  const photoUrl = serverReport?.photo_url || inspectionReport.photoUrl;
  const rootCause = serverReport?.root_cause || inspectionReport.rootCause;
  const recommendedParts =
    serverReport?.recommended_parts || inspectionReport.partsSummary;
  const checkedComponents =
    serverReport?.checked_components ?? inspectionReport.checkedComponents ?? [];
  const safetyNotes =
    serverReport?.safety_notes || inspectionReport.safetyNotes || "";

  const isWaitingReport = dbStatus === "DECLINED_PENDING_REPORT";
  const isReviewReady = dbStatus === "HANDOVER_REVIEW";
  const isApproved = dbStatus === "HANDOVER_COMPLETED";
  const isDisputed = dbStatus === "DISPUTED";
  const isUnderCs = dbStatus === "UNDER_CS_REVIEW";
  const isRefunded = dbStatus === "REFUNDED";

  async function handleConfirmHandover() {
    if (releasing || isMutating) return;
    setActionError(null);
    setReleasing(true);
    const res = await confirmHandoverReport();
    setReleasing(false);
    if (!res.ok) {
      setActionError(res.error || "Could not release inspection fee right now.");
    }
  }

  async function handleWithdrawDispute() {
    if (withdrawing || isMutating) return;
    setActionError(null);
    setWithdrawing(true);
    const res = await withdrawIssueReport();
    setWithdrawing(false);
    if (!res.ok) {
      setActionError(res.error || "Could not withdraw your issue report.");
      return;
    }
    if (disputeOrigin === "quote") {
      router.push("/bookings/quote");
    }
  }

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] pb-28"
    >
      <header
        className={`sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3.5 ${!authUser ? "pr-[84px]" : ""}`}
      >
        <button
          type="button"
          onClick={() => router.push("/bookings")}
          aria-label={tr("Back to bookings", "Kembali ke pesanan")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
            {tr("Diagnostic Report", "Laporan Diagnosa")}
          </h1>
          <p className="truncate text-[12px] text-[var(--text-secondary)]">
            {selectedTechName} · {localizeSlotLabel(locale, selectedSlotLabel)}
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-4 px-5 pt-5">
        {activeBookingId && canOpenOrderChatForStatus(dbStatus) && (
          <button
            type="button"
            data-testid="handover-tech-chat-btn"
            onClick={() => openChat("order")}
            className="tm-tactile flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 text-[12.5px] font-bold text-[var(--accent-primary)] transition-colors hover:opacity-90"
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
        {mismatch.mismatch ? (
          <RouteStateGuard
            currentLabel={mismatch.targetLabel}
            targetHref={mismatch.targetHref}
          />
        ) : (
          <>
            <AdminMediationBanner
              mediation={liveBooking?.issue_report?.admin_mediation}
              dbStatus={dbStatus}
              role="homeowner"
              onOpenChat={activeBookingId ? () => openChat("support") : undefined}
            />

            {/* Status Banner */}
            {isWaitingReport && (
              <section className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--warning-bg)] text-[var(--warning-fg)]">
                    <Clock size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[15px] font-bold text-[var(--warning-title)]">
                      {tr(`Waiting for ${selectedTechName}'s diagnostic report`, `Menunggu laporan diagnosa dari ${selectedTechName}`)}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {tr(
                        "Your Rp 35,000 inspection fee stays protected until the technician uploads clear diagnostic notes and you review them.",
                        "Biaya pengecekan Rp 35.000 Anda tetap terlindungi sampai teknisi mengunggah catatan diagnosa yang jelas dan Anda meninjaunya."
                      )}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {isReviewReady && (
              <section className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-tint)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
                    <FileText size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                      {tr("Review report before releasing Rp 35,000", "Tinjau laporan sebelum mencairkan Rp 35.000")}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {tr(
                        "Check the root cause, findings & repair needs, and fault photo below. Only release the inspection fee if the diagnosis is complete and accurate.",
                        "Periksa penyebab utama, rincian temuan & kebutuhan perbaikan, serta foto kerusakan di bawah. Cairkan biaya pengecekan hanya jika diagnosa lengkap dan sesuai."
                      )}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {isApproved && (
              <section className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--success-bg-strong)] text-[var(--success-fg)]">
                    <CheckCircle2 size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[15px] font-bold text-[var(--success-fg)]">
                      {isQuoteOriginNoReport
                        ? tr("Inspection Fee Released — Resolved by Admin", "Biaya Pengecekan Dicairkan — Diselesaikan Admin")
                        : tr("Rp 35,000 released · Report saved", "Rp 35.000 dicairkan · Laporan tersimpan")}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {isQuoteOriginNoReport
                        ? liveBooking?.issue_report?.admin_mediation?.decision_note ||
                          tr(
                            "ToolMate Admin reviewed your quote dispute and released the Rp 35,000 inspection fee to the technician.",
                            "Admin ToolMate telah meninjau kendala penawaran Anda dan mencairkan biaya pengecekan Rp 35.000 ke teknisi."
                          )
                        : tr(
                            "This diagnostic report is yours to keep. Bring it to another verified technician so you do not start from scratch.",
                            "Laporan diagnosa ini dapat Anda simpan. Bawa ke teknisi terverifikasi lain agar tidak perlu mengulang pengecekan dari awal."
                          )}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {isDisputed && (
              <section className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--danger-border)] text-white">
                    <AlertTriangle size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[15px] font-bold text-[var(--danger-title)]">
                      {tr("Payout paused while your issue is open", "Pencairan ditahan selama kendala diproses")}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {tr(
                        `Funds safely held in escrow — payout paused during mediation. ${selectedTechName} can approve a refund or request ToolMate Support mediation.`,
                        `Dana aman ditahan di escrow — belum diteruskan ke teknisi hingga mediasi selesai. ${selectedTechName} dapat menyetujui pengembalian dana atau meminta mediasi Tim Bantuan ToolMate.`
                      )}
                    </p>
                    {issueReport && (
                      <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[12.5px]">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {issueReport.category}
                        </p>
                        <p className="mt-0.5 text-[var(--text-secondary)]">
                          {issueReport.description}
                        </p>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={withdrawing || isMutating}
                      onClick={() => void handleWithdrawDispute()}
                      className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2.5 text-[13px] font-semibold text-[var(--text-primary)] disabled:opacity-60"
                    >
                      <RotateCcw size={15} />
                      <span>
                        {withdrawing
                          ? tr("Restoring review...", "Memulihkan tinjauan...")
                          : tr("Withdraw Issue Report", "Tarik Laporan Kendala")}
                      </span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {isUnderCs && (
              <section className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--warning-bg)] text-[var(--warning-fg)]">
                    <ShieldCheck size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[15px] font-bold text-[var(--warning-title)]">
                      {tr("Under ToolMate Support review", "Dalam tinjauan Tim Bantuan ToolMate")}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {tr(
                        "Funds safely held in escrow — payout paused during mediation while our support team reviews the diagnostic report and your notes.",
                        "Dana aman ditahan di escrow — belum diteruskan ke teknisi hingga mediasi selesai. Tim bantuan sedang meninjau laporan diagnosa dan catatan Anda."
                      )}
                    </p>
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setQuickChatOpen(true)}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2.5 text-[13px] font-semibold text-[var(--text-primary)]"
                      >
                        <MessageSquare size={15} />
                        <span>{tr("Ask Handy Support", "Tanya Bantuan Handy")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          startNewRepair();
                          router.push("/scan");
                        }}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-[13px] font-bold text-white"
                      >
                        {tr("Book a New Repair", "Pesan Perbaikan Baru")}
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {isRefunded && (
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--success-bg)] text-[var(--success-fg)]">
                    <CheckCircle2 size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                      {tr("Rp 35,000 refunded to your account", "Rp 35.000 dikembalikan ke metode bayar asal")}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {tr(
                        "Your inspection fee has been returned in full. You can book another verified technician whenever you are ready.",
                        "Biaya pengecekan Anda telah dikembalikan penuh. Anda dapat memesan teknisi terverifikasi lain kapan saja."
                      )}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Structured Handover Report Card (shown when submitted) */}
            {!isWaitingReport && !isQuoteOriginNoReport && (
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                    {tr("Inspection Findings", "Temuan Pengecekan")}
                  </h3>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {tr("Carry-forward ready", "Siap dibawa ke teknisi lain")}
                  </span>
                </div>

                {photoUrl && (
                  <div className="mb-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                    <img
                      src={photoUrl}
                      alt={tr("Diagnostic fault evidence", "Foto bukti temuan diagnosa")}
                      className="h-44 w-full object-cover"
                    />
                  </div>
                )}

                <div className="space-y-3 text-[13.5px]">
                  <div>
                    <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                      {tr("Root cause found", "Penyebab utama")}
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                      {localizeComplaint(
                        locale,
                        rootCause || tr("Diagnostic summary attached by technician.", "Ringkasan diagnosa dilampirkan oleh teknisi.")
                      )}
                    </p>
                  </div>

                  {checkedComponents.length > 0 && (
                    <div>
                      <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                        {tr("Components checked", "Komponen yang diperiksa")}
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {checkedComponents.map((item) => (
                          <li
                            key={item}
                            className="flex items-center gap-2 text-[13px] text-[var(--text-primary)]"
                          >
                            <CheckCircle2
                              size={14}
                              className="shrink-0 text-[var(--success-fg)]"
                            />
                            <span>{localizeComplaint(locale, item)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                      {tr("Findings & repair needs", "Rincian temuan & kebutuhan perbaikan")}
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                      {localizeComplaint(
                        locale,
                        recommendedParts || tr("See technician notes above.", "Lihat catatan teknisi di atas.")
                      )}
                    </p>
                  </div>

                  {safetyNotes && (
                    <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3">
                      <p className="text-[11.5px] font-semibold text-[var(--warning-title)]">
                        {tr("Safety note", "Catatan keamanan")}
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                        {localizeComplaint(locale, safetyNotes)}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {actionError && (
              <p className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger-title)]">
                {actionError}
              </p>
            )}

            {/* Homeowner Decision Actions during HANDOVER_REVIEW */}
            {isReviewReady && (
              <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <SwipeToConfirm
                  label={tr("Swipe to Release Rp 35,000", "Geser untuk Cairkan Rp 35.000")}
                  submittingLabel={tr("Releasing Rp 35,000...", "Mencairkan Rp 35.000...")}
                  fallbackButtonLabel={tr("Or tap to approve report & release Rp 35,000", "Atau ketuk untuk setujui laporan & cairkan Rp 35.000")}
                  disabled={releasing || isMutating}
                  submitting={releasing}
                  onConfirm={handleConfirmHandover}
                />

                <button
                  type="button"
                  disabled={releasing || isMutating}
                  onClick={() => setReportModalOpen(true)}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-4 py-3 text-[13.5px] font-semibold text-[var(--danger-fg)] transition-colors hover:bg-[var(--danger-bg)] disabled:opacity-50"
                >
                  <Flag size={16} />
                  <span>{tr("Report an Issue", "Laporkan Kendala")}</span>
                </button>
              </section>
            )}

            {/* Carry-Forward CTA once approved or refunded */}
            {(isApproved || isRefunded) && (
              <div className="space-y-2.5">
                {!isQuoteOriginNoReport && (
                  <Link
                    href="/technicians?carryReport=1"
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-3.5 text-[14px] font-bold text-white transition-transform active:scale-[0.98]"
                  >
                    <Wrench size={17} />
                    <span>{tr("Book Another Tech with This Report", "Pesan Teknisi Lain dengan Laporan Ini")}</span>
                    <ArrowRight size={16} />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    startNewRepair();
                    router.push("/scan");
                  }}
                  className={`flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-[13.5px] font-bold transition-colors ${
                    isQuoteOriginNoReport
                      ? "bg-[var(--accent-primary)] text-white"
                      : "border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {tr("Book a New Repair", "Pesan Perbaikan Baru")}
                </button>
              </div>
            )}

            {/* Payment Timeline */}
            {liveBooking && (
              <EscrowAuditTrail
                transactions={liveBooking.escrow_transactions ?? []}
                bookingStatus={dbStatus}
                role="homeowner"
              />
            )}
          </>
        )}
      </main>

      <ReportIssueModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSubmit={async (payload) => {
          const res = await submitIssueReport(payload);
          if (!res.ok) {
            setActionError(res.error || "Could not submit your issue report.");
            return { ok: false, error: res.error };
          }
          setReportModalOpen(false);
          return { ok: true };
        }}
      />

      <ProChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={selectedTechName}
        initialChannel={chatInitialChannel}
        bookingStatus={dbStatus}
        hasHazardFlag={Boolean(
          extractBookingHazardFlag(liveBooking?.issue_report)?.flagged
        )}
        readOnly={isApproved || isRefunded || isUnderCs}
        isHighRisk={Boolean(
          liveBooking?.service_request?.ai_triage_json?.is_hazard ??
            triageResult.is_hazard ??
            triageResult.safety_alert
        )}
      />
    </div>
  );
}
