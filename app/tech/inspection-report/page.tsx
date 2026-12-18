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
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { isTechnicianPendingVerification } from "@/lib/auth";
import {
  getBookingStatusMeta,
  getRouteMismatchRedirect,
} from "@/lib/bookingRoutes";
import { bi, type BilingualText } from "@/lib/i18n";
import {
  formatRupiahLocale,
  localizeComplaint,
  localizeTechSafetyChips,
  resolveText,
} from "@/lib/demoLocalization";
import { useLiveSync } from "@/lib/useLiveSync";

const CHECKLIST_OPTIONS = [
  "Evaporator coil & drain pan",
  "Capacitor & electrical reading",
  "Compressor & pressure check",
  "Breaker & insulation safety check",
] as const;

/** Display labels only; the stored checklist values stay in English. */
const CHECKLIST_LABEL_ID: Record<string, string> = {
  "Evaporator coil & drain pan": "Koil evaporator & bak pembuangan",
  "Capacitor & electrical reading": "Kapasitor & pengukuran listrik",
  "Compressor & pressure check": "Kompresor & cek tekanan",
  "Breaker & insulation safety check": "Cek keamanan MCB & isolasi kabel",
};

const DEFAULT_SAFETY_NOTE = bi(
  "Turn off the dedicated circuit breaker before opening the cover.",
  "Matikan MCB khusus AC sebelum membuka penutup unit."
);

