"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Send, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { WaitingDots } from "@/components/HandyMascot";
import { getFallbackChatReply } from "@/lib/demoFallback";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestScan?: boolean;
}

const QUICK_CHIPS = [
  "How long does AC repair take?",
  "How does Escrow work?",
  "Typical AC leak cost?",
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "m1",
    role: "user",
    text: "How long does an AC leak repair usually take, and roughly how much?",
  },
  {
    id: "m2",
    role: "assistant",
    text: "Usually 45–90 mins on-site! In Depok, AC leak repairs range around Rp 150,000 – Rp 300,000 depending on parts. Want me to inspect a photo for a closer estimate?",
    suggestScan: true,
  },
];

export function HandyQuickChatSheet() {
  const router = useRouter();
  const { quickChatOpen, setQuickChatOpen } = useDemoApp();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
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

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    nextIdRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${nextIdRef.current}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 6000);
      const res = await fetch("/api/handy-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      if (!res.ok) throw new Error("Chat request failed");

      const data = (await res.json()) as {
        reply?: string;
        suggestScan?: boolean;
      };
      const fallback = getFallbackChatReply(trimmed);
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
        },
      ]);
    } catch {
      const fallback = getFallbackChatReply(trimmed);
      nextIdRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${nextIdRef.current}`,
          role: "assistant",
          text: fallback.reply,
          suggestScan: fallback.suggestScan,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end md:pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label="Ask Handy Quick Chat"
    >
      {/* Mobile Scrim */}
      <button
        type="button"
        aria-label="Close chat"
        onClick={() => setQuickChatOpen(false)}
        className="absolute inset-0 bg-[#302421]/45 backdrop-blur-[1px] md:bg-transparent md:backdrop-blur-none md:pointer-events-auto"
      />

      {/* Bottom Sheet on mobile / Floating Card on desktop */}
      <div className="relative z-10 flex h-[560px] max-h-[85dvh] w-full flex-col rounded-t-[28px] border border-[#EFE3DE] bg-white shadow-card animate-sheet-up md:pointer-events-auto md:fixed md:bottom-24 md:right-6 md:h-[540px] md:w-[396px] md:rounded-[24px]">
        <div className="mx-auto mt-2.5 h-[5px] w-10 rounded-full bg-[#E3D6D1] md:hidden" />

        {/* Header */}
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFF1EC]">
            <img
              src="/mascot/handy-talking.svg"
              alt="Handy talking"
              width={56}
              height={56}
              className="h-14 w-14 translate-y-1.5 object-contain"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-[17px] font-bold leading-tight text-[#302421]">
              Ask Handy
            </h2>
            <p className="text-[12px] text-[#7A6A65]">
              Quick help &amp; repair estimates
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuickChatOpen(false)}
            aria-label="Close Ask Handy"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3ECE9] text-[#302421] hover:bg-[#EFE3DE]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Quick Chips */}
        <div className="flex gap-2 overflow-x-auto px-5 pb-3 no-scrollbar">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void sendMessage(chip)}
              className="shrink-0 rounded-full border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 py-1.5 text-[12px] font-medium text-[#302421] transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC]"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Conversation */}
        <div
          ref={scrollRef}
          className="flex-1 space-y-3 overflow-y-auto px-5 py-2"
        >
          {messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[78%] rounded-[18px] bg-[#E63E32] px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                  {msg.text}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[84%] rounded-[18px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 py-3 text-[13px] leading-relaxed text-[#302421]">
                  <p>{msg.text}</p>
                  {msg.suggestScan && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickChatOpen(false);
                        router.push("/scan");
                      }}
                      className="mt-2.5 inline-flex items-center rounded-[10px] bg-[#FFD5CF] px-3 py-1.5 text-[12px] font-bold text-[#E63E32] transition-opacity hover:opacity-90"
                    >
                      Scan AC Photo →
                    </button>
                  )}
                </div>
              </div>
            )
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-[18px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 py-2.5 text-[12px] text-[#7A6A65]">
                <span>Handy is typing</span>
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
          className="flex items-center gap-2.5 border-t border-[#EFE3DE]/60 px-5 py-3 pb-[max(14px,env(safe-area-inset-bottom))]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Handy anything..."
            className="h-12 flex-1 rounded-full border border-[#EFE3DE] bg-[#FFF8F5] px-4 text-[13px] text-[#302421] placeholder:text-[#A8968F] focus:border-[#E63E32] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E63E32] text-white shadow-cta transition-opacity disabled:opacity-50"
          >
            <Send size={18} strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>
  );
}
