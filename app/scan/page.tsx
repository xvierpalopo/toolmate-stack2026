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
import { HomeownerStepIndicator } from "@/components/HomeownerStepIndicator";
import { TriageLoadingCard } from "@/components/TriageLoadingCard";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { ActiveBookingBanner } from "@/components/ActiveBookingBanner";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  applySttNameCorrections,
  buildSttNameDictionary,
} from "@/components/sttNameMatcher";
import { getFallbackTriageResult } from "@/lib/demoFallback";
import { supabase } from "@/lib/supabase";
import type { HandyTriageResult, TradeCategory } from "@/types/database";

const SYMPTOMS_LIST: { value: string; en: string; id: string; hazard: boolean }[] = [
  {
    value: "Water dripping from indoor unit",
    en: "Water dripping from indoor unit",
    id: "Air menetes dari unit indoor",
    hazard: false,
  },
  {
    value: "Near electrical outlet / socket",
    en: "Near electrical outlet / socket",
    id: "Dekat stopkontak / colokan listrik",
    hazard: true,
  },
  {
    value: "Strange burning smell or sparks",
    en: "Strange burning smell or sparks",
    id: "Bau gosong atau percikan api",
    hazard: true,
  },
  {
    value: "Weak cooling / blowing warm air",
    en: "Weak cooling / blowing warm air",
    id: "Kurang dingin / keluar angin hangat",
    hazard: false,
  },
  {
    value: "Pipe leak or clogged drain",
    en: "Pipe leak or clogged drain",
    id: "Pipa bocor atau saluran mampet",
    hazard: false,
  },
  {
    value: "MCB breaker trips repeatedly",
    en: "MCB breaker trips repeatedly",
    id: "MCB listrik sering jeglek",
    hazard: true,
  },
];

const DEFAULT_SYMPTOMS_BY_CATEGORY: Record<TradeCategory, string[]> = {
  ac: ["Water dripping from indoor unit"],
  plumbing: ["Pipe leak or clogged drain"],
  electrical: ["MCB breaker trips repeatedly"],
};

const PLACEHOLDER_BY_CATEGORY: Record<TradeCategory, { en: string; id: string }> = {
  ac: {
    en: "e.g., Bedroom AC indoor unit leaking water right above the wall outlet",
    id: "Contoh: Unit indoor AC kamar bocor air tepat di atas stopkontak",
  },
  plumbing: {
    en: "e.g., Kitchen sink pipe dripping steadily into the cabinet below",
    id: "Contoh: Pipa wastafel dapur menetes terus ke kabinet di bawahnya",
  },
  electrical: {
    en: "e.g., Bedroom MCB breaker trips every time the AC turns on",
    id: "Contoh: MCB kamar selalu jeglek setiap kali AC dinyalakan",
  },
};

const SAMPLE_AC_LEAK_PHOTO = {
  url: "/demo/ac-leaking.jpg",
  fileName: "sample-ac-leaking.jpg",
  category: "ac" as TradeCategory,
};