const PHOTO_UPLOAD_ERROR = bi(
  "Could not upload fault photo. Please try again.",
  "Foto kerusakan belum bisa diunggah. Silakan coba lagi."
);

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
  const { t, tr, locale } = useLanguage();

  const fileRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [photoUrl, setPhotoUrl] = useState(
    () => inspectionReport.photoUrl || "/demo/ac-component.jpg"
  );
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState<
    string | BilingualText | null
  >(null);
  // null = untouched demo prefill, rendered in the active language
  const [rootCauseDraft, setRootCause] = useState<string | null>(null);
  const [partsSummaryDraft, setPartsSummary] = useState<string | null>(null);
  const rootCause =
    rootCauseDraft ?? localizeComplaint(locale, inspectionReport.rootCause);
  const partsSummary =
    partsSummaryDraft ?? localizeComplaint(locale, inspectionReport.partsSummary);
  const [checkedComponents, setCheckedComponents] = useState<string[]>(() =>
    inspectionReport.checkedComponents &&
    inspectionReport.checkedComponents.length > 0
      ? inspectionReport.checkedComponents
      : [CHECKLIST_OPTIONS[0], CHECKLIST_OPTIONS[1]]
  );
  const [safetyNotesDraft, setSafetyNotes] = useState<string | null>(
    () => inspectionReport.safetyNotes || null
  );
  const safetyNotes =
    safetyNotesDraft ?? (locale === "id" ? DEFAULT_SAFETY_NOTE.id : DEFAULT_SAFETY_NOTE.en);
  const [submitting, setSubmitting] = useState(false);
  const [resolving, setResolving] = useState<"refund" | "cs" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");

  function openChat(channel: "order" | "support" = "order") {
    setChatInitialChannel(channel);
    setChatOpen(true);
  }

  const homeownerName = homeownerProfile.fullName || t("common.roleHomeowner");
  const chatShortHomeownerName = getChatShortName(
    homeownerName,
    t("common.roleHomeowner")
  );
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
        setPhotoUploadError(json?.error || PHOTO_UPLOAD_ERROR);
        return;
      }
      setUploadedPhotoUrl(finalUrl);
    } catch {
      setPhotoUploadError(PHOTO_UPLOAD_ERROR);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleConfirmHandoverRelease() {
    if (submitting || isMutating || uploadingPhoto || !canEdit) return;
    if (!photoUrl.trim()) {
      setErrorMsg(
        bi(
          "Attach an on-site fault photo before submitting your report.",
          "Lampirkan foto kerusakan di lokasi sebelum mengirim laporan."
        )
      );
      return;
    }
    if (photoUrl.startsWith("blob:") && !uploadedPhotoUrl) {
      setErrorMsg(
        photoUploadError ||
          bi(
            "Please wait for your fault photo to upload or select another photo.",
            "Tunggu foto kerusakan selesai terunggah atau pilih foto lain."
          )
      );
      return;
    }
    if (rootCause.trim().length < 10) {
      setErrorMsg(
        bi(
          "Describe the root cause clearly (at least 10 characters).",
          "Jelaskan penyebab utama dengan jelas (minimal 10 karakter)."
        )
      );
      return;
    }
    if (!partsSummary.trim()) {
      setErrorMsg(
        bi(
          "List the recommended spare parts or repair specs.",
          "Tuliskan suku cadang atau tindakan perbaikan yang disarankan."
        )
      );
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
      setErrorMsg(
        res.error ||
          bi(
            "Unable to submit handover report.",
            "Laporan serah terima belum bisa dikirim."
          )
      );
    }
  }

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
    const res = await escalateDisputeToCs("Technician requested ToolMate Support review of handover report.");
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
    : "TM-ORDER";

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28"
    >
      {/* Top Row (safe right clearance for floating Demo pill at 390px) */}
      <div className="flex items-start gap-3 pr-[88px]">
        <Link
          href="/tech/jobs"
          aria-label={tr("Back to jobs", "Kembali ke tugas")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 text-left">
          <h1 className="font-display text-[19px] font-extrabold leading-tight text-[var(--text-primary)]">
            {tr("Diagnostic Handover Report", "Laporan Serah Terima Pemeriksaan")}
          </h1>
          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
            {tr(
              "Inspection Protection & Carry-Forward",
              "Perlindungan Survei & Temuan Bisa Dibawa"
            )}{" "}
            · #{shortOrderId}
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
              ? tr(
                  "Quote Declined · Inspection Protection & Carry-Forward Complete",
                  "Penawaran Ditolak · Laporan Pemeriksaan Selesai"
                )
              : tr(
                  "Quote Declined · Inspection Protection & Carry-Forward Required",
                  "Penawaran Ditolak · Laporan Pemeriksaan Wajib Dikirim"
                )}
          </span>
        </span>
        <p className="text-left text-[11.5px] leading-snug text-[var(--text-secondary)]">
          {tr(
            "Proves on-site inspection so the Rp 35,000 fee is fair and gives the homeowner portable findings to bring to another technician.",
            "Bukti survei di lokasi agar biaya Rp 35.000 adil, sekaligus memberi pemilik rumah temuan yang bisa dibawa ke teknisi lain."
          )}
        </p>
        {activeBookingId && canOpenOrderChatForStatus(dbStatus) && (
          <button
            type="button"
            data-testid="tech-inspection-chat-btn"
            onClick={() => openChat("order")}
            className="tm-tactile flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 text-[12.5px] font-bold text-[var(--accent-primary)] transition-colors hover:opacity-90"
          >
            <MessageSquare size={14} strokeWidth={2} />
            <span>{`Chat ${chatShortHomeownerName}`}</span>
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
            currentLabel={getBookingStatusMeta(dbStatus, locale).label}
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
              {tr("1. On-Site Fault Photo", "1. Foto Kerusakan di Lokasi")}
            </h2>
            <span className="text-[11.5px] font-semibold text-[var(--success-fg)]">
              {tr("Required Proof", "Bukti Wajib")}
            </span>
          </div>

          {photoUrl ? (
            <div className="relative h-56 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-header)]">
              <img
                src={photoUrl}
                alt={tr("Inspected AC component photo", "Foto komponen AC yang diperiksa")}
                className="h-full w-full object-cover"
              />
              <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-xl bg-[var(--bg-header)] px-2.5 text-[11.5px] font-bold text-white">
                <CheckCircle2
                  size={13}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--success-fg)]"
                />
                <span>{tr("Fault photo verified", "Foto kerusakan terverifikasi")}</span>
              </span>
            </div>
          ) : (
            <div className="flex h-56 w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--accent-primary)] bg-[var(--accent-tint)] p-4 text-center">
              <Camera size={24} strokeWidth={1.65} className="text-[var(--accent-primary)]" />
              <div className="mt-2 text-[13px] font-bold text-[var(--text-primary)]">
                {tr("No component photo attached", "Belum ada foto komponen")}
              </div>
              <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "Required before releasing Rp 35,000 fee.",
                  "Wajib ada sebelum biaya Rp 35.000 dicairkan."
                )}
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
                  ? tr("Uploading...", "Mengunggah...")
                  : photoUrl
                    ? tr("Replace Photo", "Ganti Foto")
                    : tr("Upload Photo", "Unggah Foto")}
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
                <span>{tr("Remove Photo", "Hapus Foto")}</span>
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
                <span>{tr("Use Sample Photo", "Pakai Foto Contoh")}</span>
              </button>
            )}
          </div>
          {photoUploadError && (
            <p className="text-[12px] font-semibold text-[var(--danger-fg)]">
              {resolveText(locale, photoUploadError)}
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
              {tr("2. Diagnostic Findings", "2. Hasil Pemeriksaan")}
            </h2>

            <div>
              <label
                htmlFor="root-cause-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                {tr("ROOT CAUSE", "PENYEBAB UTAMA")}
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
                placeholder={tr(
                  "Describe the primary issue found during inspection...",
                  "Jelaskan masalah utama yang ditemukan saat pemeriksaan..."
                )}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="parts-summary-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                {tr("REQUIRED PARTS & ACTION", "SUKU CADANG & TINDAKAN")}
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
                placeholder={tr(
                  "List recommended repair steps or spare parts...",
                  "Tulis tindakan perbaikan atau suku cadang yang disarankan..."
                )}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-65"
              />
            </div>

            <div>
              <p className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
                {tr("COMPONENTS CHECKED", "KOMPONEN YANG DIPERIKSA")}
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
                      <span>
                        {locale === "id" ? (CHECKLIST_LABEL_ID[item] ?? item) : item}
                      </span>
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
                {tr("SAFETY NOTES FOR HOMEOWNER", "CATATAN KEAMANAN UNTUK PEMILIK RUMAH")}
              </label>
              <input
                id="safety-notes-input"
                type="text"
                disabled={!canEdit}
                value={safetyNotes}
                onChange={(e) => setSafetyNotes(e.target.value)}
                placeholder={tr(
                  "Any safety precaution before next technician arrives...",
                  "Langkah pengamanan sebelum teknisi berikutnya datang..."
                )}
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
                <span>{resolveText(locale, errorMsg)}</span>
              </div>
            )}

            {isCompleted ? (
              <div className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[var(--success-fg)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={16} strokeWidth={1.85} />
                    <span>
                      {tr(
                        "Handover Approved · Payout Released",
                        "Laporan Disetujui · Dana Dicairkan"
                      )}
                    </span>
                  </span>
                  <span>
                    {formatRupiahLocale(locale, Math.max(pendingPayout, 35000))}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-primary)]">
                  {tr(
                    "Homeowner approved your handover report and Rp 35,000 has been released.",
                    "Pemilik rumah menyetujui laporan Anda dan Rp 35.000 sudah dicairkan."
                  )}
                </p>
              </div>
            ) : isReviewPending ? (
              <div className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[var(--warning-title)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={15} strokeWidth={1.85} />
                    <span>
                      {tr("Sent for Homeowner Review", "Menunggu Tinjauan Pemilik Rumah")}
                    </span>
                  </span>
                  <span>{tr("Rp 35,000 held", "Rp 35.000 ditahan")}</span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  {tr(
                    "The homeowner is reviewing your diagnostic handover report. Rp 35,000 releases once they confirm.",
                    "Pemilik rumah sedang meninjau laporan Anda. Rp 35.000 dicairkan setelah mereka mengonfirmasi."
                  )}
                </p>
              </div>
            ) : isDisputed ? (
              <div className="space-y-3 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5">
                <div className="text-[13px] font-extrabold text-[var(--danger-title)]">
                  {tr(
                    "Homeowner Reported an Issue · Payout Paused",
                    "Pemilik Rumah Melaporkan Masalah · Pencairan Ditahan"
                  )}
                </div>
                <p className="text-[12px] text-[var(--text-primary)]">
                  {issueReport?.description ||
                    liveBooking?.issue_report?.reason ||
                    tr(
                      "The homeowner flagged a concern with the handover report.",
                      "Pemilik rumah melaporkan kendala pada laporan serah terima."
                    )}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={resolving !== null || isMutating}
                    onClick={() => void handleAcceptRefund()}
                    className="flex h-11 items-center justify-center rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 text-[12.5px] font-bold text-[var(--danger-fg)] disabled:opacity-60"
                  >
                    {resolving === "refund"
                      ? tr("Refunding...", "Memproses pengembalian...")
                      : tr("Accept Refund", "Setujui Pengembalian Dana")}
                  </button>
                  <button
                    type="button"
                    disabled={resolving !== null || isMutating}
                    onClick={() => void handleEscalateCs()}
                    className="flex h-11 items-center justify-center rounded-xl bg-[var(--bg-header)] px-3 text-[12.5px] font-bold text-white disabled:opacity-60"
                  >
                    {resolving === "cs"
                      ? tr("Escalating...", "Meneruskan...")
                      : tr("Escalate to Support", "Teruskan ke Tim Bantuan")}
                  </button>
                </div>
              </div>
            ) : isUnderCs ? (
              <div className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-3.5">
                <div className="text-[13px] font-extrabold text-[var(--warning-title)]">
                  {tr("Under ToolMate Support Review", "Sedang Ditinjau Tim Bantuan ToolMate")}
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  {tr(
                    "ToolMate Support is reviewing both sides. Funds remain safely paused until resolved.",
                    "Tim bantuan ToolMate sedang meninjau kedua pihak. Dana tetap ditahan dengan aman sampai selesai."
                  )}
                </p>
              </div>
            ) : isRefunded ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="text-[13px] font-extrabold text-[var(--text-primary)]">
                  {tr("Inspection Fee Refunded", "Biaya Survei Dikembalikan")}
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  {tr(
                    "The Rp 35,000 fee was refunded to the homeowner and your slot is open again.",
                    "Biaya Rp 35.000 sudah dikembalikan ke pemilik rumah dan jadwal Anda terbuka lagi."
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
                  <div className="flex items-center justify-between gap-2 font-bold text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock size={13} strokeWidth={1.9} />
                      <span>
                        {tr(
                          "Releases After Homeowner Review",
                          "Cair Setelah Ditinjau Pemilik Rumah"
                        )}
                      </span>
                    </span>
                    <span>{t("service.onSiteProPrice")}</span>
                  </div>
                </div>
                {submitting ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3">
                    <ToolParadeLoader
                      size="sm"
                      label={tr(
                        "Sending handover report for review...",
                        "Mengirim laporan untuk ditinjau..."
                      )}
                    />
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || isMutating || uploadingPhoto}
                    className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14px] font-bold text-white transition-opacity disabled:opacity-60"
                  >
                    {uploadingPhoto
                      ? tr("Uploading photo...", "Mengunggah foto...")
                      : tr(
                          "Submit Report for Homeowner Review",
                          "Kirim Laporan ke Pemilik Rumah"
                        )}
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
        quickChips={localizeTechSafetyChips(locale, TECH_PRE_ARRIVAL_SAFETY_CHIPS)}
      />
    </div>
  );
}
