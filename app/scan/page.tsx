"use client";

import React, {
  Suspense,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Camera,
  Check,
  ChevronLeft,
  Image as ImageIcon,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { TriageLoadingCard } from "@/components/TriageLoadingCard";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { useDemoApp } from "@/components/DemoAppProvider";
import { getFallbackTriageResult } from "@/lib/demoFallback";
import type { HandyTriageResult, TradeCategory } from "@/types/database";

const SYMPTOMS_LIST: { label: string; hazard: boolean }[] = [
  { label: "Water dripping from indoor unit", hazard: false },
  { label: "Near electrical outlet / socket", hazard: true },
  { label: "Strange burning smell or sparks", hazard: true },
  { label: "Weak cooling / blowing warm air", hazard: false },
  { label: "Pipe leak or clogged drain", hazard: false },
  { label: "MCB breaker trips repeatedly", hazard: true },
];

const CATEGORY_LABELS: Record<TradeCategory, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

const CATEGORY_OPTIONS: { id: TradeCategory; label: string }[] = [
  { id: "ac", label: "AC Repair" },
  { id: "plumbing", label: "Plumbing" },
  { id: "electrical", label: "Electrical" },
];

const DEFAULT_SYMPTOMS_BY_CATEGORY: Record<TradeCategory, string[]> = {
  ac: ["Water dripping from indoor unit"],
  plumbing: ["Pipe leak or clogged drain"],
  electrical: ["MCB breaker trips repeatedly"],
};

const PLACEHOLDER_BY_CATEGORY: Record<TradeCategory, string> = {
  ac: "e.g., Bedroom AC indoor unit leaking water right above the wall outlet",
  plumbing: "e.g., Kitchen sink pipe dripping steadily into the cabinet below",
  electrical: "e.g., Bedroom MCB breaker trips every time the AC turns on",
};

const SAMPLE_ISSUE_PHOTOS: Record<
  TradeCategory,
  { url: string; fileName: string; label: string }
> = {
  ac: {
    url: "/demo/ac-leaking.jpg",
    fileName: "sample-ac-leaking.jpg",
    label: "Sample AC leak photo",
  },
  plumbing: {
    url: "/demo/ac-leaking.jpg",
    fileName: "sample-pipe-leak.jpg",
    label: "Sample leak photo",
  },
  electrical: {
    url: "/demo/ac-component.jpg",
    fileName: "sample-electrical-unit.jpg",
    label: "Sample unit inspection photo",
  },
};

function parseQueryCategory(raw: string | null): TradeCategory | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "ac" || normalized === "ac repair") return "ac";
  if (normalized === "plumbing") return "plumbing";
  if (normalized === "electrical") return "electrical";
  return null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const noopSubscribe = () => () => {};

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function ScanIssueInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryCategory = parseQueryCategory(searchParams.get("category"));
  const { triageInput, setTriageInput, setTriageResult, setServiceRequestId } =
    useDemoApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const selectedFileRef = useRef<File | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const appliedQueryCatRef = useRef<TradeCategory | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  );

  const hasPhoto = Boolean(triageInput.photoUrl);
  const activeCategory: TradeCategory = triageInput.category || "ac";
  const activeSamplePhoto =
    SAMPLE_ISSUE_PHOTOS[activeCategory] || SAMPLE_ISSUE_PHOTOS.ac;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!queryCategory || appliedQueryCatRef.current === queryCategory) return;
    appliedQueryCatRef.current = queryCategory;
    setTriageInput((prev) => ({
      ...prev,
      category: queryCategory,
      symptoms: DEFAULT_SYMPTOMS_BY_CATEGORY[queryCategory],
    }));
  }, [queryCategory, setTriageInput]);

  function stopCameraTracks() {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function closeCamera() {
    stopCameraTracks();
    setCameraOpen(false);
  }

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !mediaStreamRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = mediaStreamRef.current;
    videoEl.play().catch(() => undefined);
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      stopCameraTracks();
    };
  }, []);

  function applySelectedFile(file: File) {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    blobUrlRef.current = nextUrl;
    selectedFileRef.current = file;
    setTriageInput((prev) => ({
      ...prev,
      photoUrl: nextUrl,
      photoFileName: file.name,
    }));
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    applySelectedFile(file);
  }

  function handleRemovePhoto() {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    selectedFileRef.current = null;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (cameraFallbackInputRef.current) {
      cameraFallbackInputRef.current.value = "";
    }
    setTriageInput((prev) => ({
      ...prev,
      photoUrl: "",
      photoFileName: "",
    }));
  }

  async function handleTakePhoto() {
    if (cameraBusy) return;
    setPhotoSheetOpen(false);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      cameraFallbackInputRef.current?.click();
      return;
    }

    setCameraBusy(true);
    try {
      stopCameraTracks();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      setCameraOpen(true);
    } catch {
      stopCameraTracks();
      cameraFallbackInputRef.current?.click();
    } finally {
      setCameraBusy(false);
    }
  }

  function handleCaptureFrame() {
    const videoEl = videoRef.current;
    const canvasEl = canvasRef.current;
    if (!videoEl || !canvasEl) return;

    const width = videoEl.videoWidth || 1280;
    const height = videoEl.videoHeight || 720;
    canvasEl.width = width;
    canvasEl.height = height;

    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoEl, 0, 0, width, height);

    canvasEl.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `issue-photo-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        applySelectedFile(file);
        closeCamera();
      },
      "image/jpeg",
      0.85
    );
  }

  function handleUseSamplePhoto() {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    selectedFileRef.current = null;
    setTriageInput((prev) => ({
      ...prev,
      photoUrl: activeSamplePhoto.url,
      photoFileName: activeSamplePhoto.fileName,
    }));
    setPhotoSheetOpen(false);
  }

  function handleSelectCategory(cat: TradeCategory) {
    setTriageInput((prev) => ({
      ...prev,
      category: cat,
    }));
  }

  function handleToggleSpeech() {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const recognition = new Ctor();
      recognition.lang = "en-US";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((res) => res[0]?.transcript || "")
          .join(" ")
          .trim();
        if (transcript) {
          setTriageInput((prev) => {
            const combined = prev.description.trim()
              ? `${prev.description.trim()} ${transcript}`
              : transcript;
            return {
              ...prev,
              description: combined.slice(0, 300),
            };
          });
        }
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
    }
  }

  function toggleSymptom(symptom: string) {
    setTriageInput((prev) => {
      const exists = prev.symptoms.includes(symptom);
      return {
        ...prev,
        symptoms: exists
          ? prev.symptoms.filter((s) => s !== symptom)
          : [...prev.symptoms, symptom],
      };
    });
  }

  async function handleAnalyze() {
    if (analyzing) return;
    setAnalyzing(true);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);

    try {
      const formData = new FormData();
      formData.append("description", triageInput.description);
      formData.append("symptoms", JSON.stringify(triageInput.symptoms));
      if (triageInput.photoUrl && !triageInput.photoUrl.startsWith("blob:")) {
        formData.append("samplePhotoUrl", triageInput.photoUrl);
      }
      if (selectedFileRef.current) {
        formData.append("photo", selectedFileRef.current);
      }

      const res = await fetch("/api/triage", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      if (res.ok) {
        const data = (await res.json()) as {
          triage?: HandyTriageResult;
          result?: HandyTriageResult;
          requestId?: string | null;
          photoUrl?: string;
        };
        const resolvedTriage = data.triage || data.result;
        if (resolvedTriage) {
          setTriageResult(resolvedTriage);
          setServiceRequestId(data.requestId ?? null);
          setTriageInput((prev) => ({
            ...prev,
            category: resolvedTriage.trade_category,
            ...(data.photoUrl && data.photoUrl.startsWith("http")
              ? { photoUrl: data.photoUrl as string }
              : {}),
          }));
          router.push("/diagnosis");
          return;
        }
      }
      throw new Error("Fallback to deterministic AI triage");
    } catch {
      const fallback = getFallbackTriageResult(
        triageInput.description,
        triageInput.symptoms
      );
      setTriageResult(fallback);
      setTriageInput((prev) => ({
        ...prev,
        category: fallback.trade_category,
      }));
      setServiceRequestId(null);
      router.push("/diagnosis");
    } finally {
      window.clearTimeout(timer);
      setAnalyzing(false);
    }
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
      {/* Top Row */}
      <div className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label="Back to Home"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[19px] font-extrabold text-[#302421]">
          Ask Handy
        </h1>
      </div>

      {/* Handy Mascot Speech Row */}
      <section className="mt-3.5 flex items-center gap-3">
        <HandyMascot pose="curious" size={64} className="shrink-0" />
        <div className="min-w-0 flex-1 rounded-2xl border border-[#E6E1DE] bg-white px-3.5 py-2.5 text-left">
          <div className="text-[11px] font-bold text-[#E63E32]">Handy</div>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[#302421]">
            Handy checks safety hazards &amp; matches verified local pros.
          </p>
        </div>
      </section>

      {/* Category Context Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {CATEGORY_OPTIONS.map((opt) => {
          const active = activeCategory === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectCategory(opt.id)}
              className={`tm-tab-morph active:scale-[0.97] rounded-lg border px-3 py-1.5 text-[12px] font-bold ${
                active
                  ? "border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                  : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Photo Evidence */}
      <section className="mt-3 rounded-2xl border border-[#E6E1DE] bg-white p-3 text-left">
        {!hasPhoto ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setPhotoSheetOpen(true)}
              className="tm-tactile flex min-h-[156px] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[#D6CFCA] bg-[#F6F6F6] px-4 py-5 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFECE9] text-[#302421]">
                <Camera size={20} strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-display text-[13.5px] font-bold text-[#302421]">
                  Tap to add issue photo
                </p>
                <p className="mt-0.5 text-[12px] text-[#6B625E]">
                  Camera, gallery, or sample photo
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleUseSamplePhoto}
              className="tm-tactile flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-[#FAF8F7] px-3 text-[12px] font-bold text-[#302421] transition-colors hover:border-[#E63E32]/40 hover:text-[#E63E32]"
            >
              <Sparkles size={13} strokeWidth={2} className="text-[#E63E32]" />
              <span>Use Sample Photo</span>
            </button>
          </div>
        ) : (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#302421]">
            <img
              src={triageInput.photoUrl}
              alt="Issue photo preview"
              className="h-full w-full object-cover"
            />
            <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-xl bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#302421]">
              <Check size={12} strokeWidth={2.2} className="text-[#15803D]" />
              <span>
                Detected: {CATEGORY_LABELS[triageInput.category] || "AC Repair"}
              </span>
            </div>
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPhotoSheetOpen(true)}
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#302421]/85 px-2.5 text-[11.5px] font-bold text-white backdrop-blur-xs transition-colors hover:bg-[#302421] focus-visible:outline-2 focus-visible:outline-white"
              >
                <RotateCcw size={12} strokeWidth={1.9} />
                <span>Change</span>
              </button>
              <button
                type="button"
                onClick={handleRemovePhoto}
                aria-label="Remove photo"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#302421]/85 text-white backdrop-blur-xs transition-colors hover:bg-[#E63E32] focus-visible:outline-2 focus-visible:outline-white"
              >
                <X size={15} strokeWidth={2} />
              </button>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={cameraFallbackInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
      </section>

      {/* Optional Description + Speech-to-Text */}
      <section className="mt-4 text-left">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="triage-notes"
            className="font-display text-[13.5px] font-bold text-[#302421]"
          >
            Optional Description
          </label>
          <span className="text-[11.5px] font-medium text-[#9A908C]">
            Optional
          </span>
        </div>
        <p className="mt-1 text-[12px] text-[#6B625E]">
          Add sounds, smells, or hazards not visible in the photo
        </p>

        <div className="relative mt-2 rounded-2xl border border-[#E6E1DE] bg-white px-3.5 pt-3 pb-2.5 focus-within:border-[#E63E32]">
          <textarea
            id="triage-notes"
            rows={3}
            maxLength={300}
            value={triageInput.description}
            onChange={(e) =>
              setTriageInput((prev) => ({
                ...prev,
                description: e.target.value.slice(0, 300),
              }))
            }
            placeholder={PLACEHOLDER_BY_CATEGORY[activeCategory]}
            className="w-full resize-none bg-transparent pr-11 text-[13px] leading-relaxed text-[#302421] placeholder:text-[#9A908C] focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#9A908C]">
              {listening ? (
                <span className="font-bold text-[#E63E32]">Listening...</span>
              ) : (
                `${triageInput.description.length} / 300`
              )}
            </span>

            <button
              type="button"
              onClick={handleToggleSpeech}
              disabled={!speechSupported}
              aria-pressed={listening}
              aria-label={
                !speechSupported
                  ? "Voice input not supported in this browser"
                  : listening
                    ? "Stop voice input"
                    : "Start voice input"
              }
              title={
                !speechSupported
                  ? "Voice input not supported in this browser"
                  : listening
                    ? "Tap to stop listening"
                    : "Speak your issue description"
              }
              className={`tm-tactile relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:cursor-not-allowed disabled:opacity-40 ${
                listening
                  ? "border-[#E63E32] bg-[#E63E32] text-white"
                  : "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:border-[#E63E32]/40 hover:bg-[#FEECEB] hover:text-[#E63E32]"
              }`}
            >
              {listening && (
                <span
                  aria-hidden="true"
                  className="tm-mic-pulse pointer-events-none absolute inset-0 rounded-xl border-2 border-[#E63E32]"
                />
              )}
              {speechSupported ? (
                <Mic size={16} strokeWidth={2} className="relative z-10" />
              ) : (
                <MicOff size={15} strokeWidth={1.9} />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Confirm Symptoms */}
      <section className="mt-4 text-left">
        <h2 className="font-display text-[13.5px] font-bold text-[#302421]">
          Confirm Symptoms{" "}
          <span className="font-normal text-[#9A908C]">
            (Tap all that apply)
          </span>
        </h2>
        <div className="mt-2 space-y-2">
          {SYMPTOMS_LIST.map((sym) => {
            const checked = triageInput.symptoms.includes(sym.label);
            return (
              <button
                key={sym.label}
                type="button"
                onClick={() => toggleSymptom(sym.label)}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  checked
                    ? "border-[#E63E32] bg-[#FAF8F7] text-[#302421]"
                    : "border-[#E6E1DE] bg-white text-[#6B625E] hover:bg-[#FAF8F7]"
                }`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      checked
                        ? "border-[#E63E32] bg-[#E63E32] text-white"
                        : "border-[#D6CFCA] bg-white"
                    }`}
                  >
                    {checked && <Check size={10} strokeWidth={2.5} />}
                  </span>
                  <span className="min-w-0 truncate text-[12.5px] font-semibold">
                    {sym.label}
                  </span>
                </span>
                {sym.hazard && (
                  <Zap
                    size={15}
                    strokeWidth={1.85}
                    className={
                      checked
                        ? "shrink-0 text-[#E63E32]"
                        : "shrink-0 text-[#9A908C]"
                    }
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {analyzing ? (
        <TriageLoadingCard variant="full" className="mt-4" />
      ) : (
        <button
          type="button"
          disabled={analyzing}
          onClick={handleAnalyze}
          className="tm-tactile mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14.5px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
        >
          <ShieldCheck size={18} strokeWidth={1.9} className="shrink-0" />
          <span>Analyze Issue</span>
        </button>
      )}

      {/* Photo Action Sheet (No red AI Photo Triage badge) */}
      <FloatingBottomSheet
        open={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title="Add Issue Photo"
        subtitle="Clear photos help Handy flag safety hazards."
        ariaLabel="Add issue photo"
      >
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={cameraBusy}
            onClick={handleTakePhoto}
            className="tm-tactile flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#302421]">
              <Camera size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-[#302421]">
                Take Photo
              </p>
              <p className="text-[12px] text-[#6B625E]">
                Use your device camera
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setPhotoSheetOpen(false);
              fileInputRef.current?.click();
            }}
            className="tm-tactile flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#302421]">
              <ImageIcon size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-[#302421]">
                Choose from Gallery / Files
              </p>
              <p className="text-[12px] text-[#6B625E]">
                Pick an existing photo
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleUseSamplePhoto}
            className="tm-tactile flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEECEB] text-[#E63E32]">
              <Sparkles size={18} strokeWidth={1.85} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-[#302421]">
                Use Sample Photo
              </p>
              <p className="text-[12px] text-[#6B625E]">
                Try with a sample Depok issue photo
              </p>
            </div>
          </button>
        </div>
      </FloatingBottomSheet>

      {/* Live Camera Viewfinder Overlay */}
      {cameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live camera viewfinder"
          className="fixed inset-0 z-[75] mx-auto flex w-full max-w-[430px] flex-col bg-[#161110] text-white"
        >
          <div className="flex items-center justify-between px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-3">
            <span className="font-display text-[15px] font-bold">
              Take Issue Photo
            </span>
            <button
              type="button"
              onClick={closeCamera}
              aria-label="Close camera"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>

          <div className="relative flex-1 overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex items-center justify-center bg-[#161110] py-6 pb-[max(2rem,calc(env(safe-area-inset-bottom)+1.5rem))]">
            <button
              type="button"
              onClick={handleCaptureFrame}
              aria-label="Capture photo"
              className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/40 bg-white transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span className="h-12 w-12 rounded-full border-2 border-[#302421]/15 bg-white" />
            </button>
          </div>

          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}
    </div>
  );
}

export default function ScanIssuePage() {
  return (
    <Suspense
      fallback={
        <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
          <div className="h-9 w-9 rounded-[10px] border border-[#E6E1DE] bg-white" />
        </div>
      }
    >
      <ScanIssueInner />
    </Suspense>
  );
}