async function urlToDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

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
  isFinal?: boolean;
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
  const { locale, t, tr } = useLanguage();
  const getCategoryLabel = (cat: TradeCategory) =>
    cat === "ac" ? t("service.ac") : cat === "plumbing" ? t("service.plumbing") : t("service.electrical");
  const searchParams = useSearchParams();
  const queryCategory = parseQueryCategory(searchParams.get("category"));
  const queryPreferredTech = searchParams.get("preferredTech")?.trim() || null;
  const {
    authUser,
    homeownerProfile,
    liveTechnicians,
    triageInput,
    setTriageInput,
    setTriageResult,
    setPreferredTechId,
    setServiceRequestId,
  } = useDemoApp();
  const sttDictionaryRef = useRef<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const selectedFileRef = useRef<File | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef<string>("");
  const appliedQueryCatRef = useRef<TradeCategory | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [mismatchPending, setMismatchPending] = useState<{
    triage: HandyTriageResult;
    requestId: string | null;
    photoUrl?: string;
    selectedCategory: TradeCategory;
    detectedCategory: TradeCategory;
  } | null>(null);
  const speechSupported = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  );

  const hasPhoto = Boolean(triageInput.photoUrl);
  const activeCategory: TradeCategory = triageInput.category || "ac";

  useEffect(() => {
    const namesFromContext = liveTechnicians
      .map((t) => t.full_name || t.name)
      .filter(Boolean);
    sttDictionaryRef.current = buildSttNameDictionary({
      userName: homeownerProfile.fullName,
      technicianNames: namesFromContext,
    });

    if (namesFromContext.length > 0) return;
    let active = true;
    fetch("/api/technicians", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: Array<{ full_name?: string; name?: string }> } | null) => {
        if (!active || !json || !Array.isArray(json.data)) return;
        const fetchedNames = json.data
          .map((t) => t.full_name || t.name || "")
          .filter(Boolean);
        sttDictionaryRef.current = buildSttNameDictionary({
          userName: homeownerProfile.fullName,
          technicianNames: fetchedNames,
        });
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [homeownerProfile.fullName, liveTechnicians]);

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
      category: SAMPLE_AC_LEAK_PHOTO.category,
      photoUrl: SAMPLE_AC_LEAK_PHOTO.url,
      photoFileName: SAMPLE_AC_LEAK_PHOTO.fileName,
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
      baseTextRef.current = triageInput.description.trim();
      const recognition = new Ctor();
      recognition.lang = locale === "id" ? "id-ID" : "en-US";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        let finalTranscript = "";
        let interimTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const piece = (result[0]?.transcript || "").trim();
          if (!piece) continue;
          if (result.isFinal) {
            finalTranscript = finalTranscript
              ? `${finalTranscript} ${piece}`
              : piece;
          } else {
            interimTranscript = interimTranscript
              ? `${interimTranscript} ${piece}`
              : piece;
          }
        }
        const rawSpoken = [finalTranscript, interimTranscript]
          .filter(Boolean)
          .join(" ")
          .trim();
        const spoken = applySttNameCorrections(
          rawSpoken,
          sttDictionaryRef.current
        );
        const rebuilt = baseTextRef.current
          ? spoken
            ? `${baseTextRef.current} ${spoken}`
            : baseTextRef.current
          : spoken;
        setTriageInput((prev) => ({
          ...prev,
          description: rebuilt.slice(0, 300),
        }));
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        recognitionRef.current = null;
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

  useEffect(() => {
    if (queryPreferredTech) {
      setPreferredTechId(queryPreferredTech);
    }
  }, [queryPreferredTech, setPreferredTechId]);

  function commitAndNavigate(
    resolvedTriage: HandyTriageResult,
    requestId: string | null,
    chosenCategory: TradeCategory,
    remotePhotoUrl?: string
  ) {
    setTriageResult({
      ...resolvedTriage,
      trade_category: chosenCategory,
    });
    setServiceRequestId(requestId);
    setTriageInput((prev) => ({
      ...prev,
      category: chosenCategory,
      ...(remotePhotoUrl && remotePhotoUrl.startsWith("http")
        ? { photoUrl: remotePhotoUrl }
        : {}),
    }));
    setMismatchPending(null);
    router.push(
      queryPreferredTech
        ? `/diagnosis?preferredTech=${encodeURIComponent(queryPreferredTech)}`
        : "/diagnosis"
    );
  }

  async function handleAnalyze() {
    if (analyzing) return;
    setAnalyzing(true);
    setMismatchPending(null);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);

    try {
      const formData = new FormData();
      formData.append("description", triageInput.description);
      formData.append("symptoms", JSON.stringify(triageInput.symptoms));
      formData.append("locale", locale);

      if (selectedFileRef.current) {
        formData.append("photo", selectedFileRef.current);
      } else if (triageInput.photoUrl) {
        if (triageInput.photoUrl.startsWith("data:")) {
          formData.append("samplePhotoUrl", triageInput.photoUrl);
        } else {
          const dataUrl = await urlToDataUrl(triageInput.photoUrl);
          formData.append("samplePhotoUrl", dataUrl || triageInput.photoUrl);
        }
      }

      const triageHeaders: HeadersInit = {};
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) {
          triageHeaders.Authorization = `Bearer ${accessToken}`;
        }
      } catch {
        // Safe no-op in demo mode
      }

      const res = await fetch("/api/triage", {
        method: "POST",
        headers: triageHeaders,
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
          if (resolvedTriage.trade_category !== activeCategory) {
            setMismatchPending({
              triage: resolvedTriage,
              requestId: data.requestId ?? null,
              photoUrl: data.photoUrl,
              selectedCategory: activeCategory,
              detectedCategory: resolvedTriage.trade_category,
            });
            return;
          }
          commitAndNavigate(
            resolvedTriage,
            data.requestId ?? null,
            resolvedTriage.trade_category,
            data.photoUrl
          );
          return;
        }
      }
      throw new Error("Fallback to deterministic AI triage");
    } catch {
      const fallback = getFallbackTriageResult(
        triageInput.description,
        triageInput.symptoms
      );
      if (fallback.trade_category !== activeCategory) {
        setMismatchPending({
          triage: fallback,
          requestId: null,
          selectedCategory: activeCategory,
          detectedCategory: fallback.trade_category,
        });
        return;
      }
      commitAndNavigate(fallback, null, fallback.trade_category);
    } finally {
      window.clearTimeout(timer);
      setAnalyzing(false);
    }
  }

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16"
    >
      {/* Top Row */}
      <div className={`flex items-center gap-3 ${!authUser ? "pr-[84px]" : ""}`}>
        <Link
          href="/home"
          aria-label={tr("Back to Home", "Kembali ke Beranda")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[19px] font-extrabold text-[var(--text-primary)]">
          {tr("Scan Issue", "Foto & Cek Masalah")}
        </h1>
      </div>

      <HomeownerStepIndicator currentStep={1} className="mt-3" />

      <ActiveBookingBanner className="mt-3" />

      {/* Handy Mascot Speech Row */}
      <section className="mt-3.5 flex items-center gap-3">
        <HandyMascot pose="curious" size={64} className="shrink-0" />
        <div className="min-w-0 flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-left">
          <div className="text-[11px] font-bold text-[var(--accent-primary)]">Handy</div>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--text-primary)]">
            {tr(
              "Handy checks safety hazards & matches verified local pros.",
              "Handy membantu cek potensi bahaya & mencocokkan teknisi terverifikasi terdekat."
            )}
          </p>
        </div>
      </section>

      {/* Category Context Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(["ac", "plumbing", "electrical"] as const).map((catId) => {
          const active = activeCategory === catId;
          return (
            <button
              key={catId}
              type="button"
              onClick={() => handleSelectCategory(catId)}
              className={`tm-tab-morph active:scale-[0.97] rounded-lg border px-3 py-1.5 text-[12px] font-bold ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {getCategoryLabel(catId)}
            </button>
          );
        })}
      </div>

      {/* Photo Evidence */}
      <section className="mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-left">
        {!hasPhoto ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setPhotoSheetOpen(true)}
              className="tm-tactile flex min-h-[156px] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-5 text-center transition-colors hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--text-primary)]">
                <Camera size={20} strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                  {tr("Tap to add issue photo", "Ketuk untuk tambah foto masalah")}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                  {tr("Camera, gallery, or sample photo", "Kamera, galeri, atau foto contoh")}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleUseSamplePhoto}
              className="tm-tactile flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:border-[#E63E32]/40 hover:text-[var(--accent-primary)]"
            >
              <Sparkles size={13} strokeWidth={2} className="text-[var(--accent-primary)]" />
              <span>{tr("Use Sample Photo (AC Leak)", "Pakai Foto Contoh (AC Bocor)")}</span>
            </button>
          </div>
        ) : (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-header)]">
            <img
              src={triageInput.photoUrl}
              alt={tr("Issue photo preview", "Pratinjau foto masalah")}
              className="h-full w-full object-cover"
            />
            <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-2.5 py-1 text-[11px] font-bold text-[var(--text-primary)] backdrop-blur-xs">
              <Check size={12} strokeWidth={2.2} className="text-[var(--success-fg)]" />
              <span>
                {triageInput.photoUrl === SAMPLE_AC_LEAK_PHOTO.url
                  ? tr("Sample: AC Leak", "Contoh: AC Bocor")
                  : tr("Photo attached", "Foto terlampir")}
              </span>
            </div>
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPhotoSheetOpen(true)}
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#302421]/85 px-2.5 text-[11.5px] font-bold text-white backdrop-blur-xs transition-colors hover:bg-[var(--bg-header)] focus-visible:outline-2 focus-visible:outline-white"
              >
                <RotateCcw size={12} strokeWidth={1.9} />
                <span>{tr("Change", "Ganti")}</span>
              </button>
              <button
                type="button"
                onClick={handleRemovePhoto}
                aria-label={tr("Remove photo", "Hapus foto")}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#302421]/85 text-white backdrop-blur-xs transition-colors hover:bg-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-white"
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
            className="font-display text-[13.5px] font-bold text-[var(--text-primary)]"
          >
            {tr("Optional Description", "Keterangan Tambahan")}
          </label>
          <span className="text-[11.5px] font-medium text-[var(--text-subtle)]">
            {tr("Optional", "Opsional")}
          </span>
        </div>
        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
          {tr(
            "Add sounds, smells, or hazards not visible in the photo",
            "Tambahkan suara, bau, atau bahaya yang tidak terlihat di foto"
          )}
        </p>

        <div className="relative mt-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 pt-3 pb-2.5 focus-within:border-[var(--accent-primary)]">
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
            placeholder={
              locale === "id"
                ? PLACEHOLDER_BY_CATEGORY[activeCategory].id
                : PLACEHOLDER_BY_CATEGORY[activeCategory].en
            }
            className="w-full resize-none bg-transparent pr-11 text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-subtle)]">
              {listening ? (
                <span className="font-bold text-[var(--accent-primary)]">
                  {tr("Listening…", "Mendengarkan…")}
                </span>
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
                  ? tr("Voice input not supported in this browser", "Input suara tidak didukung di browser ini")
                  : listening
                    ? tr("Stop voice input", "Hentikan input suara")
                    : tr("Start voice input", "Mulai input suara")
              }
              title={
                !speechSupported
                  ? tr("Voice input not supported in this browser", "Input suara tidak didukung di browser ini")
                  : listening
                    ? tr("Tap to stop listening", "Ketuk untuk berhenti")
                    : tr("Speak your issue description", "Ucapkan keluhan Anda")
              }
              className={`tm-tactile relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:cursor-not-allowed disabled:opacity-40 ${
                listening
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[#E63E32]/40 hover:bg-[var(--accent-tint)] hover:text-[var(--accent-primary)]"
              }`}
            >
              {listening && (
                <span
                  aria-hidden="true"
                  className="tm-mic-pulse pointer-events-none absolute inset-0 rounded-xl border-2 border-[var(--accent-primary)]"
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
        <h2 className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
          {tr("Confirm Symptoms", "Konfirmasi Gejala")}{" "}
          <span className="font-normal text-[var(--text-subtle)]">
            {tr("(Tap all that apply)", "(Pilih semua yang sesuai)")}
          </span>
        </h2>
        <div className="mt-2 space-y-2">
          {SYMPTOMS_LIST.map((sym) => {
            const checked = triageInput.symptoms.includes(sym.value);
            return (
              <button
                key={sym.value}
                type="button"
                onClick={() => toggleSymptom(sym.value)}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  checked
                    ? "border-[var(--accent-primary)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      checked
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                        : "border-[var(--border-strong)] bg-[var(--bg-card)]"
                    }`}
                  >
                    {checked && <Check size={10} strokeWidth={2.5} />}
                  </span>
                  <span className="min-w-0 truncate text-[12.5px] font-semibold">
                    {locale === "id" ? sym.id : sym.en}
                  </span>
                </span>
                {sym.hazard && (
                  <Zap
                    size={15}
                    strokeWidth={1.85}
                    className={
                      checked
                        ? "shrink-0 text-[var(--accent-primary)]"
                        : "shrink-0 text-[var(--text-subtle)]"
                    }
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Smooth Analyze Button -> TriageLoadingCard Transition */}
      <div className="mt-4">
        <div
          className={`grid transition-[grid-template-rows,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            analyzing
              ? "pointer-events-none grid-rows-[0fr] scale-[0.98] opacity-0"
              : "grid-rows-[1fr] scale-100 opacity-100"
          }`}
        >
          <div className="overflow-hidden">
            <button
              type="button"
              disabled={analyzing}
              onClick={handleAnalyze}
              className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14.5px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              <ShieldCheck size={18} strokeWidth={1.9} className="shrink-0" />
              <span>{tr("Analyze Issue", "Cek Masalah")}</span>
            </button>
          </div>
        </div>

        <div
          className={`grid transition-[grid-template-rows,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            analyzing
              ? "grid-rows-[1fr] translate-y-0 opacity-100"
              : "pointer-events-none grid-rows-[0fr] translate-y-2 opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <TriageLoadingCard variant="full" />
          </div>
        </div>
      </div>

      {/* Category Mismatch Confirmation Sheet */}
      <FloatingBottomSheet
        open={mismatchPending !== null}
        onClose={() => setMismatchPending(null)}
        title={tr("Check Service Category", "Cek Kategori Layanan")}
        subtitle={tr("Confirm the trade before viewing your consultation report", "Pastikan kategori layanan sebelum melihat laporan konsultasi")}
        ariaLabel={tr("Confirm service category", "Konfirmasi kategori layanan")}
        footer={
          mismatchPending ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  commitAndNavigate(
                    mismatchPending.triage,
                    mismatchPending.requestId,
                    mismatchPending.detectedCategory,
                    mismatchPending.photoUrl
                  )
                }
                className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14px] font-bold text-white"
              >
                {tr("Switch to", "Pindah ke")} {getCategoryLabel(mismatchPending.detectedCategory)}
              </button>
              <button
                type="button"
                onClick={() =>
                  commitAndNavigate(
                    mismatchPending.triage,
                    mismatchPending.requestId,
                    mismatchPending.selectedCategory,
                    mismatchPending.photoUrl
                  )
                }
                className="tm-tactile flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 font-display text-[13.5px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {tr("Keep", "Tetap pakai")} {getCategoryLabel(mismatchPending.selectedCategory)}
              </button>
            </div>
          ) : null
        }
      >
        {mismatchPending && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left">
            <p className="text-[13px] font-semibold leading-relaxed text-[var(--text-primary)]">
              {tr("This looks like ", "Masalah ini terlihat seperti ")}
              <span className="font-extrabold text-[var(--accent-primary)]">
                {getCategoryLabel(mismatchPending.detectedCategory)}
              </span>{" "}
              {tr("instead of ", "bukan ")}
              <span className="font-extrabold">
                {getCategoryLabel(mismatchPending.selectedCategory)}
              </span>
              {tr(". Which one should we use?", ". Mau pakai yang mana?")}
            </p>
          </div>
        )}
      </FloatingBottomSheet>

      {/* Photo Action Sheet */}
      <FloatingBottomSheet
        open={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title={tr("Add Issue Photo", "Tambah Foto Masalah")}
        subtitle={tr("Clear photos help Handy flag safety hazards.", "Foto yang jelas membantu Handy mengecek potensi bahaya.")}
        ariaLabel={tr("Add issue photo", "Tambah foto masalah")}
      >
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={cameraBusy}
            onClick={handleTakePhoto}
            className="tm-tactile flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] text-[var(--text-primary)]">
              <Camera size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                {tr("Take Photo", "Ambil Foto")}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {tr("Use your device camera", "Gunakan kamera perangkat Anda")}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setPhotoSheetOpen(false);
              fileInputRef.current?.click();
            }}
            className="tm-tactile flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] text-[var(--text-primary)]">
              <ImageIcon size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                {tr("Choose from Gallery / Files", "Pilih dari Galeri / File")}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {tr("Pick an existing photo", "Pilih foto yang sudah ada")}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleUseSamplePhoto}
            className="tm-tactile flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
              <Sparkles size={18} strokeWidth={1.85} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                {tr("Use Sample Photo (AC Leak)", "Pakai Foto Contoh (AC Bocor)")}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {tr("Leaking AC indoor unit near a wall outlet", "Unit indoor AC bocor di dekat stopkontak")}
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
          aria-label={tr("Live camera viewfinder", "Kamera langsung")}
          className="fixed inset-0 z-[75] mx-auto flex w-full max-w-[var(--tm-shell-w)] flex-col bg-[#161110] text-white"
        >
          <div className="flex items-center justify-between px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-3">
            <span className="font-display text-[15px] font-bold">
              {tr("Take Issue Photo", "Ambil Foto Masalah")}
            </span>
            <button
              type="button"
              onClick={closeCamera}
              aria-label={tr("Close camera", "Tutup kamera")}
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
              className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/40 bg-[var(--bg-card)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span className="h-12 w-12 rounded-full border-2 border-[#302421]/15 bg-[var(--bg-card)]" />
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
        <div data-i18n-native="true" className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
          <div className="h-9 w-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
        </div>
      }
    >
      <ScanIssueInner />
    </Suspense>
  );
}
