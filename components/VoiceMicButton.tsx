"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import {
  applySttNameCorrections,
  buildSttNameDictionary,
} from "@/components/sttNameMatcher";
import { useLanguage } from "@/components/LanguageProvider";
import { useDemoApp } from "@/components/DemoAppProvider";

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceMicButton({
  value,
  onChange,
  disabled = false,
  size = "sm",
  ariaLabel,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  const { homeownerProfile, liveTechnicians } = useDemoApp();
  const { tr } = useLanguage();
  const stopLabel = tr("Stop voice input", "Hentikan input suara");
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const baseTextRef = useRef("");
  const latestValueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    latestValueRef.current = value;
    onChangeRef.current = onChange;
  }, [value, onChange]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setSupported(Boolean(getSpeechRecognitionCtor()));
      }
    });
    return () => {
      cancelled = true;
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  if (!supported) return null;

  function toggleListening() {
    if (disabled) return;
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop error
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const dict = buildSttNameDictionary({
      userName: homeownerProfile.fullName,
      technicianNames: liveTechnicians.map((t) => t.name),
    });

    baseTextRef.current = latestValueRef.current.trim();

    try {
      const rec = new Ctor();
      rec.lang = "id-ID";
      rec.continuous = false;
      rec.interimResults = true;
      rec.onstart = () => setListening(true);
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      rec.onerror = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      rec.onresult = (event) => {
        if (!event.results) return;
        let finalPart = "";
        let interimPart = "";
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item?.[0]?.transcript?.trim() || "";
          if (!text) continue;
          if (item.isFinal) {
            finalPart = finalPart ? `${finalPart} ${text}` : text;
          } else {
            interimPart = interimPart ? `${interimPart} ${text}` : text;
          }
        }
        const spokenRaw = [finalPart, interimPart].filter(Boolean).join(" ").trim();
        if (!spokenRaw) return;
        const corrected = applySttNameCorrections(spokenRaw, dict);
        const prefix = baseTextRef.current;
        onChangeRef.current(prefix ? `${prefix} ${corrected}` : corrected);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
    }
  }

  const dimCls = size === "md" ? "h-11 w-11" : "h-9 w-9";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={toggleListening}
      aria-label={
        listening ? stopLabel : (ariaLabel ?? tr("Voice input", "Input suara"))
      }
      aria-pressed={listening}
      title={listening ? stopLabel : tr("Speak to type", "Bicara untuk mengetik")}
      data-testid="voice-mic-btn"
      className={`relative flex ${dimCls} shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50 ${
        listening
          ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
      }`}
    >
      {listening && (
        <span
          aria-hidden="true"
          className="tm-mic-pulse pointer-events-none absolute inset-0 rounded-xl border-2 border-[var(--accent-primary)]"
        />
      )}
      {listening ? (
        <MicOff size={15} strokeWidth={2} />
      ) : (
        <Mic size={15} strokeWidth={1.85} />
      )}
    </button>
  );
}
