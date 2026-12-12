"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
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
  });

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
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] pb-28">
      <header
        className={`sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3.5 ${!authUser ? "pr-[84px]" : ""}`}
      >
        <button
          type="button"
          onClick={() => router.push("/bookings")}
          aria-label="Back to bookings"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
        >
          <ArrowLeft size={18} strokeWidth={1.75} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[17px] font-bold text-[var(--text-primary)]">
            Diagnostic Handover Report
          </h1>
          <p className="truncate text-[12px] text-[var(--text-secondary)]">
            {selectedTechName} · {selectedSlotLabel}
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
                      Waiting for {selectedTechName}&apos;s handover report
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      Your Rp 35,000 inspection fee stays protected until the technician uploads clear diagnostic notes and you review them.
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
                      Review report before releasing Rp 35,000
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      Check the root cause, parts spec, and fault photo below. Only release the inspection fee if the diagnosis is complete and accurate.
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
                        ? "Inspection Fee Released — Resolved by Admin"
                        : "Rp 35,000 released · Report saved"}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {isQuoteOriginNoReport
                        ? liveBooking?.issue_report?.admin_mediation?.decision_note ||
                          "ToolMate Admin reviewed your quote dispute and released the Rp 35,000 inspection fee to the technician."
                        : "This diagnostic report is yours to keep. Bring it to another verified technician so you do not start from scratch."}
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
                      Payout paused while your issue is open
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      Your Rp 35,000 inspection fee is frozen. {selectedTechName} can approve a refund or request ToolMate Support mediation.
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
                          ? "Restoring review..."
                          : "Withdraw Issue Report"}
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
                      Under ToolMate Support review
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      Our support team is reviewing the handover report and your notes. Your Rp 35,000 remains safely held until mediation finishes.
                    </p>
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setQuickChatOpen(true)}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2.5 text-[13px] font-semibold text-[var(--text-primary)]"
                      >
                        <MessageSquare size={15} />
                        <span>Ask Handy Support</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          startNewRepair();
                          router.push("/scan");
                        }}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-[13px] font-bold text-white"
                      >
                        Book a New Repair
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
                      Rp 35,000 refunded to your account
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      Your inspection fee has been returned in full. You can book another verified technician whenever you are ready.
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
                    Inspection Findings
                  </h3>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                    Carry-forward ready
                  </span>
                </div>

                {photoUrl && (
                  <div className="mb-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                    <img
                      src={photoUrl}
                      alt="Diagnostic fault evidence"
                      className="h-44 w-full object-cover"
                    />
                  </div>
                )}

                <div className="space-y-3 text-[13.5px]">
                  <div>
                    <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                      Root cause found
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                      {rootCause || "Diagnostic summary attached by technician."}
                    </p>
                  </div>

                  {checkedComponents.length > 0 && (
                    <div>
                      <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                        Components checked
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
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                      Recommended spare parts & specs
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                      {recommendedParts || "See technician notes above."}
                    </p>
                  </div>

                  {safetyNotes && (
                    <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3">
                      <p className="text-[11.5px] font-semibold text-[var(--warning-title)]">
                        Safety note
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                        {safetyNotes}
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
                  label="Swipe to Release Rp 35,000"
                  submittingLabel="Releasing Rp 35,000..."
                  fallbackButtonLabel="Or tap to approve report & release Rp 35,000"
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
                  <span>Report an Issue</span>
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
                    <span>Book Another Tech with This Report</span>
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
                  Book a New Repair
                </button>
              </div>
            )}

            {/* Payment Timeline */}
            {liveBooking && (
              <EscrowAuditTrail
                transactions={liveBooking.escrow_transactions ?? []}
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
