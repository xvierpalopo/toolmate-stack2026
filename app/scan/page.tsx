"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  ChevronLeft,
  Image as ImageIcon,
  Snowflake,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";
import { getFallbackTriageResult } from "@/lib/demoFallback";
import type { HandyTriageResult, TradeCategory } from "@/types/database";

const SYMPTOMS_LIST = [
  "Water dripping indoors",
  "Near wall power socket",
  "Weak cooling / warm air",
  "Loud vibration / noise",
  "Burning smell / sparks",
  "MCB trips repeatedly",
];

const QUICK_CATEGORIES: {
  id: TradeCategory;
  label: string;
  icon: typeof Snowflake;
}[] = [
  { id: "ac", label: "AC Repair", icon: Snowflake },
  { id: "plumbing", label: "Plumbing", icon: Wrench },
  { id: "electrical", label: "Electrical", icon: Zap },
];

const QUICK_PROMPTS = [
  {
    label: "AC leaking near socket",
    category: "ac" as TradeCategory,
    text: "AC indoor unit is leaking water steadily right above my wall socket.",
    symptoms: ["Water dripping indoors", "Near wall power socket"],
  },
  {
    label: "Pipe leak under sink",
    category: "plumbing" as TradeCategory,
    text: "Pipe joint under the kitchen sink keeps dripping when faucet runs.",
    symptoms: ["Water dripping indoors"],
  },
  {
    label: "MCB trips repeatedly",
    category: "electrical" as TradeCategory,
    text: "Bedroom MCB breaker keeps tripping with a faint warm smell near outlet.",
    symptoms: ["MCB trips repeatedly", "Burning smell / sparks"],
  },
];

export default function ScanIssuePage() {
  const router = useRouter();
  const { triageInput, setTriageInput, setTriageResult, setServiceRequestId } =
    useDemoApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const selectedFileRef = useRef<File | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);

  const hasPhoto = Boolean(triageInput.photoUrl);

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
          if (data.photoUrl && data.photoUrl.startsWith("http")) {
            setTriageInput((prev) => ({
              ...prev,
              photoUrl: data.photoUrl as string,
            }));
          }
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
      setServiceRequestId(null);
      router.push("/diagnosis");
    } finally {
      window.clearTimeout(timer);
      setAnalyzing(false);
    }
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/home"
          aria-label="Back to Home"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
      </div>

      {/* Handy Header Card */}
      <section className="mt-3 flex items-center gap-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
        <HandyMascot pose="curious" size={56} className="shrink-0" />
        <div className="min-w-0">
          <h1 className="font-display text-[19px] font-extrabold text-[#302421]">
            Snap or Describe Issue
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
            Handy checks safety hazards &amp; matches verified local pros.
          </p>
        </div>
      </section>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Photo Evidence */}
        <section className="space-y-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[14px] font-extrabold text-[#302421]">
              Issue Photo
            </h2>
            <span className="text-[11.5px] font-medium text-[#6B625E]">
              Optional
            </span>
          </div>

          {!hasPhoto ? (
            <button
              type="button"
              onClick={() => setPhotoSheetOpen(true)}
              className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6CFCA] bg-[#FAFAFA] px-4 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEECEB] text-[#E63E32]">
                <Camera size={20} strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-display text-[13.5px] font-bold text-[#302421]">
                  Tap to add issue photo
                </p>
                <p className="mt-0.5 text-[12px] text-[#6B625E]">
                  Camera or photo library
                </p>
              </div>
            </button>
          ) : (
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#302421]">
              <img
                src={triageInput.photoUrl}
                alt="Issue photo preview"
                className="h-full w-full object-cover"
              />
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPhotoSheetOpen(true)}
                  className="inline-flex h-8 items-center rounded-lg bg-[#302421]/85 px-2.5 text-[11.5px] font-bold text-white backdrop-blur-xs transition-colors hover:bg-[#302421] focus-visible:outline-2 focus-visible:outline-white"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  aria-label="Remove photo"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#302421]/85 text-white backdrop-blur-xs transition-colors hover:bg-[#E63E32] focus-visible:outline-2 focus-visible:outline-white"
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

        {/* Category, Symptoms, Notes & Submit */}
        <div className="space-y-3.5">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="text-[12.5px] font-bold text-[#302421]">
              Category
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {QUICK_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = triageInput.category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setTriageInput((prev) => ({ ...prev, category: cat.id }))
                    }
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-center text-[12px] font-bold transition-colors ${
                      active
                        ? "border-[#E63E32] bg-[#FEF2F2] text-[#E63E32]"
                        : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    <Icon size={14} strokeWidth={1.75} className="shrink-0" />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 text-[12.5px] font-bold text-[#302421]">
              Visible Symptoms
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5">
              {SYMPTOMS_LIST.map((sym) => {
                const checked = triageInput.symptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-[12px] font-semibold transition-colors ${
                      checked
                        ? "border-[#E63E32] bg-[#FEF2F2] text-[#302421]"
                        : "border-[#E6E1DE] bg-white text-[#6B625E] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-[#E63E32] bg-[#E63E32] text-white"
                          : "border-[#E6E1DE] bg-white"
                      }`}
                    >
                      {checked && <Check size={11} strokeWidth={2} />}
                    </span>
                    <span className="min-w-0 truncate">{sym}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <label
                htmlFor="triage-notes"
                className="text-[12.5px] font-bold text-[#302421]"
              >
                Describe what happened
              </label>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    setTriageInput((prev) => ({
                      ...prev,
                      category: p.category,
                      description: p.text,
                      symptoms: p.symptoms,
                    }))
                  }
                  className="rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-1 text-[11px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <textarea
              id="triage-notes"
              rows={3}
              value={triageInput.description}
              onChange={(e) =>
                setTriageInput((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="e.g. AC unit dripping water right above my bedroom wall socket..."
              className="mt-2 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[13px] text-[#302421] placeholder:text-[#6B625E]/70 focus:border-[#E63E32] focus:bg-white focus:outline-none"
            />
          </section>

          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyze}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
          >
            {analyzing ? "Analyzing issue..." : "Analyze Issue"}
          </button>
        </div>
      </div>

      {/* 2-Option Photo Action Sheet */}
      {photoSheetOpen && (
        <>
          <div
            role="presentation"
            onClick={() => setPhotoSheetOpen(false)}
            className="fixed inset-0 z-[65] bg-[#302421]/50"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add issue photo"
            className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[430px] rounded-t-2xl border border-b-0 border-[#E6E1DE] bg-white px-5 pt-3 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] text-left"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D6CFCA]" />
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[15px] font-extrabold text-[#302421]">
                Add Issue Photo
              </h3>
              <button
                type="button"
                onClick={() => setPhotoSheetOpen(false)}
                aria-label="Close photo options"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E1DE] text-[#6B625E] hover:bg-[#FAF8F7]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <button
                type="button"
                disabled={cameraBusy}
                onClick={handleTakePhoto}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-white p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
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
                className="flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-white p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F6F6F6] text-[#302421]">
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
            </div>
          </div>
        </>
      )}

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
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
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
