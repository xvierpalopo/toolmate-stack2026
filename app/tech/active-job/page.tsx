"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  FileText,
  MapPin,
  MessageSquare,
  Plus,
  Receipt,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  HAZARD_FLAG_CATEGORY_OPTIONS,
  extractBookingHazardFlag,
  type HazardFlagCategory,
} from "@/lib/consultDefaults";
import {
  getInitials,
  useDemoApp,
  type QuoteLineItem,
} from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import {
  formatRupiahLocale,
  localizeComplaint,
  localizeTechSafetyChips,
  localizeHazardCategory,
  localizeHazardNote,
  quoteErrorText,
  resolveText,
} from "@/lib/demoLocalization";
import { calculateQuoteTotals, validateQuoteItemInput } from "@/lib/quote";
import { TECH_PRE_ARRIVAL_SAFETY_CHIPS } from "@/lib/consultSafety";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import { EscrowAuditTrail } from "@/components/EscrowAuditTrail";
import { BookingReceiptSheet } from "@/components/OrderHistoryAndReceiptSection";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { UserAvatar } from "@/components/UserAvatar";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { hasRealHandoverReport } from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";
import {
  DEMO_HOMEOWNER_AVATAR,
  DEMO_TECHNICIAN_AVATAR,
  resolveTechnicianAvatarUrl,
} from "@/lib/avatars";

const PROOF_UPLOAD_ERROR = bi(
  "Could not upload completion photo. Please try again.",
  "Foto hasil kerja belum bisa diunggah. Silakan coba lagi."
);

