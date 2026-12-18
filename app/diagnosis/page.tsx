"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Lock,
  MessageSquare,
  Phone,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { HomeownerStepIndicator } from "@/components/HomeownerStepIndicator";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { OnlineConsultSheet } from "@/components/OnlineConsultSheet";
import {
  MidtransPaymentSheet,
  type MidtransChargeBundle,
} from "@/components/MidtransPaymentSheet";
import {
  buildInstantDemoCharge,
  isDemoAccountSession,
} from "@/lib/demoPaymentFastPath";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  formatRupiahLocale,
  localizeCategory,
  localizeComplaint,
  localizeSymptom,
} from "@/lib/demoLocalization";
import {
  isTriageHighRisk,
  type OnlineConsultRecord,
} from "@/lib/consultDefaults";
import type { HandyTriageResult, PaymentVaBank } from "@/types/database";

const TRADE_LABELS: Record<string, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
  appliance: "Appliance",
  general: "General Repair",
};

export default function DiagnosisPage() {
  const router = useRouter();
  const { locale, t, tr } = useLanguage();
  const {
    authUser,
    triageInput,
    triageResult,
    setTriageResult,
    invalidateTriage,
    hasActiveScan,
    hydrated,
    serviceRequestId,
    setServiceRequestId,
    preferredTechId,
    homeownerProfile,
    paymentMethod,
    selectedVaBank,
    setSelectedVaBank,
    qrisSeconds,
    resetQrisTimer,
    authFetch,
  } = useDemoApp();

  const isDemoSession = isDemoAccountSession(authUser);
  const chargingRef = useRef(false);
  const [consultOpen, setConsultOpen] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityNotice, setAvailabilityNotice] = useState<string | null>(
    null
  );
  const [diySolvedRating, setDiySolvedRating] = useState<number | null>(null);
  const [activeConsult, setActiveConsult] =
    useState<OnlineConsultRecord | null>(null);

  // Midtrans Online Consult Payment Sheet state
  const [paySheetOpen, setPaySheetOpen] = useState(false);
  const [payCharge, setPayCharge] = useState<MidtransChargeBundle | null>(null);
  const [payCharging, setPayCharging] = useState(false);
  const [payChargeError, setPayChargeError] = useState<string | null>(null);
  const [payChecking, setPayChecking] = useState(false);
  const [payStatusMsg, setPayStatusMsg] = useState<string | null>(null);
  const [payBackupSubmitting, setPayBackupSubmitting] = useState(false);
  const [payConfirmed, setPayConfirmed] = useState(false);

  // Homeowner Missed Safety Hazard override form (Low Risk only)
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideSubmitting, setOverrideSubmitting] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const isHazard = isTriageHighRisk(triageResult);
  const resolvedScore =
    typeof triageResult.hazard_score === "number"
      ? Math.max(0, Math.min(100, Math.round(triageResult.hazard_score)))
      : isHazard
        ? 75
        : 12;
  const hazardReasons = Array.isArray(triageResult.hazard_reasons)
    ? triageResult.hazard_reasons
        .filter(
          (reason) =>
            typeof reason === "string" &&
            reason.trim().length > 0 &&
            !reason.includes("chip:") &&
            !reason.includes("keyword:")
        )
        .slice(0, 3)
    : [];
  const thumbUrl = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const userNote = triageInput.description.trim();

  const startConsultCharge = useCallback(
    async (
      reqId: string,
      method: "QRIS" | "VA",
      bank?: PaymentVaBank
    ) => {
      setPayCharging(true);
      setPayChargeError(null);
      setPayStatusMsg(null);
      try {
        const res = await authFetch("/api/payments/midtrans/charge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestId: reqId,
            stage: "ONLINE_CONSULT",
            method,
            ...(method === "VA" ? { bank: bank ?? selectedVaBank } : {}),
          }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          mode?: "midtrans_sandbox" | "local_fallback";
          reason?: string;
          payment?: MidtransChargeBundle["payment"];
          error?: string;
          code?: string;
        } | null;

        if (json?.code === "CONSULT_ALREADY_PAID") {
          setPaySheetOpen(false);
          setConsultOpen(true);
          return;
        }
        if (!res.ok || !json?.ok || !json.payment) {
          setPayChargeError(
            json?.error || "Unable to prepare payment right now."
          );
          return;
        }
        setPayCharge({
          mode: json.mode ?? "local_fallback",
          ...(json.reason ? { reason: json.reason } : {}),
          payment: json.payment,
        });
        resetQrisTimer();
      } catch {
        setPayChargeError("Connection issue while preparing payment.");
      } finally {
        setPayCharging(false);
      }
    },
    [authFetch, resetQrisTimer, selectedVaBank]
  );

  async function handleStartOnlineConsult() {
    if (isHazard || checkingAvailability) return;
    setAvailabilityNotice(null);
    setCheckingAvailability(true);
    try {
      const availParams = new URLSearchParams({
        mode: "availability",
        category: triageResult.trade_category,
      });
      if (serviceRequestId) {
        availParams.set("requestId", serviceRequestId);
      }
      const availRes = await authFetch(
        `/api/online-consult?${availParams.toString()}`,
        { cache: "no-store" }
      );
      const availJson = (await availRes.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { available?: boolean };
      } | null;

      if (!availRes.ok || !availJson?.ok) {
        setAvailabilityNotice(
          availJson?.error ||
            "Online Tech Consultant is unavailable right now. Please book an On-Site Verified Pro (Rp 35,000)."
        );
        return;
      }

      if (!availJson.data?.available) {
        setAvailabilityNotice(
          "All specialists in this category are currently on-site. Book an On-Site Verified Pro (Rp 35,000) instead."
        );
        return;
      }

      // Initialize or fetch consult record on server
      const initRes = await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "init",
          request_id: serviceRequestId,
          trade_category: triageResult.trade_category,
          triage_result: triageResult,
          description: userNote || triageResult.issue_summary,
          photo_url: thumbUrl,
        }),
      });
      const initJson = (await initRes.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: {
          request_id?: string;
          online_consult?: OnlineConsultRecord | null;
        };
      } | null;

      if (!initRes.ok || !initJson?.ok || !initJson.data?.request_id) {
        setAvailabilityNotice(
          initJson?.error ||
            "Unable to start an online consultation right now. Please book an On-Site Verified Pro (Rp 35,000)."
        );
        return;
      }

      const resolvedReqId = initJson.data.request_id;
      setServiceRequestId(resolvedReqId);
      const existingConsult = initJson.data.online_consult ?? null;
      setActiveConsult(existingConsult);

      if (existingConsult?.payment_status === "PAID") {
        setConsultOpen(true);
        return;
      }

      setPayConfirmed(false);
      setPayChargeError(null);
      setPayStatusMsg(null);
      const gwMethod = paymentMethod === "qris" ? "QRIS" : "VA";
      if (isDemoSession) {
        setPayCharge(
          buildInstantDemoCharge({
            stage: "ONLINE_CONSULT",
            method: gwMethod,
            bank: selectedVaBank,
            amount: 15000,
            referenceId: resolvedReqId,
          })
        );
        resetQrisTimer();
        setPaySheetOpen(true);
        return;
      }
      setPayCharge(null);
      setPaySheetOpen(true);
      await startConsultCharge(resolvedReqId, gwMethod, selectedVaBank);
    } finally {
      setCheckingAvailability(false);
    }
  }

  async function handleCheckConsultPayStatus() {
    if (!payCharge?.payment.orderId || payChecking || payConfirmed) return;
    setPayChecking(true);
    setPayStatusMsg(null);
    try {
      const params = new URLSearchParams({
        orderId: payCharge.payment.orderId,
        stage: "ONLINE_CONSULT",
      });
      if (serviceRequestId) params.set("requestId", serviceRequestId);
      const res = await authFetch(
        `/api/payments/midtrans/status?${params.toString()}`,
        { cache: "no-store" }
      );
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        settled?: boolean;
        transactionStatus?: string;
        online_consult?: OnlineConsultRecord | null;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok) {
        setPayStatusMsg(json?.error || "Unable to check payment status yet.");
        return;
      }
      if (json.online_consult) {
        setActiveConsult(json.online_consult);
      }
      if (json.settled) {
        setPayConfirmed(true);
      } else {
        setPayStatusMsg(
          "Payment is not confirmed yet. Complete payment in the simulator, then check again."
        );
      }
    } finally {
      setPayChecking(false);
    }
  }

  const handleConsultDemoInstantPay = useCallback(async () => {
    if (
      !serviceRequestId ||
      chargingRef.current ||
      payBackupSubmitting ||
      payConfirmed
    ) {
      return;
    }
    chargingRef.current = true;
    setPayBackupSubmitting(true);
    setPayStatusMsg(null);
    try {
      const res = await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_demo_payment",
          request_id: serviceRequestId,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { online_consult?: OnlineConsultRecord | null };
      } | null;
      if (!res.ok || !json?.ok) {
        setPayStatusMsg(json?.error || "Unable to confirm payment.");
        return;
      }
      if (json.data?.online_consult) {
        setActiveConsult(json.data.online_consult);
      }
      setPayConfirmed(true);
    } finally {
      chargingRef.current = false;
      setPayBackupSubmitting(false);
    }
  }, [authFetch, payBackupSubmitting, payConfirmed, serviceRequestId]);

  // No fresh /api/triage result (e.g. after "Re-upload Photo / Edit Issue"):
  // send the homeowner back to the scan so risk is always re-scored.
  useEffect(() => {
    if (hydrated && !hasActiveScan) {
      router.replace("/scan");
    }
  }, [hydrated, hasActiveScan, router]);

  const demoInstantPayRef = useRef(handleConsultDemoInstantPay);
  useEffect(() => {
    demoInstantPayRef.current = handleConsultDemoInstantPay;
  });

  useEffect(() => {
    if (!paySheetOpen) return;
    function onDemoInstantPay() {
      void demoInstantPayRef.current();
    }
    window.addEventListener("toolmate:demo-instant-pay", onDemoInstantPay);
    return () => {
      window.removeEventListener("toolmate:demo-instant-pay", onDemoInstantPay);
    };
  }, [paySheetOpen]);

  async function handleHomeownerHazardOverride(e: React.FormEvent) {
    e.preventDefault();
    if (overrideSubmitting) return;
    setOverrideSubmitting(true);
    setOverrideError(null);
    try {
      const res = await authFetch("/api/hazard-flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "homeowner_override",
          request_id: serviceRequestId,
          reason: overrideReason.trim() || undefined,
          flagged_by_name: homeownerProfile.fullName || "Homeowner",
          triage_snapshot: triageResult,
          description: userNote || triageResult.issue_summary,
          photo_url: thumbUrl,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: {
          request_id?: string;
          ai_triage_json?: HandyTriageResult;
        };
      } | null;
      if (!res.ok || !json?.ok) {
        setOverrideError(
          json?.error || "Unable to update safety status right now."
        );
        return;
      }
      if (json.data?.request_id) {
        setServiceRequestId(json.data.request_id);
      }
      if (json.data?.ai_triage_json) {
        setTriageResult(json.data.ai_triage_json);
      }
      setOverrideOpen(false);
      setOverrideReason("");
      setAvailabilityNotice(null);
    } finally {
      setOverrideSubmitting(false);
    }
  }

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28"
    >
      {/* Top Row */}
      <div className={`flex items-center gap-3 ${!authUser ? "pr-[84px]" : ""}`}>
        <Link
          href="/scan"
          aria-label={tr("Back to issue scan", "Kembali ke foto masalah")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[20px] font-extrabold text-[var(--text-primary)]">
          {t("diagnosis.title")}
        </h1>
      </div>

      <HomeownerStepIndicator currentStep={2} className="mt-3" />

      <div className="mt-4 grid grid-cols-1 gap-3.5">
        {/* Safety Banner & Issue Summary */}
        <div className="space-y-3.5">
          {isHazard ? (
            <section
              data-testid="diagnosis-hazard-banner"
              className="rounded-2xl border border-[var(--accent-primary)] bg-[var(--accent-tint)] p-4 text-left"
            >
              <div className="flex items-center gap-3">
                <HandyMascot
                  pose="panic"
                  size={64}
                  className="tm-handy-startle self-center shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-nowrap items-center gap-1.5">
                    <div className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10.5px] font-extrabold text-white">
                      <AlertTriangle size={11} strokeWidth={2.2} className="shrink-0" />
                      <span>{t("diagnosis.safetyAlert")}</span>
                    </div>
                    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-[#E63E32]/30 bg-[var(--bg-card)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--danger-fg)]">
                      <span>{t("diagnosis.riskScore", { score: resolvedScore })}</span>
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13.5px] font-extrabold leading-[1.35] text-[var(--text-primary)]">
                    {tr(
                      "High Safety Risk — Do Not Touch or Fix Yourself",
                      "Bahaya Tinggi — Jangan Sentuh atau Perbaiki Sendiri"
                    )}
                  </p>
                </div>
              </div>
              <ul className="mt-2.5 space-y-1.5 border-t border-[#E63E32]/15 pt-2.5 text-[12px] leading-[1.45] text-[var(--text-primary)]">
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                  <span>
                    {tr(
                      "Turn off the room MCB or gas valve only if dry and safe to reach.",
                      "Matikan MCB ruangan atau katup gas hanya jika kering dan bisa dijangkau dengan aman."
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                  <span>
                    {tr(
                      "Stay clear of wet walls, outlets, sparks, or burning smells.",
                      "Jauhi dinding basah, stopkontak, percikan api, atau bau gosong."
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                  <span>
                    {tr(
                      "Wait for an On-Site Verified Pro to inspect safely.",
                      "Tunggu Teknisi Kunjungan Terverifikasi untuk pengecekan langsung."
                    )}
                  </span>
                </li>
                {hazardReasons.slice(0, 2).map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-[var(--text-secondary)]">
                    <span
                      aria-hidden="true"
                      className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
                    />
                    <span>{localizeComplaint(locale, reason)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 border-t border-[#E63E32]/20 pt-3">
                <div className="text-[11px] font-bold text-[var(--danger-title)]">
                  {t("diagnosis.emergencyHotlines")}
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  <a
                    href="tel:112"
                    className="tm-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#E63E32]/35 bg-[var(--bg-card)] px-2 py-1.5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                  >
                    <span className="inline-flex items-center gap-1 font-display text-[12.5px] font-extrabold text-[var(--accent-primary)]">
                      <Phone size={12} strokeWidth={2.2} className="shrink-0" />
                      <span>112</span>
                    </span>
                    <span className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      {tr("Emergency", "Darurat")}
                    </span>
                  </a>
                  <a
                    href="tel:113"
                    className="tm-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#E63E32]/35 bg-[var(--bg-card)] px-2 py-1.5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                  >
                    <span className="inline-flex items-center gap-1 font-display text-[12.5px] font-extrabold text-[var(--accent-primary)]">
                      <Phone size={12} strokeWidth={2.2} className="shrink-0" />
                      <span>113</span>
                    </span>
                    <span className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      {tr("Fire Dept", "Damkar")}
                    </span>
                  </a>
                  <a
                    href="tel:123"
                    className="tm-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#E63E32]/35 bg-[var(--bg-card)] px-2 py-1.5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                  >
                    <span className="inline-flex items-center gap-1 font-display text-[12.5px] font-extrabold text-[var(--accent-primary)]">
                      <Phone size={12} strokeWidth={2.2} className="shrink-0" />
                      <span>PLN 123</span>
                    </span>
                    <span className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      {tr("Electricity", "Listrik")}
                    </span>
                  </a>
                </div>
              </div>
            </section>
          ) : (
            <section className="space-y-2.5 rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-3.5">
                <HandyMascot
                  pose="happy"
                  size={76}
                  className="self-center shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center gap-1 rounded-md bg-[#15803D] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      <CheckCircle2 size={12} strokeWidth={2} />
                      <span>{t("diagnosis.lowRisk")}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D]/30 bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success-fg)]">
                      <span>{t("diagnosis.riskScore", { score: resolvedScore })}</span>
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium leading-[1.45] text-[var(--text-primary)]">
                    {t("diagnosis.lowRiskBody")}
                  </p>
                </div>
              </div>

              {/* Subtle Homeowner Missed Safety Hazard Flag */}
              {!overrideOpen ? (
                <button
                  type="button"
                  data-testid="homeowner-hazard-override-btn"
                  onClick={() => setOverrideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--danger-fg)] underline underline-offset-2 hover:opacity-80"
                >
                  <ShieldAlert size={13} strokeWidth={2} />
                  <span>{tr("See sparks, smell gas, or feels unsafe?", "Lihat percikan api, bau gas, atau terasa berbahaya?")}</span>
                </button>
              ) : (
                <form
                  onSubmit={handleHomeownerHazardOverride}
                  className="space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] p-3"
                >
                  <div className="text-[12px] font-bold text-[var(--danger-title)]">
                    {tr("Flag a missed safety hazard", "Laporkan bahaya yang terlewat")}
                  </div>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    maxLength={200}
                    placeholder={tr(
                      "Optional: e.g., burning smell or sparks near outlet",
                      "Opsional: mis. bau gosong atau percikan dekat stopkontak"
                    )}
                    className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  {overrideError && (
                    <p className="text-[11.5px] font-semibold text-[var(--danger-fg)]">
                      {overrideError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOverrideOpen(false)}
                      className="flex h-8 flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11.5px] font-bold text-[var(--text-secondary)]"
                    >
                      {t("common.cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={overrideSubmitting}
                      className="flex h-8 flex-[1.5] items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[11.5px] font-bold text-white disabled:opacity-60"
                    >
                      {overrideSubmitting
                        ? tr("Updating...", "Memperbarui...")
                        : tr("Flag Hazard & Lock Online DIY", "Tandai Bahaya & Kunci Konsultasi")}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Attached Job Brief */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
              {t("diagnosis.jobBriefHeader")}
            </div>

            <div className="mt-2.5 flex items-start gap-3.5">
              <div className="h-24 w-24 aspect-square shrink-0 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                <img
                  src={thumbUrl}
                  alt={tr("Submitted issue photo", "Foto masalah yang dikirim")}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
                  {localizeCategory(locale, TRADE_LABELS[triageResult.trade_category] || "General Repair")}
                </span>
                <h2 className="mt-1 font-display text-[15.5px] font-extrabold text-[var(--text-primary)]">
                  {localizeComplaint(locale, triageResult.issue_summary)}
                </h2>
                <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                  {localizeComplaint(locale, triageResult.job_brief)}
                </p>
              </div>
            </div>

            {userNote && (
              <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[12px] leading-[1.4] text-[var(--text-primary)]">
                <span className="font-bold text-[var(--text-secondary)]">
                  {tr("Your note: ", "Catatan Anda: ")}
                </span>
                <span>{userNote}</span>
              </div>
            )}

            {triageResult.symptom_checklist.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-divider)] pt-3">
                {triageResult.symptom_checklist.map((sym) => (
                  <span
                    key={sym}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--text-primary)]"
                  >
                    <Check
                      size={12}
                      strokeWidth={2.2}
                      className="shrink-0 text-[var(--accent-primary)]"
                    />
                    <span>{localizeSymptom(locale, sym)}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--success-fg)]">
              <CheckCircle2 size={13} strokeWidth={1.85} className="shrink-0" />
              <span>{t("diagnosis.autoAttached")}</span>
            </div>
          </section>
        </div>

        {/* Reference Price */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--text-secondary)]">
            <Wallet
              size={15}
              strokeWidth={1.65}
              className="text-[var(--accent-primary)]"
            />
            <span>{t("diagnosis.marketPrice")}</span>
          </div>
          <div className="mt-1.5 font-display text-[20px] font-extrabold text-[var(--text-primary)]">
            {formatRupiahLocale(locale, triageResult.estimated_price_min)} –{" "}
            {formatRupiahLocale(locale, triageResult.estimated_price_max)}
          </div>
          <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
            {tr(
              "Based on nearby pros. Final price is locked in the technician's quote before repair begins.",
              "Referensi dari teknisi terdekat. Harga pasti dikunci lewat penawaran teknisi sebelum perbaikan dimulai."
            )}
          </p>
        </section>

        {/* 2-Branch Comparison Cards */}
        <section className="space-y-2.5 text-left">
          <div className="text-[11px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
            {t("diagnosis.chooseHow")}
          </div>

          {/* Branch 1: On-Site Verified Pro (Rp 35,000) */}
          <div className="rounded-2xl border-[1.5px] border-[var(--accent-primary)] bg-[var(--bg-card)] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                    {t("service.onSiteProName")}
                  </span>
                  {isHazard && (
                    <span className="rounded-md bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {t("diagnosis.recommended")}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                  {tr(
                    "3-Tier Verified specialist visits your home and sends an itemized quote before repair.",
                    "Teknisi terverifikasi datang ke rumah dan mengirim rincian biaya sebelum perbaikan dimulai."
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {formatRupiahLocale(locale, 35000)}
                </div>
                <div className="text-[10.5px] font-semibold text-[var(--success-fg)]">
                  {t("diagnosis.creditedToRepair")}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[11.5px] text-[var(--text-secondary)]">
              <EscrowLockBadge size="sm" />
              <span>
                {tr(
                  "Held with Payment Protection until inspection or repair is confirmed.",
                  "Ditahan lewat Perlindungan Pembayaran sampai pengecekan atau perbaikan Anda setujui."
                )}
              </span>
            </div>

            <Link
              href={
                preferredTechId
                  ? `/technicians?category=${triageResult.trade_category}&preferredTech=${encodeURIComponent(preferredTechId)}`
                  : `/technicians?category=${triageResult.trade_category}`
              }
              className="tm-tactile mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span>{t("diagnosis.bookOnSite")}</span>
              <ArrowRight size={16} strokeWidth={2} />
            </Link>
          </div>

          {/* Branch 2: Online Tech Consultant (Rp 15,000) */}
          {isHazard ? (
            <div
              data-testid="online-consult-locked"
              aria-disabled="true"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 opacity-80"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-display text-[14.5px] font-extrabold text-[var(--text-secondary)]">
                  <Lock size={14} strokeWidth={2} className="shrink-0" />
                  <span>
                    {t("service.onlineConsultName")} ({t("service.onlineConsultPrice")})
                  </span>
                </div>
                <span className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                  {t("diagnosis.locked")}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-[var(--text-secondary)]">
                {t("diagnosis.lockedForSafety")}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <MessageSquare
                      size={14}
                      strokeWidth={2}
                      className="shrink-0 text-[var(--accent-primary)]"
                    />
                    <span className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      {t("service.onlineConsultName")}
                    </span>
                    <span className="rounded-md bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
                      {tr("Low Risk", "Risiko Rendah")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    {tr(
                      "Live chat with a verified specialist. If you book an On-Site Pro later, Rp 15,000 deducts from the Rp 35,000 fee—just pay the remaining Rp 20,000.",
                      "Chat langsung dengan teknisi terverifikasi. Jika lanjut panggil teknisi, Rp 15.000 langsung memotong biaya pengecekan—cukup bayar sisa Rp 20.000."
                    )}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                    {formatRupiahLocale(locale, 15000)}
                  </div>
                  <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                    {t("diagnosis.liveHumanPro")}
                  </div>
                </div>
              </div>

              {availabilityNotice && (
                <div className="mt-2.5 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--warning-title)]">
                  {availabilityNotice}
                </div>
              )}

              {diySolvedRating !== null && (
                <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                  <CheckCircle2 size={12} strokeWidth={2} />
                  <span>{tr(`DIY Complete · Rated ${diySolvedRating}/5`, `Selesai Sendiri · Nilai ${diySolvedRating}/5`)}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="online-consult-open"
                disabled={checkingAvailability}
                onClick={() => void handleStartOnlineConsult()}
                className="tm-tactile mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-display text-[13.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                <span>
                  {checkingAvailability
                    ? tr("Checking available specialists...", "Mengecek teknisi yang tersedia...")
                    : activeConsult?.payment_status === "PAID"
                      ? t("diagnosis.resumeOnlineConsult")
                      : t("diagnosis.startOnlineConsult")}
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="diagnosis-rescan"
            onClick={() => {
              // Any edit to photo or details must be re-scored by /api/triage.
              invalidateTriage();
              router.push("/scan");
            }}
            className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            {tr("Re-upload Photo / Edit Issue", "Unggah Ulang Foto / Koreksi Masalah")}
          </button>
        </section>
      </div>

      {/* Midtrans Payment Sheet for Online Tech Consultant (Rp 15,000) */}
      <MidtransPaymentSheet
        open={paySheetOpen}
        onClose={() => setPaySheetOpen(false)}
        stage="ONLINE_CONSULT"
        amount={15000}
        technicianName={tr("Verified Specialist", "Teknisi Terverifikasi")}
        qrisSeconds={qrisSeconds}
        charge={payCharge}
        charging={payCharging}
        chargeError={payChargeError}
        selectedBank={selectedVaBank}
        onChangeBank={(bank) => {
          setSelectedVaBank(bank);
          if (isDemoSession && serviceRequestId) {
            setPayCharge(
              buildInstantDemoCharge({
                stage: "ONLINE_CONSULT",
                method: "VA",
                bank,
                amount: 15000,
                referenceId: serviceRequestId,
              })
            );
            return;
          }
          if (serviceRequestId) {
            void startConsultCharge(serviceRequestId, "VA", bank);
          }
        }}
        onRetryCharge={() => {
          if (!serviceRequestId) return;
          if (isDemoSession) {
            setPayCharge(
              buildInstantDemoCharge({
                stage: "ONLINE_CONSULT",
                method: payCharge?.payment.method ?? (paymentMethod === "qris" ? "QRIS" : "VA"),
                bank: selectedVaBank,
                amount: 15000,
                referenceId: serviceRequestId,
              })
            );
            resetQrisTimer();
            setPayStatusMsg(null);
            return;
          }
          void startConsultCharge(
            serviceRequestId,
            paymentMethod === "qris" ? "QRIS" : "VA",
            selectedVaBank
          );
        }}
        onCheckStatus={handleCheckConsultPayStatus}
        checkingStatus={payChecking}
        statusMessage={payStatusMsg}
        onInstantBackupPay={handleConsultDemoInstantPay}
        backupSubmitting={payBackupSubmitting}
        confirmed={payConfirmed}
        confirmedCtaLabel={tr("Open Consultation Chat", "Buka Chat Konsultasi")}
        onConfirmedNavigate={() => {
          setPaySheetOpen(false);
          setConsultOpen(true);
        }}
        onSwitchPaymentMethod={() => {
          if (!serviceRequestId) return;
          const nextMethod =
            payCharge?.payment.method === "QRIS" ? "VA" : "QRIS";
          if (isDemoSession) {
            setPayCharge(
              buildInstantDemoCharge({
                stage: "ONLINE_CONSULT",
                method: nextMethod,
                bank: selectedVaBank,
                amount: 15000,
                referenceId: serviceRequestId,
              })
            );
            resetQrisTimer();
            return;
          }
          setPayCharge(null);
          void startConsultCharge(serviceRequestId, nextMethod, selectedVaBank);
        }}
        onCancelToBookings={() => setPaySheetOpen(false)}
        allowChangeTech={false}
        isDemoMode={isDemoSession}
      />

      {/* 100% Human <-> Human Online Tech Consultant Sheet */}
      <OnlineConsultSheet
        open={consultOpen}
        onClose={() => setConsultOpen(false)}
        role="homeowner"
        requestId={serviceRequestId}
        tradeCategory={triageResult.trade_category}
        issueSummary={triageResult.issue_summary}
        onDiyCompleted={(r) => setDiySolvedRating(r)}
        onConsultUpdated={(c) => setActiveConsult(c)}
        onEscalateToOnSite={({ requestId: reqId, preferredTechId: techId }) => {
          const params = new URLSearchParams({
            category: triageResult.trade_category,
            consultCredit: "15000",
            requestId: reqId,
          });
          if (techId) {
            params.set("preferredTech", techId);
          } else if (preferredTechId) {
            params.set("preferredTech", preferredTechId);
          }
          router.push(`/technicians?${params.toString()}`);
        }}
      />
    </div>
  );
}
