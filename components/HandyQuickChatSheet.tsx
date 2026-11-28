"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Send, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { HandyMascot, WaitingDots } from "@/components/HandyMascot";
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
  const [replyPopCount, setReplyPopCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(1);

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
      setReplyPopCount((c) => c + 1);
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
      setReplyPopCount((c) => c + 1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end @3xl:pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label="Ask Handy Quick Chat"
    >
      {/* Mobile Scrim */}
      <button
        type="button"
        aria-label="Close chat"
        onClick={() => setQuickChatOpen(false)}
        className="absolute inset-0 bg-[#302421]/45 backdrop-blur-[1px] @3xl:bg-transparent @3xl:backdrop-blur-none @3xl:pointer-events-auto"
      />

      {/* Bottom Sheet inside mobile/frame / Floating Card on desktop */}
      <div className="relative z-10 flex h-[560px] max-h-[84dvh] w-full flex-col rounded-t-[28px] border border-[#EFE3DE] bg-white shadow-card animate-sheet-up @3xl:pointer-events-auto @3xl:fixed @3xl:bottom-24 @3xl:right-6 @3xl:h-[540px] @3xl:w-[396px] @3xl:rounded-[24px]">
        <div className="mx-auto mt-2.5 h-[5px] w-10 rounded-full bg-[#E3D6D1] @3xl:hidden" />

        {/* Header */}
        <div className="flex items-center gap-3 px-4 pt-3.5 pb-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFF1EC]">
            <HandyMascot
              pose={loading ? "waiting" : "talking"}
              size={44}
              animTrigger={loading ? "wait" : replyPopCount}
              className="translate-y-1"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[17px] font-bold leading-tight text-[#302421]">
                Ask Handy
              </h2>
              {loading && <WaitingDots />}
            </div>
            <p className="truncate text-[11.5px] font-medium text-[#E63E32]">
              Helping with: {pageConfig.screenName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuickChatOpen(false)}
            aria-label="Close Ask Handy"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3ECE9] text-[#302421] hover:bg-[#EFE3DE]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Dynamic Context Quick Chips */}
        <div className="flex gap-2 overflow-x-auto px-4 pb-2.5 no-scrollbar">
          {pageConfig.quickQuestions.map((chip) => (
            <button
              key={`${pathname}-${chip}`}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(chip)}
              className="shrink-0 rounded-full border border-[#EFE3DE] bg-[#FFF8F5] px-3 py-1.5 text-[11.5px] font-semibold text-[#302421] transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC] disabled:opacity-60"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Conversation */}
        <div
          ref={scrollRef}
          className="flex-1 space-y-3 overflow-y-auto px-4 py-2"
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
                <div className="max-w-[80%] rounded-[18px] bg-[#E63E32] px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                  {displayText}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[86%] rounded-[18px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 py-3 text-[13px] leading-relaxed text-[#302421]">
                  <p>{displayText}</p>
                  {actionBtn && actionBtn.href !== pathname && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickChatOpen(false);
                        router.push(actionBtn.href);
                      }}
                      className="mt-2.5 inline-flex items-center rounded-[10px] bg-[#FFD5CF] px-3 py-1.5 text-[12px] font-bold text-[#E63E32] transition-opacity hover:opacity-90"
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
              <div className="inline-flex items-center gap-2 rounded-[18px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 py-2.5 text-[12px] text-[#7A6A65]">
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
          className="flex items-center gap-2 border-t border-[#EFE3DE]/60 px-4 py-3 pb-[max(14px,env(safe-area-inset-bottom))]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about ${pageConfig.screenName.toLowerCase()}...`}
            className="h-11 flex-1 min-w-0 rounded-full border border-[#EFE3DE] bg-[#FFF8F5] px-4 text-[13px] text-[#302421] placeholder:text-[#A8968F] focus:border-[#E63E32] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E63E32] text-white shadow-cta transition-opacity disabled:opacity-50"
          >
            <Send size={17} strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>
  );
}