export default function TechActiveJobPage() {
  const {
    activeBookingId,
    authUser,
    liveBooking,
    liveBookingsRole,
    homeownerProfile,
    technicianProfile,
    selectedTechId,
    selectedTechName,
    userLocation,
    triageInput,
    triageResult,
    quoteItems,
    serverTotalQuote,
    serverRemainingAmount,
    issueReport,
    isMutating,
    sendQuote,
    acceptIncomingJob,
    declineIncomingJob,
    markRepairComplete,
    acceptDisputeRefund,
    escalateDisputeToCs,
    completionPhotoUrl,
    refreshBookings,
    authFetch,
  } = useDemoApp();
  const { t, tr, locale } = useLanguage();
  const rupiah = (amount: number) => formatRupiahLocale(locale, amount);

  const [items, setItems] = useState<QuoteLineItem[]>(() => quoteItems);
  const [newLabel, setNewLabel] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newSection, setNewSection] = useState<"parts" | "labor">("parts");
  const [sendingQuote, setSendingQuote] = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [incomingAction, setIncomingAction] = useState<"accept" | "decline" | null>(
    null
  );
  const [resolving, setResolving] = useState<"refund" | "cs" | null>(null);
  const [proofUrl, setProofUrl] = useState(
    () => completionPhotoUrl || "/demo/ac-fixed.jpg"
  );
  const [uploadedProofUrl, setUploadedProofUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofUploadError, setProofUploadError] = useState<
    string | BilingualText | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [sentNotice, setSentNotice] = useState(false);
  const [safetyChatOpen, setSafetyChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");
  const [hazardFormOpen, setHazardFormOpen] = useState(false);
  const [hazardCategory, setHazardCategory] =
    useState<HazardFlagCategory>("live_electrical");
  // null = untouched default note, rendered in the active language
  const [hazardNoteDraft, setHazardNote] = useState<string | null>(null);
  const [flaggingHazard, setFlaggingHazard] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  function openChat(channel: "order" | "support" = "order") {
    setChatInitialChannel(channel);
    setSafetyChatOpen(true);
  }

  const homeownerName = homeownerProfile.fullName || t("common.roleHomeowner");
  const homeownerInitials = getInitials(homeownerName);
  const homeownerAvatarUrl =
    homeownerProfile.avatarUrl || DEMO_HOMEOWNER_AVATAR;
  const techDisplayName =
    (authUser?.role === "technician" ? authUser.fullName : null) ||
    selectedTechName ||
    technicianProfile.fullName ||
    t("common.roleTechnician");
  const techAvatarUrl =
    authUser?.role === "technician" && authUser.avatarUrl
      ? authUser.avatarUrl
      : technicianProfile.avatarUrl ||
        resolveTechnicianAvatarUrl(selectedTechId) ||
        DEMO_TECHNICIAN_AVATAR;
  const dbStatus = liveBooking?.status ?? null;
  const existingClarification =
    liveBooking?.issue_report?.technician_clarification || null;
  const canChatHomeowner =
    canOpenOrderChatForStatus(dbStatus) ||
    Boolean(liveBooking?.issue_report?.admin_mediation);
  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "technician",
    liveBooking?.issue_report?.order_chat
  );
  const chatShortHomeownerName = getChatShortName(
    homeownerName,
    t("common.roleHomeowner")
  );
  const hazardOption =
    HAZARD_FLAG_CATEGORY_OPTIONS.find((opt) => opt.value === hazardCategory) ??
    HAZARD_FLAG_CATEGORY_OPTIONS[0];
  const hazardNote =
    hazardNoteDraft ??
    localizeHazardNote(locale, hazardOption.value, hazardOption.defaultNote);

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

  async function handleAcceptIncomingJob() {
    if (incomingAction !== null || isMutating || isWaitingUnpaidPayment) return;
    setErrorMsg(null);
    setIncomingAction("accept");
    try {
      const res = await acceptIncomingJob();
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            bi(
              "Could not accept this job right now. Please try again.",
              "Tugas ini belum bisa diterima sekarang. Silakan coba lagi."
            )
        );
      }
    } catch {
      setErrorMsg(
        bi(
          "Connection issue while accepting this job. Please try again.",
          "Koneksi terganggu saat menerima tugas. Silakan coba lagi."
        )
      );
    } finally {
      setIncomingAction(null);
    }
  }

  async function handleDeclineIncomingJob() {
    if (incomingAction !== null || isMutating) return;
    setErrorMsg(null);
    setIncomingAction("decline");
    try {
      const res = await declineIncomingJob();
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            bi(
              "Could not decline this job right now. Please try again.",
              "Tugas ini belum bisa ditolak sekarang. Silakan coba lagi."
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
      setIncomingAction(null);
    }
  }

  const proofFileRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const isPendingVerification = isTechnicianPendingVerification(authUser);

  useEffect(() => {
    if (isPendingVerification) return;
    void refreshBookings("technician");
  }, [isPendingVerification, refreshBookings]);

  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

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

  const issuePhoto = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const { totalQuote: subtotal, inspectionCredit, remainingAmount: customerRemaining } =
    calculateQuoteTotals(items);
  const sentItems =
    liveBooking?.quote_items && liveBooking.quote_items.length > 0
      ? liveBooking.quote_items
      : items;
  const sentTotals = calculateQuoteTotals(sentItems);
  const sentTotalQuote =
    liveBooking?.total_quote ?? serverTotalQuote ?? sentTotals.totalQuote;
  const sentRemaining =
    liveBooking?.remaining_amount ??
    serverRemainingAmount ??
    sentTotals.remainingAmount;
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-ORDER";

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    const result = validateQuoteItemInput({
      label: newLabel,
      amount: newAmount,
      section: newSection,
    });
    if (!result.ok) {
      setErrorMsg(quoteErrorText(result.error));
      return;
    }
    setErrorMsg(null);
    setItems((prev) => [
      ...prev,
      {
        id: `q-${prev.length + 1}-${result.item.amount}`,
        section: result.item.section,
        label: result.item.label,
        amount: result.item.amount,
      },
    ]);
    setNewLabel("");
    setNewAmount("");
  }

  function handleRemoveItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  async function handleSendQuote() {
    if (items.length === 0 || sendingQuote) return;
    setSendingQuote(true);
    setErrorMsg(null);
    const res = await sendQuote(items);
    setSendingQuote(false);
    if (!res.ok) {
      setErrorMsg(
        res.error ||
          bi(
            "Unable to submit itemized quote.",
            "Penawaran rinci belum bisa dikirim."
          )
      );
      return;
    }
    setSentNotice(true);
  }

  async function handleProofPhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    blobUrlRef.current = nextUrl;
    setProofUrl(nextUrl);
    setUploadedProofUrl(null);
    setProofUploadError(null);
    setErrorMsg(null);
    setUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      formData.append("folder", "completion");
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
        setProofUploadError(json?.error || PROOF_UPLOAD_ERROR);
        return;
      }
      setUploadedProofUrl(finalUrl);
    } catch {
      setProofUploadError(PROOF_UPLOAD_ERROR);
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleMarkComplete() {
    if (markingComplete || uploadingProof) return;
    if (proofUrl.startsWith("blob:") && !uploadedProofUrl) {
      setErrorMsg(
        proofUploadError ||
          bi(
            "Please wait for your completion photo to upload or select another photo.",
            "Tunggu foto hasil kerja selesai terunggah atau pilih foto lain."
          )
      );
      return;
    }
    setMarkingComplete(true);
    setErrorMsg(null);
    const res = await markRepairComplete(uploadedProofUrl || proofUrl);
    setMarkingComplete(false);
    if (!res.ok) {
      setErrorMsg(
        res.error ||
          bi(
            "Unable to mark repair complete.",
            "Perbaikan belum bisa ditandai selesai."
          )
      );
    }
  }

  async function handleFlagBookingHazard(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBookingId || flaggingHazard) return;
    setFlaggingHazard(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/hazard-flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "technician_booking",
          booking_id: activeBookingId,
          category: hazardCategory,
          stabilization_note: hazardNote.trim(),
          technician_id: authUser?.technicianId || selectedTechId,
          technician_name: techDisplayName,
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
      setHazardFormOpen(false);
      await refreshBookings("technician");
    } finally {
      setFlaggingHazard(false);
    }
  }

  const techBooking = liveBookingsRole === "technician" ? liveBooking : null;
  const stage1Tx = techBooking?.escrow_transactions?.find(
    (tx) => tx.stage === "INSPECTION_FEE"
  );
  const isStage1Paid =
    stage1Tx?.status === "HELD_IN_ESCROW" || stage1Tx?.status === "PAID_OUT";
  const isWaitingUnpaidPayment = dbStatus === "WAITING_TECH" && !isStage1Paid;
  const bookingHazardFlag = extractBookingHazardFlag(techBooking?.issue_report);
  const canFlagBookingHazard =
    Boolean(activeBookingId) &&
    (dbStatus === "WAITING_TECH" || dbStatus === "ACCEPTED") &&
    !triageResult.is_hazard &&
    !bookingHazardFlag?.flagged;
  const isAddressMasked = techBooking?.address_masked ?? false;
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const showStandaloneHandoverLink =
    dbStatus === "HANDOVER_COMPLETED" ||
    ((dbStatus === "DISPUTED" || dbStatus === "UNDER_CS_REVIEW") &&
      hasHandoverReport);
  const displayArea =
    techBooking?.masked_area?.trim() ||
    userLocation.area ||
    tr("Nearby Area", "Area Sekitar");
  const displayAddress = isAddressMasked
    ? tr(
        `${displayArea} (Exact address locked until accepted)`,
        `${displayArea} (Alamat lengkap terbuka setelah tugas diterima)`
      )
    : techBooking?.full_address?.trim() || userLocation.address;

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    isAddressMasked ? displayArea : displayAddress
  )}`;

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28"
    >
      {/* Top Row (leaves right clearance for Demo pill) */}
      <div className="flex items-center justify-between gap-2 pr-[96px]">
        <Link
          href="/tech/jobs"
          aria-label={tr("Back to technician jobs", "Kembali ke daftar tugas")}
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 min-w-0 items-center truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)]">
          <span className="truncate">#{shortOrderId}</span>
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <h1 className="text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
          {tr("Pre-Visit Job Brief & Repair", "Ringkasan Tugas Pra-Kunjungan & Perbaikan")}
        </h1>
        <UserAvatar
          src={techAvatarUrl}
          name={techDisplayName}
          size="sm"
          tone="dark"
        />
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        <AdminMediationBanner
          mediation={liveBooking?.issue_report?.admin_mediation}
          dbStatus={dbStatus}
          role="technician"
          onOpenChat={activeBookingId ? () => openChat("support") : undefined}
        />

        {/* Customer & Safety Brief */}
        <div className="space-y-3.5">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                  src={homeownerAvatarUrl}
                  name={homeownerName}
                  initials={homeownerInitials}
                  size="md"
                  tone="accent"
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                    {homeownerName} ({t("common.roleHomeowner")})
                  </div>
                  <div className="flex items-center gap-1 text-[12px] text-[var(--text-secondary)]">
                    <MapPin size={12} strokeWidth={1.65} className="shrink-0 text-[var(--accent-primary)]" />
                    <span className="truncate">{displayArea}</span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {canChatHomeowner && (
                  <button
                    type="button"
                    data-testid="tech-pre-arrival-chat-btn"
                    aria-label={tr("Chat Homeowner", "Chat Pemilik Rumah")}
                    onClick={() => openChat("order")}
                    className="tm-tactile inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 text-[12px] font-bold text-[var(--accent-primary)]"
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
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <ExternalLink size={13} strokeWidth={1.75} />
                  <span>Maps</span>
                </a>
              </div>
            </div>

            <p className="mt-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[12px] text-[var(--text-primary)]">
              {displayAddress}
            </p>

            <div className="mt-3 flex items-start gap-3">
              <img
                src={issuePhoto}
                alt={tr("Homeowner issue photo", "Foto masalah dari pemilik rumah")}
                className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  {localizeComplaint(locale, triageResult.issue_summary)}
                </div>
                <p className="mt-0.5 text-[12px] leading-[1.4] text-[var(--text-secondary)]">
                  {localizeComplaint(locale, triageResult.job_brief)}
                </p>
              </div>
            </div>

            {triageResult.safety_alert && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-tint)] p-3 text-[12px] font-semibold text-[var(--text-primary)]">
                <AlertTriangle
                  size={15}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--accent-primary)]"
                />
                <span>{localizeComplaint(locale, triageResult.safety_alert)}</span>
              </div>
            )}

            {bookingHazardFlag?.flagged && (
              <div className="mt-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px]">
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

            {canFlagBookingHazard && !hazardFormOpen && (
              <button
                type="button"
                data-testid="tech-active-flag-hazard-btn"
                onClick={() => setHazardFormOpen(true)}
                className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--danger-fg)] underline underline-offset-2"
              >
                <ShieldAlert size={13} strokeWidth={2} />
                <span>{tr("Flag Safety Hazard", "Tandai Bahaya Keselamatan")}</span>
              </button>
            )}

            {hazardFormOpen && (
              <form
                onSubmit={handleFlagBookingHazard}
                className="mt-3 space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3"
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
                        setHazardCategory(opt.value);
                        setHazardNote(null);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-[11.5px] font-bold ${
                        hazardCategory === opt.value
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
                  value={hazardNote}
                  onChange={(e) => setHazardNote(e.target.value)}
                  className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHazardFormOpen(false)}
                    className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-secondary)]"
                  >
                    {t("common.cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={flaggingHazard || hazardNote.trim().length < 5}
                    className="h-9 flex-[1.5] rounded-lg bg-[var(--accent-primary)] text-[12px] font-bold text-white disabled:opacity-60"
                  >
                    {flaggingHazard
                      ? tr("Sending...", "Mengirim...")
                      : tr("Send Safety Alert", "Kirim Peringatan")}
                  </button>
                </div>
              </form>
            )}
          </section>

          {showStandaloneHandoverLink && (
            <Link
              href="/tech/inspection-report"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <FileText size={14} strokeWidth={1.75} />
              <span>{tr("View Diagnostic Handover Report", "Lihat Laporan Pemeriksaan")}</span>
            </Link>
          )}
        </div>

        {/* Quote Builder OR Completion Proof */}
        <div className="space-y-3.5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{resolveText(locale, errorMsg)}</span>
            </div>
          )}

          {dbStatus === "IN_PROGRESS" ? (
            <section className="space-y-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {tr("Complete Repair & Upload Proof", "Selesaikan & Unggah Bukti")}
                </h2>
                <span className="shrink-0 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                  {tr("Quote Approved", "Penawaran Disetujui")}
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {tr(
                  `Attach a clean photo of the finished repair so ${homeownerName} can confirm completion and release your full payout.`,
                  `Lampirkan foto hasil perbaikan yang jelas agar ${homeownerName} bisa mengonfirmasi dan pembayaran Anda dicairkan penuh.`
                )}
              </p>

              <div className="relative h-52 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-header)]">
                <img
                  src={proofUrl}
                  alt={tr("Completed repair proof photo", "Foto bukti perbaikan selesai")}
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--bg-header)] px-2.5 text-[11px] font-bold text-white">
                  <CheckCircle2
                    size={13}
                    strokeWidth={1.75}
                    className="text-[var(--success-fg)]"
                  />
                  <span>{tr("Completion Proof Ready", "Bukti Selesai Siap")}</span>
                </span>
              </div>

              <input
                ref={proofFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleProofPhotoPick(e)}
                className="hidden"
              />

              <button
                type="button"
                disabled={uploadingProof}
                onClick={() => proofFileRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                <Camera size={14} strokeWidth={1.75} />
                <span>
                  {uploadingProof
                    ? tr("Uploading Photo...", "Mengunggah Foto...")
                    : tr("Replace Proof Photo", "Ganti Foto Bukti")}
                </span>
              </button>

              {proofUploadError && (
                <p className="text-[12px] font-semibold text-[var(--danger-fg)]">
                  {resolveText(locale, proofUploadError)}
                </p>
              )}

              {markingComplete ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3">
                  <ToolParadeLoader
                    size="sm"
                    label={tr("Uploading completion proof...", "Mengunggah bukti selesai...")}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={markingComplete || uploadingProof}
                  onClick={handleMarkComplete}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  {tr("Mark Repair Complete", "Tandai Perbaikan Selesai")}
                </button>
              )}
            </section>
          ) : dbStatus === "DISPUTED" ? (
            <section
              data-testid="tech-dispute-under-review-banner"
              className="space-y-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-left"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  size={18}
                  strokeWidth={1.85}
                  className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[15px] font-extrabold text-[var(--danger-title)]">
                    {tr(
                      "Dispute Under Review · Payout Paused",
                      "Kendala Sedang Ditinjau · Pencairan Ditahan"
                    )}
                  </div>
                  <p className="mt-1 text-[12px] font-bold leading-snug text-[var(--danger-fg)]">
                    {tr(
                      "Funds held (awaiting verification / mediation) — safely recorded in escrow, payout paused.",
                      "Dana ditahan (menunggu verifikasi / mediasi) — tercatat aman di sistem, belum cair."
                    )}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                    <span className="font-bold">
                      {localizeComplaint(
                        locale,
                        issueReport?.category ||
                          liveBooking?.issue_report?.category ||
                          "Homeowner Complaint"
                      )}
                      :
                    </span>{" "}
                    {issueReport?.description ||
                      liveBooking?.issue_report?.reason ||
                      tr(
                        "Homeowner requested review before payout release.",
                        "Pemilik rumah meminta peninjauan sebelum dana dicairkan."
                      )}
                  </p>
                </div>
              </div>

              {existingClarification && (
                <div className="rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-2 text-[11.5px] text-[var(--success-fg)]">
                  <span className="font-bold">
                    {tr("Previous clarification on file:", "Klarifikasi sebelumnya:")}
                  </span>{" "}
                  <span className="text-[var(--text-primary)]">
                    {existingClarification}
                  </span>
                </div>
              )}

              <button
                type="button"
                data-testid="tech-send-clarification-btn"
                onClick={() => openChat("support")}
                className="tm-tactile flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <MessageSquare
                  size={14}
                  strokeWidth={2}
                  className="text-[var(--accent-primary)]"
                />
                <span>{tr("Send Clarification via Admin Support", "Kirim Klarifikasi lewat Tim Bantuan")}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  disabled={resolving !== null || isMutating}
                  onClick={() => void handleAcceptRefund()}
                  className="flex h-11 items-center justify-center rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 font-display text-[13px] font-bold text-[var(--danger-fg)] disabled:opacity-60"
                >
                  {resolving === "refund"
                    ? tr("Refunding...", "Memproses pengembalian...")
                    : tr("Accept Refund", "Setujui Pengembalian Dana")}
                </button>
                <button
                  type="button"
                  disabled={resolving !== null || isMutating}
                  onClick={() => void handleEscalateCs()}
                  className="flex h-11 items-center justify-center rounded-xl bg-[var(--bg-header)] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {resolving === "cs"
                    ? tr("Escalating...", "Meneruskan...")
                    : tr("Escalate to Support", "Teruskan ke Tim Bantuan")}
                </button>
              </div>
            </section>
          ) : dbStatus === "UNDER_CS_REVIEW" ? (
            <section className="space-y-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                {tr("Under ToolMate Support Review", "Sedang Ditinjau Tim Bantuan ToolMate")}
              </div>
              <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                {tr(
                  "Funds held (awaiting verification / mediation) — recorded safely in escrow until support finishes review.",
                  "Dana ditahan (menunggu verifikasi / mediasi) — tercatat aman di sistem sampai tim bantuan selesai meninjau."
                )}
              </p>
            </section>
          ) : dbStatus === "REFUNDED" ? (
            <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                {tr("Order Refunded", "Dana Pesanan Dikembalikan")}
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {tr(
                  `Held funds were refunded to ${homeownerName} and your time slot is open again.`,
                  `Dana yang ditahan sudah dikembalikan ke ${homeownerName} dan jadwal Anda terbuka lagi.`
                )}
              </p>
              <Link
                href="/tech/jobs"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-[13px] font-bold text-white"
              >
                {tr("Back to Jobs Queue", "Kembali ke Daftar Tugas")}
              </Link>
            </section>
          ) : dbStatus === "PENDING_CONFIRMATION" ? (
            <section className="space-y-3 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>{tr("Completion Proof Uploaded", "Bukti Selesai Terkirim")}</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                {tr(
                  `Funds held (48-hour verification window) — recorded safely in escrow. Payout releases once ${homeownerName} confirms or after 48 hours.`,
                  `Dana ditahan (masa tahan 48 jam — menunggu verifikasi). Tercatat aman di sistem dan cair setelah ${homeownerName} konfirmasi atau lewat 48 jam.`
                )}
              </p>
            </section>
          ) : dbStatus === "COMPLETED" ? (
            <section className="space-y-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>{tr("Repair Completed · Payment Released", "Perbaikan Selesai · Dana Dicairkan")}</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                {tr(
                  `${homeownerName} confirmed completion. Your full payout has been released.`,
                  `${homeownerName} sudah mengonfirmasi. Pembayaran penuh Anda sudah dicairkan.`
                )}
              </p>
            </section>
          ) : dbStatus === "DECLINED_PENDING_REPORT" ? (
            <section className="space-y-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                {tr(
                  "Quote Declined · Handover Report Required",
                  "Penawaran Ditolak · Laporan Pemeriksaan Wajib"
                )}
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {tr(
                  `Upload your diagnostic handover report so ${homeownerName} can review it and release the Rp 35,000 inspection fee.`,
                  `Unggah laporan pemeriksaan agar ${homeownerName} bisa meninjaunya dan biaya survei Rp 35.000 dicairkan.`
                )}
              </p>
              <Link
                href="/tech/inspection-report"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
              >
                {tr("Open Diagnostic Handover Report →", "Buka Laporan Pemeriksaan →")}
              </Link>
            </section>
          ) : dbStatus === "HANDOVER_REVIEW" ? (
            <section className="space-y-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                {tr(
                  "Handover Report Under Homeowner Review",
                  "Laporan Sedang Ditinjau Pemilik Rumah"
                )}
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {tr(
                  `${homeownerName} is reviewing your diagnostic report. Rp 35,000 will release once confirmed.`,
                  `${homeownerName} sedang meninjau laporan Anda. Rp 35.000 dicairkan setelah dikonfirmasi.`
                )}
              </p>
              <Link
                href="/tech/inspection-report"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-[12.5px] font-bold text-[var(--text-primary)]"
              >
                {tr("View Submitted Report", "Lihat Laporan Terkirim")}
              </Link>
            </section>
          ) : dbStatus === "HANDOVER_COMPLETED" ? (
            <section className="space-y-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>{tr("Handover Approved · Rp 35,000 Released", "Laporan Disetujui · Rp 35.000 Dicairkan")}</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                {tr(
                  "Your diagnostic handover report was approved and the inspection fee has been paid out.",
                  "Laporan pemeriksaan Anda disetujui dan biaya survei sudah dicairkan."
                )}
              </p>
            </section>
          ) : dbStatus === "QUOTE_SENT" ? (
            <section className="space-y-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>{tr("Itemized Quote Sent", "Penawaran Rinci Terkirim")}</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                {tr(
                  `Total ${rupiah(sentTotalQuote)} (${rupiah(sentRemaining)} remaining after Rp 35,000 credit). Waiting for ${homeownerName} to approve or decline.`,
                  `Total ${rupiah(sentTotalQuote)} (sisa ${rupiah(sentRemaining)} setelah dipotong Rp 35.000). Menunggu ${homeownerName} menyetujui atau menolak.`
                )}
              </p>
            </section>
          ) : dbStatus === "WAITING_TECH" ? (
            <section className="space-y-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                {tr("Accept Job Before Sending Quote", "Terima Tugas Sebelum Kirim Penawaran")}
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {tr(
                  `Confirm this incoming request to unlock ${homeownerName}'s full address and open the Quote Builder.`,
                  `Terima permintaan ini untuk membuka alamat lengkap ${homeownerName} dan mulai menyusun penawaran.`
                )}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isMutating || incomingAction !== null}
                  onClick={() => void handleDeclineIncomingJob()}
                  className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] font-bold text-[var(--text-primary)] disabled:opacity-60"
                >
                  {incomingAction === "decline"
                    ? tr("Declining...", "Menolak...")
                    : tr("Decline", "Tolak")}
                </button>
                <button
                  type="button"
                  disabled={
                    isMutating ||
                    incomingAction !== null ||
                    isWaitingUnpaidPayment
                  }
                  onClick={() => void handleAcceptIncomingJob()}
                  className="flex h-11 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3 text-[13px] font-bold text-white disabled:opacity-50"
                >
                  {incomingAction === "accept"
                    ? tr("Accepting...", "Menerima...")
                    : isWaitingUnpaidPayment
                      ? tr("Awaiting Payment", "Menunggu Pembayaran")
                      : tr("Accept Job", "Terima Tugas")}
                </button>
              </div>
            </section>
          ) : dbStatus !== "ACCEPTED" ? (
            <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                {tr("No Active Job in Progress", "Belum Ada Tugas Berjalan")}
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {tr(
                  "Accept a new job from your queue to unlock the Quote Builder and repair workspace.",
                  "Terima tugas baru dari daftar untuk mulai menyusun penawaran dan mengerjakan perbaikan."
                )}
              </p>
              <Link
                href="/tech/jobs"
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
              >
                {tr("Go to Jobs Queue", "Buka Daftar Tugas")}
              </Link>
            </section>
          ) : (
            <>
              <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
                <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {tr("Itemized Repair Quote", "Penawaran Perbaikan Rinci")}
                </h2>
                <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                  {tr(
                    `Totals update automatically and credit ${homeownerName}'s Rp 35,000 paid inspection fee.`,
                    `Total dihitung otomatis dan sudah dipotong biaya survei Rp 35.000 yang dibayar ${homeownerName}.`
                  )}
                </p>

                {/* Current Items */}
                <div className="mt-3 divide-y divide-[var(--border-divider)] rounded-xl border border-[var(--border-subtle)]">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold text-[var(--text-primary)]">
                          {localizeComplaint(locale, item.label)}
                        </div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          {item.section === "labor"
                            ? tr("Labor", "Jasa")
                            : tr("Parts", "Suku Cadang")}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                          {rupiah(item.amount)}
                        </span>
                        <button
                          type="button"
                          aria-label={tr(`Remove ${item.label}`, `Hapus ${item.label}`)}
                          onClick={() => handleRemoveItem(item.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger-fg)]"
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Line Item */}
                <form
                  onSubmit={handleAddItem}
                  className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder={tr("Part or labor description", "Nama suku cadang atau jasa")}
                    className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder={tr("Amount (Rp)", "Nominal (Rp)")}
                    className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <div
                    role="radiogroup"
                    aria-label={tr("Quote line item type", "Jenis rincian penawaran")}
                    className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1"
                  >
                    {(["parts", "labor"] as const).map((sec) => {
                      const active = newSection === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setNewSection(sec)}
                          className={`flex h-8 items-center justify-center rounded-lg text-[12px] font-bold transition-colors ${
                            active
                              ? "bg-[var(--bg-header)] text-white"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {sec === "parts"
                            ? tr("Parts", "Suku Cadang")
                            : tr("Labor", "Jasa")}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-header)] px-2.5 text-[12px] font-bold text-white"
                  >
                    <Plus size={14} strokeWidth={1.75} />
                    <span>{tr("Add", "Tambah")}</span>
                  </button>
                </form>

                {/* Deduction Breakdown */}
                <div className="mt-4 space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-[12.5px]">
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>{tr("Quote Subtotal", "Subtotal Penawaran")}</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {rupiah(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--success-fg)]">
                    <span>{tr("Inspection Fee Deducted", "Potongan Biaya Survei")}</span>
                    <span className="font-bold">
                      - {rupiah(inspectionCredit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[14px] font-extrabold text-[var(--text-primary)]">
                    <span>{tr("Remaining Customer Balance", "Sisa Tagihan Pelanggan")}</span>
                    <span>
                      {rupiah(customerRemaining)}
                    </span>
                  </div>
                </div>
              </section>

              {sentNotice && (
                <div className="space-y-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-left">
                  <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--success-fg)]">
                    <CheckCircle2 size={16} strokeWidth={1.75} />
                    <span>
                      {tr(
                        `Quote sent (${rupiah(sentTotalQuote)} total · ${rupiah(sentRemaining)} remaining). Waiting for homeowner approval.`,
                        `Penawaran terkirim (total ${rupiah(sentTotalQuote)} · sisa ${rupiah(sentRemaining)}). Menunggu persetujuan pemilik rumah.`
                      )}
                    </span>
                  </div>
                </div>
              )}

              {sendingQuote ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-3">
                  <ToolParadeLoader
                    size="sm"
                    label={tr("Sending itemized quote...", "Mengirim penawaran rinci...")}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={items.length === 0 || sendingQuote || isMutating}
                  onClick={handleSendQuote}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  {tr("Send Itemized Quote", "Kirim Penawaran Rinci")}
                </button>
              )}
            </>
          )}

          {techBooking && (
            <div className="space-y-3">
              <EscrowAuditTrail
                transactions={techBooking.escrow_transactions}
                bookingStatus={dbStatus}
                role="technician"
              />
              <button
                type="button"
                data-testid="tech-open-active-receipt-btn"
                onClick={() => setReceiptOpen(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <Receipt size={15} strokeWidth={1.9} />
                <span>
                  {tr(
                    "View Earnings & Transaction Breakdown",
                    "Lihat Rincian Pendapatan & Transaksi"
                  )}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      <BookingReceiptSheet
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        booking={techBooking}
        role="technician"
        homeownerDisplayName={homeownerName}
      />

      <ProChatSheet
        open={safetyChatOpen}
        onClose={() => setSafetyChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={homeownerName}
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
        quickChips={localizeTechSafetyChips(locale, TECH_PRE_ARRIVAL_SAFETY_CHIPS)}
      />
    </div>
  );
}
