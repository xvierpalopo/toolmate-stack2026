"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Camera, Phone, Send, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { WaitingDots } from "@/components/HandyMascot";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { getFallbackChatReply } from "@/lib/demoFallback";
import {
  DESCRIPTION_HAZARD_RULES,
  evaluateDeterministicSafety,
} from "@/lib/safetyRules";
import {
  getHandyPageConfig,
  type HandyAppSnapshot,
  type HandyPageContextPayload,
  type HandySuggestedAction,
} from "@/lib/handyContext";

type HandyIntentType = "faq" | "issue" | "hazard";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestScan?: boolean;
  suggestedAction?: HandySuggestedAction | null;
  hazardDetected?: boolean;
  hazardKind?: "gas" | "electrical_or_fire";
  intentType?: HandyIntentType;
  issueTurnCount?: number;
}

function sanitizeClientText(text: string): string {
  return text
    .replace(/✦/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(
      /\b(WAITING_TECH|HELD_IN_ESCROW|REBOOK_REQUIRED|DECLINED_REPORT_REQUIRED|PENDING_PAYMENT|COMPLETED_DIY|HAZARD_FLAGGED)\b/g,
      "in progress"
    )
    .replace(/\bPak Budi\b/g, "your technician")
    .replace(/\bMas Andi\b/g, "the next available technician")
    .replace(/\bHomeowner Rani\b/g, "Homeowner")
    .replace(/\bTechnician Pak Budi\b/g, "Technician")
    .replace(/\bRani\b/g, "Homeowner")
    .replace(/\bDepok\b/g, "your area")
    .trim();
}

function sanitizeClientAction(
  action: HandySuggestedAction | null | undefined,
  pathname: string,
  intentType: HandyIntentType
): HandySuggestedAction | null {
  if (!action) return null;
  if (action.href === pathname) return null;
  if (
    action.href.startsWith("/technicians") ||
    action.href.includes("online_consult") ||
    action.href.includes("online-consult")
  ) {
    return null;
  }
  if (intentType === "faq" && action.href === "/scan") {
    return null;
  }
  return action;
}

function inferOfflineIntent(
  message: string,
  activeRole: string
): "faq" | "issue" {
  if (activeRole === "technician") return "faq";
  const q = message.toLowerCase();
  const hasIssueCue =
    /\b(leak|leaking|drip|dripping|bocor|menetes|netes|rembes|warm air|warm|hangat|not cooling|kurang dingin|tidak dingin|panas|filter|noisy|berisik|bunyi|berbunyi|clog|clogged|mampet|broken|rusak|mati|not working|won't turn on|tidak menyala|faucet|keran|kran|pipe|pipa|sink|wastafel|pump|pompa|drain|saluran|smell|bau|outlet|socket|colokan|stop kontak|switch|saklar|lamp|lampu|breaker|mcb|trip|tripping|jeglek|korslet|konslet|nyetrum|fix|repair|perbaiki|bongkar|troubleshoot|consult|technician|teknisi|ac unit|my ac|ac saya|ac kamar|ac ruang|ac rumah|ac tidak|ac nya|ac-nya)\b/.test(
      q
    );
  return hasIssueCue ? "issue" : "faq";
}

export function HandyQuickChatSheet() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, t, tr } = useLanguage();
  const {
    quickChatOpen,
    setQuickChatOpen,
    onlineConsultOpen,
    activeRole,
    userLocation,
    triageResult,
    selectedTechName,
    selectedSlotLabel,
    bookingStage,
    completionStatus,
    quoteItems,
    isOnline,
    privacyHideAddress,
  } = useDemoApp();

  const pageConfig = useMemo(
    () =>
      getHandyPageConfig({
        pathname,
        activeRole,
        technicianName: selectedTechName,
        estimatedMin: triageResult.estimated_price_min,
        estimatedMax: triageResult.estimated_price_max,
        completionStatus,
        locale,
      }),
    [
      pathname,
      activeRole,
      selectedTechName,
      triageResult.estimated_price_min,
      triageResult.estimated_price_max,
      completionStatus,
      locale,
    ]
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "m-welcome",
      role: "assistant",
      text: pageConfig.defaultWelcome,
      intentType: "faq",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(1);

  useBodyScrollLock(quickChatOpen);

  useEffect(() => {
    function handleOpenHandy() {
      if (onlineConsultOpen || pathname === "/checkout") return;
      if (!quickChatOpen) {
        setQuickChatOpen(true);
      }
    }
    window.addEventListener("toolmate:open-handy-ai", handleOpenHandy);
    return () => {
      window.removeEventListener("toolmate:open-handy-ai", handleOpenHandy);
    };
  }, [onlineConsultOpen, pathname, quickChatOpen, setQuickChatOpen]);

  useEffect(() => {
    if (quickChatOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [quickChatOpen, messages, loading]);

  useEffect(() => {
    if (!quickChatOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setQuickChatOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [quickChatOpen, setQuickChatOpen]);

  if (!quickChatOpen) return null;

  const quoteTotal = quoteItems.reduce((sum, i) => sum + i.amount, 0);
  const quoteRemaining = Math.max(0, quoteTotal - 35000);

  const pageContext: HandyPageContextPayload = {
    pathname,
    screenName: pageConfig.screenName,
    activeRole,
  };

  const appSnapshot: HandyAppSnapshot = {
    locationArea: userLocation.area,
    tradeCategory: triageResult.trade_category,
    issueSummary: triageResult.issue_summary,
    safetyAlert: triageResult.safety_alert,
    estimatedMin: triageResult.estimated_price_min,
    estimatedMax: triageResult.estimated_price_max,
    technicianName: selectedTechName,
    selectedSlot: selectedSlotLabel,
    bookingStage,
    completionStatus,
    quoteTotal,
    quoteRemaining,
    isOnline,
    privacyHideAddress,
  };

  const currentIssueTurns = messages.filter(
    (m) => m.role === "assistant" && m.intentType === "issue"
  ).length;

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    nextIdRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${nextIdRef.current}`,
      role: "user",
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 9000);
      const res = await fetch("/api/handy-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          messages: nextHistory.slice(-8).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          pageContext,
          appSnapshot,
          locale,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      if (!res.ok) throw new Error("Chat request failed");

      const data = (await res.json()) as {
        reply?: string;
        suggestScan?: boolean;
        suggestedAction?: HandySuggestedAction | null;
        hazardDetected?: boolean;
        hazardKind?: "gas" | "electrical_or_fire";
        intentType?: HandyIntentType;
      };
      const fallback = getFallbackChatReply(
        trimmed,
        pageContext,
        appSnapshot,
        locale
      );
      const resolvedHazard = Boolean(data.hazardDetected);
      const resolvedIntent: HandyIntentType = resolvedHazard
        ? "hazard"
        : data.intentType === "issue" || data.intentType === "faq"
          ? data.intentType
          : inferOfflineIntent(trimmed, activeRole);
      const nextIssueTurnCount =
        resolvedIntent === "issue" ? currentIssueTurns + 1 : currentIssueTurns;

      nextIdRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${nextIdRef.current}`,
          role: "assistant",
          text: sanitizeClientText(data.reply || fallback.reply),
          hazardDetected: resolvedHazard,
          hazardKind: data.hazardKind,
          intentType: resolvedIntent,
          issueTurnCount: nextIssueTurnCount,
          suggestScan:
            resolvedHazard ||
            (resolvedIntent === "issue" &&
              (typeof data.suggestScan === "boolean"
                ? data.suggestScan
                : pathname !== "/scan")),
          suggestedAction: sanitizeClientAction(
            data.suggestedAction !== undefined
              ? data.suggestedAction
              : fallback.suggestedAction,
            pathname,
            resolvedIntent
          ),
        },
      ]);
    } catch {
      const offlineSafety = evaluateDeterministicSafety([], trimmed);
      if (offlineSafety.triggered) {
        const isGas = DESCRIPTION_HAZARD_RULES.some(
          (rule) => rule.isGas && rule.pattern.test(trimmed)
        );
        nextIdRef.current += 1;
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${nextIdRef.current}`,
            role: "assistant",
            text: isGas
              ? "Potential gas hazard detected. Shut off the gas valve only if safely reachable, open doors and windows, and do not flip switches or create sparks. Step outside right away, call emergency services if needed, and use Scan to request an On-Site Verified Pro."
              : "Potential electrical or fire hazard detected. Switch off the room or main MCB breaker only if it is dry and safely reachable, and stay clear of wet walls, outlets, sparks, or exposed wires. Do not attempt any DIY fix—call emergency services if needed and use Scan to request an On-Site Verified Pro.",
            hazardDetected: true,
            hazardKind: isGas ? "gas" : "electrical_or_fire",
            intentType: "hazard",
            issueTurnCount: currentIssueTurns,
            suggestScan: true,
            suggestedAction: { label: "Scan Issue Photo", href: "/scan" },
          },
        ]);
      } else {
        const fallback = getFallbackChatReply(
        trimmed,
        pageContext,
        appSnapshot,
        locale
      );
        const offlineIntent = inferOfflineIntent(trimmed, activeRole);
        const nextIssueTurnCount =
          offlineIntent === "issue" ? currentIssueTurns + 1 : currentIssueTurns;
        nextIdRef.current += 1;
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${nextIdRef.current}`,
            role: "assistant",
            text: sanitizeClientText(fallback.reply),
            hazardDetected: false,
            intentType: offlineIntent,
            issueTurnCount: nextIssueTurnCount,
            suggestScan: offlineIntent === "issue" && pathname !== "/scan",
            suggestedAction: sanitizeClientAction(
              fallback.suggestedAction,
              pathname,
              offlineIntent
            ),
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      data-i18n-native="true"
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[var(--tm-shell-w)] flex-col justify-end px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label={tr("Ask Handy Quick Chat", "Chat Cepat Tanya Handy")}
    >
      {/* Backdrop covers BottomNav (z-30) and FloatingHandyFAB (z-40) */}
      <button
        type="button"
        aria-label={tr("Close chat", "Tutup chat")}
        onClick={() => setQuickChatOpen(false)}
        className="tm-plasma-scrim-in absolute inset-0 z-[65] touch-none overscroll-contain bg-[#302421]/45"
      />

      {/* Sheet container z-[70] */}
      <div className="tm-plasma-sheet-in relative z-[70] flex h-[560px] max-h-[85dvh] w-full flex-col overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-card)]">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-divider)] px-4 pt-3 pb-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--bg-canvas)] p-1">
            <Image
              src={loading ? "/mascot/handy-waiting.png" : "/mascot/handy-talking.png"}
              alt="Handy"
              width={40}
              height={40}
              unoptimized
              className="h-full w-full object-contain pointer-events-none"
            />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[16px] font-bold leading-tight text-[var(--text-primary)]">
                {t("handy.title")}
              </h2>
              {loading && <WaitingDots />}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQuickChatOpen(false)}
            aria-label={tr("Close Ask Handy", "Tutup Tanya Handy")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Layer 2: Always-visible micro-disclaimer */}
        <div className="shrink-0 border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] px-4 py-1.5 text-center text-[11px] font-medium text-[var(--text-secondary)]">
          {t("handy.disclaimer")}
        </div>

        {/* Dynamic Context Quick Chips */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-[var(--border-divider)] px-4 py-2.5 no-scrollbar">
          {pageConfig.quickQuestions.map((chip) => {
            const cleanChip = sanitizeClientText(chip);
            return (
              <button
                key={`${pathname}-${chip}`}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(cleanChip)}
                className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-center text-[11.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
              >
                {cleanChip}
              </button>
            );
          })}
        </div>

        {/* Conversation */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-3"
        >
          {messages.map((msg, idx) => {
            const displayText =
              idx === 0 && msg.id === "m-welcome"
                ? sanitizeClientText(pageConfig.defaultWelcome)
                : msg.text;
            const intent: HandyIntentType = msg.hazardDetected
              ? "hazard"
              : msg.intentType || "faq";
            const issueTurn = msg.issueTurnCount ?? 0;

            if (msg.role === "user") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[80%] rounded-xl bg-[var(--accent-primary)] px-3.5 py-2.5 text-left text-[13px] leading-relaxed text-white">
                    {displayText}
                  </div>
                </div>
              );
            }

            // Layer 1: Deterministic Hazard Banner + Active Emergency Call CTAs + /scan CTA
            if (msg.hazardDetected) {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div
                    data-testid="handy-chat-hazard-banner"
                    className="w-full max-w-[94%] rounded-2xl border-[1.5px] border-[#E63E32] bg-[var(--accent-tint)] p-3.5 text-left"
                  >
                    <div className="inline-flex items-center gap-1.5 rounded-md bg-[#E63E32] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      <AlertTriangle size={12} strokeWidth={2.2} />
                      <span>{t("handy.hazardBanner")}</span>
                    </div>

                    <p className="mt-2 text-[13px] font-medium leading-relaxed text-[var(--text-primary)]">
                      {displayText}
                    </p>

                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      <a
                        href="tel:112"
                        className="tm-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#E63E32]/40 bg-[var(--bg-card)] px-1.5 py-1.5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                      >
                        <span className="inline-flex items-center gap-1 font-display text-[12px] font-extrabold text-[var(--accent-primary)]">
                          <Phone size={11} strokeWidth={2.2} className="shrink-0" />
                          <span>112</span>
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                          {tr("Emergency", "Darurat")}
                        </span>
                      </a>
                      <a
                        href="tel:113"
                        className="tm-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#E63E32]/40 bg-[var(--bg-card)] px-1.5 py-1.5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                      >
                        <span className="inline-flex items-center gap-1 font-display text-[12px] font-extrabold text-[var(--accent-primary)]">
                          <Phone size={11} strokeWidth={2.2} className="shrink-0" />
                          <span>113</span>
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                          {tr("Fire Dept", "Damkar")}
                        </span>
                      </a>
                      <a
                        href="tel:123"
                        className="tm-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#E63E32]/40 bg-[var(--bg-card)] px-1.5 py-1.5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                      >
                        <span className="inline-flex items-center gap-1 font-display text-[12px] font-extrabold text-[var(--accent-primary)]">
                          <Phone size={11} strokeWidth={2.2} className="shrink-0" />
                          <span>PLN 123</span>
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                          {tr("Electricity", "Listrik")}
                        </span>
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setQuickChatOpen(false);
                        if (pathname !== "/scan") {
                          router.push("/scan");
                        }
                      }}
                      className="tm-tactile mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#E63E32] px-3 font-display text-[12.5px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      <Camera size={15} strokeWidth={2} className="shrink-0" />
                      <span>
                        {pathname !== "/scan"
                          ? tr("Scan Issue for Safety Check", "Foto Masalah untuk Cek Keamanan")
                          : tr("Continue to Safety Scan", "Lanjut ke Foto Masalah")}
                      </span>
                    </button>
                  </div>
                </div>
              );
            }

            // Layer 3: Progressive /scan escalation (FAQ -> no spam, Turn 1-2 -> subtle CTA, Turn 3+ -> firm card)
            const showTurn3Card =
              intent === "issue" && issueTurn >= 3 && pathname !== "/scan";
            const showSubtleScanBtn =
              intent === "issue" &&
              issueTurn > 0 &&
              issueTurn <= 2 &&
              pathname !== "/scan";
            const nonScanAction =
              !showTurn3Card &&
              !showSubtleScanBtn &&
              msg.suggestedAction &&
              msg.suggestedAction.href !== pathname &&
              msg.suggestedAction.href !== "/scan"
                ? msg.suggestedAction
                : null;

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[88%] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-3 text-left text-[13px] leading-relaxed text-[var(--text-primary)]">
                  <p>{displayText}</p>

                  {showSubtleScanBtn && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickChatOpen(false);
                        router.push("/scan");
                      }}
                      className="mt-2.5 inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center text-[12px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      {tr("Scan Issue Photo →", "Foto Masalah Sekarang →")}
                    </button>
                  )}

                  {showTurn3Card && (
                    <div
                      data-testid="handy-chat-escalation-card"
                      className="mt-3 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-card)] p-3"
                    >
                      <div className="font-display text-[12.5px] font-extrabold text-[var(--text-primary)]">
                        {t("handy.readyForSafety")}
                      </div>
                      <p className="mt-1 text-[12px] leading-snug text-[var(--text-secondary)]">
                        {t("handy.escalationBody")}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickChatOpen(false);
                          router.push("/scan");
                        }}
                        className="tm-tactile mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[12.5px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                      >
                        <Camera size={14} strokeWidth={2} className="shrink-0" />
                        <span>{tr("Scan Issue Photo", "Foto & Cek Masalah")}</span>
                      </button>
                    </div>
                  )}

                  {nonScanAction && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickChatOpen(false);
                        router.push(nonScanAction.href);
                      }}
                      className="mt-2.5 inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center text-[12px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      {nonScanAction.label} →
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
                <span>{t("handy.checking")}</span>
                <WaitingDots />
              </div>
            </div>
          )}
        </div>

        {/* Input Bar (never hard-locked) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex shrink-0 items-center gap-2 border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeRole === "technician"
                ? tr("Ask about your technician tasks...", "Tanya seputar tugas teknisi Anda...")
                : tr("Ask about your home repair issue...", "Tanya seputar masalah rumah Anda...")
            }
            className="h-11 flex-1 min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label={tr("Send message", "Kirim pesan")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-50"
          >
            <Send size={17} strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>
  );
}
