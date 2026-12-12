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
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  HAZARD_FLAG_CATEGORY_OPTIONS,
  extractBookingHazardFlag,
  getHazardCategoryLabel,
  type HazardFlagCategory,
} from "@/lib/consultDefaults";
import {
  formatRupiah,
  getInitials,
  useDemoApp,
  type QuoteLineItem,
} from "@/components/DemoAppProvider";
import { calculateQuoteTotals, validateQuoteItemInput } from "@/lib/quote";
import { TECH_PRE_ARRIVAL_SAFETY_CHIPS } from "@/lib/consultSafety";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import { ProChatSheet } from "@/components/ProChatSheet";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { UserAvatar } from "@/components/UserAvatar";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { useLiveSync } from "@/lib/useLiveSync";
import {
  DEMO_HOMEOWNER_AVATAR,
  DEMO_TECHNICIAN_AVATAR,
  resolveTechnicianAvatarUrl,
} from "@/lib/avatars";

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
    submitDisputeClarification,
    completionPhotoUrl,
    refreshBookings,
    authFetch,
  } = useDemoApp();

  const [items, setItems] = useState<QuoteLineItem[]>(() => quoteItems);
  const [newLabel, setNewLabel] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newSection, setNewSection] = useState<"parts" | "labor">("parts");
  const [sendingQuote, setSendingQuote] = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [resolving, setResolving] = useState<"refund" | "cs" | null>(null);
  const [proofUrl, setProofUrl] = useState(
    () => completionPhotoUrl || "/demo/ac-fixed.jpg"
  );
  const [uploadedProofUrl, setUploadedProofUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofUploadError, setProofUploadError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState(false);
  const [safetyChatOpen, setSafetyChatOpen] = useState(false);
  const [clarificationOpen, setClarificationOpen] = useState(false);
  const [clarificationText, setClarificationText] = useState("");
  const [sendingClarification, setSendingClarification] = useState(false);
  const [clarificationSaved, setClarificationSaved] = useState(false);
  const [hazardFormOpen, setHazardFormOpen] = useState(false);
  const [hazardCategory, setHazardCategory] =
    useState<HazardFlagCategory>("live_electrical");
  const [hazardNote, setHazardNote] = useState(
    HAZARD_FLAG_CATEGORY_OPTIONS[0].defaultNote
  );
  const [flaggingHazard, setFlaggingHazard] = useState(false);

  const homeownerName = homeownerProfile.fullName || "Homeowner";
  const homeownerInitials = getInitials(homeownerName);
  const homeownerAvatarUrl =
    homeownerProfile.avatarUrl || DEMO_HOMEOWNER_AVATAR;
  const techDisplayName = selectedTechName || technicianProfile.fullName || "Pak Budi";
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
    dbStatus === "ACCEPTED" ||
    dbStatus === "QUOTE_SENT" ||
    dbStatus === "IN_PROGRESS" ||
    dbStatus === "DECLINED_PENDING_REPORT" ||
    dbStatus === "HANDOVER_REVIEW" ||
    dbStatus === "PENDING_CONFIRMATION" ||
    dbStatus === "DISPUTED" ||
    dbStatus === "UNDER_CS_REVIEW" ||
    Boolean(liveBooking?.issue_report?.admin_mediation);

  async function handleSendClarification(e: React.FormEvent) {
    e.preventDefault();
    if (sendingClarification || isMutating) return;
    setErrorMsg(null);
    setSendingClarification(true);
    const res = await submitDisputeClarification(clarificationText);
    setSendingClarification(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not send clarification.");
      return;
    }
    setClarificationSaved(true);
    setClarificationOpen(false);
    setClarificationText("");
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
    const res = await escalateDisputeToCs(
      "Technician requested ToolMate Support mediation."
    );
    setResolving(null);
    if (!res.ok) setErrorMsg(res.error || "Could not escalate to support.");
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
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    const result = validateQuoteItemInput({
      label: newLabel,
      amount: newAmount,
      section: newSection,
    });
    if (!result.ok) {
      setErrorMsg(result.error);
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
      setErrorMsg(res.error || "Unable to submit itemized quote.");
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
        setProofUploadError(
          json?.error || "Could not upload completion photo. Please try again."
        );
        return;
      }
      setUploadedProofUrl(finalUrl);
    } catch {
      setProofUploadError("Could not upload completion photo. Please try again.");
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleMarkComplete() {
    if (markingComplete || uploadingProof) return;
    if (proofUrl.startsWith("blob:") && !uploadedProofUrl) {
      setErrorMsg(
        proofUploadError ||
          "Please wait for your completion photo to upload or select another photo."
      );
      return;
    }
    setMarkingComplete(true);
    setErrorMsg(null);
    const res = await markRepairComplete(uploadedProofUrl || proofUrl);
    setMarkingComplete(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to mark repair complete.");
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
        setErrorMsg(json?.error || "Unable to send safety hazard alert.");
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
  const displayArea =
    techBooking?.masked_area?.trim() || userLocation.area || "Kukusan, Depok";
  const displayAddress = isAddressMasked
    ? `${displayArea} (Exact address locked until accepted)`
    : techBooking?.full_address?.trim() || userLocation.address;

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    isAddressMasked ? displayArea : displayAddress
  )}`;

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Top Row (leaves right clearance for Demo pill) */}
      <div className="flex items-center justify-between gap-2 pr-[84px]">
        <Link
          href="/tech/jobs"
          aria-label="Back to technician jobs"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)]">
          Active On-Site Job · #{shortOrderId}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <h1 className="text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
          Job Brief &amp; Repair Execution
        </h1>
        <UserAvatar
          src={techAvatarUrl}
          name={techDisplayName}
          size="sm"
          tone="dark"
        />
      </div>

      {dbStatus === "DISPUTED" && (
        <section
          data-testid="tech-dispute-under-review-banner"
          className="mt-3.5 space-y-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-left"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              size={16}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
            />
            <div className="min-w-0 flex-1">
              <div className="font-display text-[13.5px] font-extrabold text-[var(--danger-title)]">
                Dispute Under Review
              </div>
              <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-primary)]">
                <span className="font-bold">
                  {issueReport?.category ||
                    liveBooking?.issue_report?.category ||
                    "Homeowner Complaint"}
                  :
                </span>{" "}
                {issueReport?.description ||
                  liveBooking?.issue_report?.reason ||
                  "Homeowner requested review before payout release."}
              </p>
            </div>
          </div>

          {existingClarification || clarificationSaved ? (
            <div className="rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-2 text-[11.5px] text-[var(--success-fg)]">
              <span className="font-bold">Clarification sent to Admin:</span>{" "}
              <span className="text-[var(--text-primary)]">
                {existingClarification || "Saved for ToolMate Admin review."}
              </span>
            </div>
          ) : clarificationOpen ? (
            <form onSubmit={handleSendClarification} className="space-y-2">
              <textarea
                rows={2}
                value={clarificationText}
                onChange={(e) => setClarificationText(e.target.value)}
                placeholder="Explain your on-site findings or work completed for Admin review..."
                className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setClarificationOpen(false)}
                  className="flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingClarification || clarificationText.trim().length < 5}
                  className="flex h-9 flex-[1.5] items-center justify-center rounded-lg bg-[var(--bg-header)] text-[12px] font-bold text-white disabled:opacity-60"
                >
                  {sendingClarification ? "Sending..." : "Submit Clarification"}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              data-testid="tech-send-clarification-btn"
              onClick={() => setClarificationOpen(true)}
              className="tm-tactile flex h-9 w-full items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Send Clarification
            </button>
          )}
        </section>
      )}

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        <AdminMediationBanner
          mediation={liveBooking?.issue_report?.admin_mediation}
          dbStatus={dbStatus}
          role="technician"
          onOpenChat={activeBookingId ? () => setSafetyChatOpen(true) : undefined}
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
                    {homeownerName} (Homeowner)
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
                    onClick={() => setSafetyChatOpen(true)}
                    className="tm-tactile inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 text-[12px] font-bold text-[var(--accent-primary)]"
                  >
                    <MessageSquare size={13} strokeWidth={2} />
                    <span>Chat Homeowner</span>
                  </button>
                )}
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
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
                alt="Homeowner issue photo"
                className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  {triageResult.issue_summary}
                </div>
                <p className="mt-0.5 text-[12px] leading-[1.4] text-[var(--text-secondary)]">
                  {triageResult.job_brief}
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
                <span>{triageResult.safety_alert}</span>
              </div>
            )}

            {bookingHazardFlag?.flagged && (
              <div className="mt-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px]">
                <div className="font-bold text-[var(--danger-title)]">
                  Safety Hazard Flagged ·{" "}
                  {getHazardCategoryLabel(bookingHazardFlag.category)}
                </div>
                <p className="mt-0.5 text-[var(--text-primary)]">
                  {bookingHazardFlag.stabilization_note}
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
                <span>Flag Safety Hazard</span>
              </button>
            )}

            {hazardFormOpen && (
              <form
                onSubmit={handleFlagBookingHazard}
                className="mt-3 space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3"
              >
                <div className="text-[12px] font-bold text-[var(--danger-title)]">
                  Send Safety Alert (Order Stays Active)
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {HAZARD_FLAG_CATEGORY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setHazardCategory(opt.value);
                        setHazardNote(opt.defaultNote);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-[11.5px] font-bold ${
                        hazardCategory === opt.value
                          ? "border-[var(--accent-primary)] bg-[var(--bg-card)] text-[var(--accent-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      }`}
                    >
                      {opt.label}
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
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={flaggingHazard || hazardNote.trim().length < 5}
                    className="h-9 flex-[1.5] rounded-lg bg-[var(--accent-primary)] text-[12px] font-bold text-white disabled:opacity-60"
                  >
                    {flaggingHazard ? "Sending..." : "Send Safety Alert"}
                  </button>
                </div>
              </form>
            )}
          </section>

          <Link
            href="/tech/inspection-report"
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            <FileText size={14} strokeWidth={1.75} />
            <span>Open Diagnostic Handover Report</span>
          </Link>
        </div>

        {/* Quote Builder OR Completion Proof */}
        <div className="space-y-3.5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {dbStatus === "IN_PROGRESS" ? (
            <section className="space-y-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  Complete Repair &amp; Upload Proof
                </h2>
                <span className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                  Quote Approved
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Attach a clean photo of the finished repair so {homeownerName} can confirm
                completion and release your full payout.
              </p>

              <div className="relative h-52 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-header)]">
                <img
                  src={proofUrl}
                  alt="Completed repair proof photo"
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--bg-header)] px-2.5 text-[11px] font-bold text-white">
                  <CheckCircle2
                    size={13}
                    strokeWidth={1.75}
                    className="text-[var(--success-fg)]"
                  />
                  <span>Completion Proof Ready</span>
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
                  {uploadingProof ? "Uploading Photo..." : "Replace Proof Photo"}
                </span>
              </button>

              {proofUploadError && (
                <p className="text-[12px] font-semibold text-[var(--danger-fg)]">
                  {proofUploadError}
                </p>
              )}

              {markingComplete ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3">
                  <ToolParadeLoader
                    size="sm"
                    label="Uploading completion proof..."
                  />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={markingComplete || uploadingProof}
                  onClick={handleMarkComplete}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  Mark Repair Complete
                </button>
              )}
            </section>
          ) : dbStatus === "DISPUTED" ? (
            <section className="space-y-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--danger-title)]">
                <AlertTriangle size={18} strokeWidth={1.75} />
                <span>Issue Reported · Payout Paused</span>
              </div>
              <p className="text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                {homeownerName} flagged an issue:{" "}
                <span className="font-semibold">
                  {issueReport?.description ||
                    liveBooking?.issue_report?.reason ||
                    "Review requested before payout release."}
                </span>
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={resolving !== null || isMutating}
                  onClick={() => void handleAcceptRefund()}
                  className="flex h-11 items-center justify-center rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 font-display text-[13px] font-bold text-[var(--danger-fg)] disabled:opacity-60"
                >
                  {resolving === "refund" ? "Refunding..." : "Accept Refund"}
                </button>
                <button
                  type="button"
                  disabled={resolving !== null || isMutating}
                  onClick={() => void handleEscalateCs()}
                  className="flex h-11 items-center justify-center rounded-xl bg-[var(--bg-header)] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {resolving === "cs" ? "Escalating..." : "Escalate to Support"}
                </button>
              </div>
            </section>
          ) : dbStatus === "UNDER_CS_REVIEW" ? (
            <section className="space-y-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                Under ToolMate Support Review
              </div>
              <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                Our support team is mediating this dispute. Funds remain safely paused until a decision is reached.
              </p>
            </section>
          ) : dbStatus === "REFUNDED" ? (
            <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                Order Refunded
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Held funds were refunded to {homeownerName} and your time slot is open again.
              </p>
              <Link
                href="/tech/jobs"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-[13px] font-bold text-white"
              >
                Back to Jobs Queue
              </Link>
            </section>
          ) : dbStatus === "PENDING_CONFIRMATION" ? (
            <section className="space-y-3 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>Completion Proof Uploaded</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                Waiting for {homeownerName} to confirm repair completion and release your payout.
              </p>
            </section>
          ) : dbStatus === "COMPLETED" ? (
            <section className="space-y-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>Repair Completed · Payment Released</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                {homeownerName} confirmed completion. Your full payout has been released.
              </p>
            </section>
          ) : dbStatus === "DECLINED_PENDING_REPORT" ? (
            <section className="space-y-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                Quote Declined · Handover Report Required
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Upload your diagnostic handover report so {homeownerName} can review it and release the Rp 35,000 inspection fee.
              </p>
              <Link
                href="/tech/inspection-report"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
              >
                Open Diagnostic Handover Report →
              </Link>
            </section>
          ) : dbStatus === "HANDOVER_REVIEW" ? (
            <section className="space-y-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                Handover Report Under Homeowner Review
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {homeownerName} is reviewing your diagnostic report. Rp 35,000 will release once confirmed.
              </p>
              <Link
                href="/tech/inspection-report"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-[12.5px] font-bold text-[var(--text-primary)]"
              >
                View Submitted Report
              </Link>
            </section>
          ) : dbStatus === "HANDOVER_COMPLETED" ? (
            <section className="space-y-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>Handover Approved · Rp 35,000 Released</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                Your diagnostic handover report was approved and the inspection fee has been paid out.
              </p>
            </section>
          ) : dbStatus === "QUOTE_SENT" ? (
            <section className="space-y-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>Itemized Quote Sent</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-primary)]">
                Total {formatRupiah(serverTotalQuote ?? subtotal)} ({formatRupiah(serverRemainingAmount ?? customerRemaining)} remaining after Rp 35,000 credit). Waiting for {homeownerName} to approve or decline.
              </p>
            </section>
          ) : dbStatus === "WAITING_TECH" ? (
            <section className="space-y-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                Accept Job Before Sending Quote
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Confirm this incoming request to unlock {homeownerName}&apos;s full address and open the Quote Builder.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void declineIncomingJob()}
                  className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] font-bold text-[var(--text-primary)] disabled:opacity-60"
                >
                  Decline
                </button>
                <button
                  type="button"
                  disabled={isMutating || isWaitingUnpaidPayment}
                  onClick={() => void acceptIncomingJob()}
                  className="flex h-11 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3 text-[13px] font-bold text-white disabled:opacity-50"
                >
                  {isWaitingUnpaidPayment ? "Awaiting Payment" : "Accept Job"}
                </button>
              </div>
            </section>
          ) : dbStatus !== "ACCEPTED" ? (
            <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                No Active Job in Progress
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Accept a new job from your queue to unlock the Quote Builder and repair workspace.
              </p>
              <Link
                href="/tech/jobs"
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
              >
                Go to Jobs Queue
              </Link>
            </section>
          ) : (
            <>
              <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
                <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  Itemized Repair Quote
                </h2>
                <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                  Totals update automatically and credit {homeownerName}&apos;s Rp 35,000
                  paid inspection fee.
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
                          {item.label}
                        </div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          {item.section}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                          {formatRupiah(item.amount)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${item.label}`}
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
                    placeholder="Part or labor description"
                    className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="Amount (Rp)"
                    className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <div
                    role="radiogroup"
                    aria-label="Quote line item type"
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
                          {sec === "parts" ? "Parts" : "Labor"}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-header)] px-2.5 text-[12px] font-bold text-white"
                  >
                    <Plus size={14} strokeWidth={1.75} />
                    <span>Add</span>
                  </button>
                </form>

                {/* Deduction Breakdown */}
                <div className="mt-4 space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-[12.5px]">
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>Quote Subtotal</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatRupiah(serverTotalQuote ?? subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--success-fg)]">
                    <span>Inspection Fee Deducted</span>
                    <span className="font-bold">
                      - {formatRupiah(inspectionCredit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[14px] font-extrabold text-[var(--text-primary)]">
                    <span>Remaining Customer Balance</span>
                    <span>
                      {formatRupiah(serverRemainingAmount ?? customerRemaining)}
                    </span>
                  </div>
                </div>
              </section>

              {sentNotice && (
                <div className="space-y-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-left">
                  <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--success-fg)]">
                    <CheckCircle2 size={16} strokeWidth={1.75} />
                    <span>
                      Quote sent ({formatRupiah(serverTotalQuote ?? subtotal)} total ·{" "}
                      {formatRupiah(serverRemainingAmount ?? customerRemaining)}{" "}
                      remaining). Waiting for homeowner approval.
                    </span>
                  </div>
                </div>
              )}

              {sendingQuote ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-3">
                  <ToolParadeLoader
                    size="sm"
                    label="Sending itemized quote..."
                  />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={items.length === 0 || sendingQuote || isMutating}
                  onClick={handleSendQuote}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  Send Itemized Quote
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <ProChatSheet
        open={safetyChatOpen}
        onClose={() => setSafetyChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={homeownerName}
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
        quickChips={TECH_PRE_ARRIVAL_SAFETY_CHIPS}
      />
    </div>
  );
}
