"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Send, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { WaitingDots } from "@/components/HandyMascot";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { getFallbackChatReply } from "@/lib/demoFallback";
import {
  getHandyPageConfig,
  type HandyAppSnapshot,
  type HandyPageContextPayload,
  type HandySuggestedAction,
} from "@/lib/handyContext";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestScan?: boolean;
  suggestedAction?: HandySuggestedAction | null;
}

export function HandyQuickChatSheet() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    quickChatOpen,
    setQuickChatOpen,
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
      }),
    [
      pathname,
      activeRole,
      selectedTechName,
      triageResult.estimated_price_min,
      triageResult.estimated_price_max,
      completionStatus,
    ]
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "m-welcome",
      role: "assistant",
      text: pageConfig.defaultWelcome,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(1);

  useBodyScrollLock(quickChatOpen);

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
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      if (!res.ok) throw new Error("Chat request failed");

      const data = (await res.json()) as {
        reply?: string;
        suggestScan?: boolean;
        suggestedAction?: HandySuggestedAction | null;
      };
      const fallback = getFallbackChatReply(trimmed, pageContext, appSnapshot);
      nextIdRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${nextIdRef.current}`,
          role: "assistant",
          text: data.reply || fallback.reply,
          suggestScan:
            typeof data.suggestScan === "boolean"
              ? data.suggestScan
              : fallback.suggestScan,
          suggestedAction:
            data.suggestedAction !== undefined
              ? data.suggestedAction
              : fallback.suggestedAction,
        },
      ]);
    } catch {
      const fallback = getFallbackChatReply(trimmed, pageContext, appSnapshot);
      nextIdRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${nextIdRef.current}`,
          role: "assistant",
          text: fallback.reply,
          suggestScan: fallback.suggestScan,
          suggestedAction: fallback.suggestedAction,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[var(--tm-shell-w)] flex-col justify-end px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label="Ask Handy Quick Chat"
    >
      {/* Backdrop covers BottomNav (z-30) and FloatingHandyFAB (z-40) */}
      <button
        type="button"
        aria-label="Close chat"
        onClick={() => setQuickChatOpen(false)}
        className="tm-plasma-scrim-in absolute inset-0 z-[65] touch-none overscroll-contain bg-[#302421]/45"
      />

      {/* Sheet container z-[70] */}
      <div className="tm-plasma-sheet-in relative z-[70] flex h-[560px] max-h-[85dvh] w-full flex-col overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-card)]">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-divider)] px-4 pt-3 pb-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--bg-canvas)] p-1">
            <img
              src={loading ? "/mascot/handy-waiting.png" : "/mascot/handy-talking.png"}
              alt="Handy 3D"
              width={40}
              height={40}
              className="h-full w-full object-contain pointer-events-none"
            />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[16px] font-bold leading-tight text-[var(--text-primary)]">
                Ask Handy
              </h2>
              {loading && <WaitingDots />}
            </div>
            <p className="truncate text-[11.5px] font-medium text-[var(--accent-primary)]">
              Helping with: {pageConfig.screenName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuickChatOpen(false)}
            aria-label="Close Ask Handy"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Dynamic Context Quick Chips */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-[var(--border-divider)] px-4 py-2.5 no-scrollbar">
          {pageConfig.quickQuestions.map((chip) => (
            <button
              key={`${pathname}-${chip}`}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(chip)}
              className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-center text-[11.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Conversation */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-3"
        >
          {messages.map((msg, idx) => {
            const displayText =
              idx === 0 && msg.id === "m-welcome"
                ? pageConfig.defaultWelcome
                : msg.text;
            const actionBtn =
              msg.suggestedAction ||
              (msg.suggestScan && pathname !== "/scan"
                ? { label: "Scan Issue Photo", href: "/scan" }
                : null);

            return msg.role === "user" ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[80%] rounded-xl bg-[var(--accent-primary)] px-3.5 py-2.5 text-left text-[13px] leading-relaxed text-white">
                  {displayText}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[86%] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-3 text-left text-[13px] leading-relaxed text-[var(--text-primary)]">
                  <p>{displayText}</p>
                  {actionBtn && actionBtn.href !== pathname && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickChatOpen(false);
                        router.push(actionBtn.href);
                      }}
                      className="mt-2.5 inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center text-[12px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      {actionBtn.label} →
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
                <span>Handy is checking</span>
                <WaitingDots />
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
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
            placeholder={`Ask about ${pageConfig.screenName.toLowerCase()}...`}
            className="h-11 flex-1 min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-50"
          >
            <Send size={17} strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>
  );
}
