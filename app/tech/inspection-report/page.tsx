"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Lock,
  MessageSquare,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { TECH_PRE_ARRIVAL_SAFETY_CHIPS } from "@/lib/consultSafety";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { getRouteMismatchRedirect } from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";

const CHECKLIST_OPTIONS = [
  "Evaporator coil & drain pan",
  "Capacitor & electrical reading",
  "Compressor & pressure check",
  "Breaker & insulation safety check",
] as const;

export default function TechInspectionReportPage() {
  const {
    activeBookingId,
    authUser,
    liveBooking,
    homeownerProfile,
    triageResult,
    inspectionReport,
    issueReport,
    submitInspectionReport,
    acceptDisputeRefund,
    escalateDisputeToCs,
    pendingPayout,
    isMutating,
    refreshBookings,
    authFetch,
  } = useDemoApp();

  const fileRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [photoUrl, setPhotoUrl] = useState(
    () => inspectionReport.photoUrl || "/demo/ac-component.jpg"
  );
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [rootCause, setRootCause] = useState(
    () => inspectionReport.rootCause
  );
  const [partsSummary, setPartsSummary] = useState(
    () => inspectionReport.partsSummary
  );
  const [checkedComponents, setCheckedComponents] = useState<string[]>(() =>
    inspectionReport.checkedComponents &&
    inspectionReport.checkedComponents.length > 0
      ? inspectionReport.checkedComponents
      : [CHECKLIST_OPTIONS[0], CHECKLIST_OPTIONS[1]]
  );
  const [safetyNotes, setSafetyNotes] = useState(
    () =>
      inspectionReport.safetyNotes ||
      "Turn off the dedicated circuit breaker before opening the cover."
  );
  const [submitting, setSubmitting] = useState(false);
  const [resolving, setResolving] = useState<"refund" | "cs" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");

  function openChat(channel: "order" | "support" = "order") {
    setChatInitialChannel(channel);
    setChatOpen(true);
  }

  const homeownerName = homeownerProfile.fullName || "Homeowner";
  const chatShortHomeownerName = getChatShortName(homeownerName, "Homeowner");
  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "technician",
    liveBooking?.issue_report?.order_chat
  );

  function toggleChecklist(item: string) {
    if (!canEdit) return;
    setCheckedComponents((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  const isPendingVerification = isTechnicianPendingVerification(authUser);
  const dbStatus = liveBooking?.status ?? null;
  const canEdit = dbStatus === "DECLINED_PENDING_REPORT" || !dbStatus;
  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

  useEffect(() => {
    if (isPendingVerification) return;
    void refreshBookings("technician");
  }, [isPendingVerification, refreshBookings]);

  useLiveSync({
    enabled: !isPendingVerification && isBookingNonTerminal,
    intervalMs: 4500,
    onSync: async () => {
      await refreshBookings("technician", { silent: true, throwOnError: true });
    },
  });

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  if (isPendingVerification) {
    return <TechPendingVerificationGate />;
  }

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    blobUrlRef.current = nextUrl;
    setPhotoUrl(nextUrl);
    setUploadedPhotoUrl(null);
    setPhotoUploadError(null);
    setErrorMsg(null);
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      formData.append("folder", "handover");
      if (activeBookingId) {
        formData.append("bookingId", activeBookingId);
      }
      const res = await authFetch("/api/bookings/upload-proof", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        data?: { url?: string };
        error?: string;
      } | null;
      const finalUrl = json?.url || json?.data?.url || null;
      if (!res.ok || !json?.ok || !finalUrl) {
        setPhotoUploadError(
          json?.error || "Could not upload fault photo. Please try again."
        );
        return;
      }
      setUploadedPhotoUrl(finalUrl);
    } catch {
      setPhotoUploadError("Could not upload fault photo. Please try again.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleConfirmHandoverRelease() {
    if (submitting || isMutating || uploadingPhoto || !canEdit) return;
    if (!photoUrl.trim()) {
      setErrorMsg("Attach an on-site fault photo before submitting your report.");
      return;
    }
    if (photoUrl.startsWith("blob:") && !uploadedPhotoUrl) {
      setErrorMsg(
        photoUploadError ||
          "Please wait for your fault photo to upload or select another photo."
      );
      return;
    }
    if (rootCause.trim().length < 10) {
      setErrorMsg("Describe the root cause clearly (at least 10 characters).");
      return;
    }
    if (!partsSummary.trim()) {
      setErrorMsg("List the recommended spare parts or repair specs.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await submitInspectionReport({
      photoUrl: uploadedPhotoUrl || photoUrl,
      rootCause: rootCause.trim(),
      partsSummary: partsSummary.trim(),
      checkedComponents,
      safetyNotes: safetyNotes.trim(),
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to submit handover report.");
    }
  }

  async function handleAcceptRefund() {
    if (resolving || isMutating) return;
    setErrorMsg(null);
    setResolving("refund");
    const res = await acceptDisputeRefund();
    setResolving(null);
    if (!res.ok) setErrorMsg(res.error || "Could not process refund.");
  }

  async function handleEscalateCs() {
    if (resolving || isMutating) return;
    setErrorMsg(null);
    setResolving("cs");
    const res = await escalateDisputeToCs("Technician requested ToolMate Support review of handover report.");
    setResolving(null);
    if (!res.ok) setErrorMsg(res.error || "Could not escalate to support.");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await handleConfirmHandoverRelease();
  }

  const mismatch = getRouteMismatchRedirect("/tech/inspection-report", dbStatus);
  const isReviewPending = dbStatus === "HANDOVER_REVIEW";
  const isCompleted = dbStatus === "HANDOVER_COMPLETED";
  const isDisputed = dbStatus === "DISPUTED";
  const isUnderCs = dbStatus === "UNDER_CS_REVIEW";
  const isRefunded = dbStatus === "REFUNDED";
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Top Row (safe right clearance for floating Demo pill at 390px) */}
      <div className="flex items-start gap-3 pr-[88px]">
        <Link
          href="/tech/jobs"
          aria-label="Back to jobs"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 text-left">
          <h1 className="font-display text-[19px] font-extrabold leading-tight text-[var(--text-primary)]">
            Diagnostic Handover Report
          </h1>
          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
            Inspection Protection &amp; Carry-Forward · #{shortOrderId}
          </p>
        </div>
      </div>

      {/* Diagnostic Handover Status Pill Bar */}
      <div className="mt-3.5 space-y-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11.5px] font-bold ${
            isCompleted
              ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
              : "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
          }`}
        >
          <ShieldCheck size={13} strokeWidth={1.9} className="shrink-0" />
          <span>
            {isCompleted
              ? "Quote Declined · Inspection Protection & Carry-Forward Complete"
              : "Quote Declined · Inspection Protection & Carry-Forward Required"}
          </span>
        </span>
        <p className="text-left text-[11.5px] leading-snug text-[var(--text-secondary)]">
          Proves on-site inspection so the Rp 35,000 fee is fair and gives the
          homeowner portable findings to bring to another technician.
        </p>
        {activeBookingId && canOpenOrderChatForStatus(dbStatus) && (
          <button
            type="button"
            data-testid="tech-inspection-chat-btn"
            onClick={() => openChat("order")}
            className="tm-tactile flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 text-[12.5px] font-bold text-[var(--accent-primary)] transition-colors hover:opacity-90"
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
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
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
          role="technician"
          onOpenChat={activeBookingId ? () => openChat("support") : undefined}
        />
        {/* 1. On-Site Fault Photo */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
              1. On-Site Fault Photo
            </h2>
            <span className="text-[11.5px] font-semibold text-[var(--success-fg)]">
              Required Proof
            </span>
          </div>

          {photoUrl ? (
            <div className="relative h-56 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-header)]">
              <img
                src={photoUrl}
                alt="Inspected AC component photo"
                className="h-full w-full object-cover"
              />
              <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-xl bg-[var(--bg-header)] px-2.5 text-[11.5px] font-bold text-white">
                <CheckCircle2
                  size={13}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--success-fg)]"
                />
                <span>Fault photo verified</span>
              </span>
            </div>
          ) : (
            <div className="flex h-56 w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--accent-primary)] bg-[var(--accent-tint)] p-4 text-center">
              <Camera size={24} strokeWidth={1.65} className="text-[var(--accent-primary)]" />
              <div className="mt-2 text-[13px] font-bold text-[var(--text-primary)]">
                No component photo attached
              </div>
              <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                Required before releasing Rp 35,000 fee.
              </p>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={!canEdit}
            onChange={(e) => void handlePhotoSelect(e)}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canEdit || uploadingPhoto}
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Camera size={14} strokeWidth={1.75} />
              <span>
                {uploadingPhoto
                  ? "Uploading..."
                  : photoUrl
                    ? "Replace Photo"
                    : "Upload Photo"}
              </span>
            </button>

            {photoUrl ? (
              <button
                type="button"
                disabled={!canEdit || uploadingPhoto}
                onClick={() => {
                  if (!canEdit) return;
                  if (blobUrlRef.current) {
                    URL.revokeObjectURL(blobUrlRef.current);
                    blobUrlRef.current = null;
                  }
                  setPhotoUrl("");
                  setUploadedPhotoUrl(null);
                  setPhotoUploadError(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Trash2 size={14} strokeWidth={1.75} />
                <span>Remove Photo</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canEdit || uploadingPhoto}
                onClick={() => {
                  if (!canEdit) return;
                  setPhotoUrl("/demo/ac-component.jpg");
                  setUploadedPhotoUrl(null);
                  setPhotoUploadError(null);
                  setErrorMsg(null);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <span>Use Sample Photo</span>
              </button>
            )}
          </div>
          {photoUploadError && (
            <p className="text-[12px] font-semibold text-[var(--danger-fg)]">
              {photoUploadError}
            </p>
          )}
        </section>

        {/* 2. Diagnostic Findings */}
        <div className="space-y-3.5">
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
          >
            <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
              2. Diagnostic Findings
            </h2>

            <div>
              <label
                htmlFor="root-cause-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                ROOT CAUSE
              </label>
              <textarea
                id="root-cause-input"
                rows={3}
                disabled={!canEdit}
                value={rootCause}
                onChange={(e) => {
                  setRootCause(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Describe the primary issue found during inspection..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="parts-summary-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                REQUIRED PARTS &amp; ACTION
              </label>
              <textarea
                id="parts-summary-input"
                rows={2}
                disabled={!canEdit}
                value={partsSummary}
                onChange={(e) => {
                  setPartsSummary(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="List recommended repair steps or spare parts..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-65"
              />
            </div>

            <div>
              <p className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
                COMPONENTS CHECKED
              </p>
              <div className="mt-1.5 grid grid-cols-1 gap-1.5">
                {CHECKLIST_OPTIONS.map((item) => {
                  const active = checkedComponents.includes(item);
                  return (
                    <label
                      key={item}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[12.5px] font-medium transition-colors ${
                        !canEdit ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                      } ${
                        active
                          ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={active}
                        onChange={() => toggleChecklist(item)}
                        className="h-4 w-4 accent-[var(--accent-primary)]"
                      />
                      <span>{item}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="safety-notes-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                SAFETY NOTES FOR HOMEOWNER
              </label>
              <input
                id="safety-notes-input"
                type="text"
                disabled={!canEdit}
                value={safetyNotes}
                onChange={(e) => setSafetyNotes(e.target.value)}
                placeholder="Any safety precaution before next technician arrives..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] font-semibold text-[var(--danger-title)]">
                <AlertTriangle
                  size={15}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            {isCompleted ? (
              <div className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[var(--success-fg)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={16} strokeWidth={1.85} />
                    <span>Handover Approved · Payout Released</span>
                  </span>
                  <span>
                    {formatRupiah(Math.max(pendingPayout, 35000))}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-primary)]">
                  Homeowner approved your handover report and Rp 35,000 has been released.
                </p>
              </div>
            ) : isReviewPending ? (
              <div className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[var(--warning-title)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={15} strokeWidth={1.85} />
                    <span>Sent for Homeowner Review</span>
                  </span>
                  <span>Rp 35,000 held</span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  The homeowner is reviewing your diagnostic handover report. Rp 35,000 releases once they confirm.
                </p>
              </div>
            ) : isDisputed ? (
              <div className="space-y-3 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5">
                <div className="text-[13px] font-extrabold text-[var(--danger-title)]">
                  Homeowner Reported an Issue · Payout Paused
                </div>
                <p className="text-[12px] text-[var(--text-primary)]">
                  {issueReport?.description ||
                    liveBooking?.issue_report?.reason ||
                    "The homeowner flagged a concern with the handover report."}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={resolving !== null || isMutating}
                    onClick={() => void handleAcceptRefund()}
                    className="flex h-11 items-center justify-center rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 text-[12.5px] font-bold text-[var(--danger-fg)] disabled:opacity-60"
                  >
                    {resolving === "refund" ? "Refunding..." : "Accept Refund"}
                  </button>
                  <button
                    type="button"
                    disabled={resolving !== null || isMutating}
                    onClick={() => void handleEscalateCs()}
                    className="flex h-11 items-center justify-center rounded-xl bg-[var(--bg-header)] px-3 text-[12.5px] font-bold text-white disabled:opacity-60"
                  >
                    {resolving === "cs" ? "Escalating..." : "Escalate to Support"}
                  </button>
                </div>
              </div>
            ) : isUnderCs ? (
              <div className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3.5">
                <div className="text-[13px] font-extrabold text-[var(--warning-title)]">
                  Under ToolMate Support Review
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  ToolMate Support is reviewing both sides. Funds remain safely paused until resolved.
                </p>
              </div>
            ) : isRefunded ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="text-[13px] font-extrabold text-[var(--text-primary)]">
                  Inspection Fee Refunded
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  The Rp 35,000 fee was refunded to the homeowner and your slot is open again.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
                  <div className="flex items-center justify-between gap-2 font-bold text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock size={13} strokeWidth={1.9} />
                      <span>Rp 35,000 Releases After Homeowner Review</span>
                    </span>
                    <span>Rp 35,000</span>
                  </div>
                </div>
                {submitting ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3">
                    <ToolParadeLoader
                      size="sm"
                      label="Sending handover report for review..."
                    />
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || isMutating || uploadingPhoto}
                    className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14px] font-bold text-white transition-opacity disabled:opacity-60"
                  >
                    {uploadingPhoto
                      ? "Uploading photo..."
                      : "Submit Report for Homeowner Review"}
                  </button>
                )}
              </div>
            )}
          </form>
        </div>
          </>
        )}
      </div>

      <ProChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={homeownerName}
        initialChannel={chatInitialChannel}
        bookingStatus={dbStatus}
        hasHazardFlag={Boolean(
          extractBookingHazardFlag(liveBooking?.issue_report)?.flagged
        )}
        readOnly={isCompleted || isRefunded}
        isHighRisk={Boolean(
          liveBooking?.service_request?.ai_triage_json?.is_hazard ??
            triageResult.is_hazard ??
            triageResult.safety_alert
        )}
        quickChips={TECH_PRE_ARRIVAL_SAFETY_CHIPS}
      />
    </div>
  );
}
