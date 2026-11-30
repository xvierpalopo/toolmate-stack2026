"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  ChevronLeft,
  Image as ImageIcon,
  RotateCcw,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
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

      {/* Photo Evidence */}
      <section className="mt-3.5 rounded-2xl border border-[#E6E1DE] bg-white p-3 text-left">
        {!hasPhoto ? (
          <button
            type="button"
            onClick={() => setPhotoSheetOpen(true)}
            className="flex min-h-[164px] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[#D6CFCA] bg-[#F6F6F6] px-4 py-6 text-center transition-colors hover:border-[#E63E32] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFECE9] text-[#302421]">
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

      {/* Optional Description (Mic-Free) */}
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
        <div className="mt-2 rounded-2xl border border-[#E6E1DE] bg-white px-3.5 pt-3 pb-2.5 focus-within:border-[#E63E32]">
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
            placeholder="e.g., Water dripping near wall socket, blowing warm air..."
            className="w-full resize-none bg-transparent text-[13px] leading-relaxed text-[#302421] placeholder:text-[#9A908C] focus:outline-none"
          />
          <div className="mt-1 flex justify-end text-[11px] font-medium text-[#9A908C]">
            {triageInput.description.length} / 300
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

      <button
        type="button"
        disabled={analyzing}
        onClick={handleAnalyze}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14.5px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
      >
        <ShieldCheck size={18} strokeWidth={1.9} className="shrink-0" />
        <span>{analyzing ? "Analyzing issue..." : "Analyze Issue"}</span>
      </button>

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
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6E1DE] text-[#6B625E] hover:bg-[#FAF8F7]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <button
                type="button"
                disabled={cameraBusy}
                onClick={handleTakePhoto}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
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
                className="flex w-full items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-left transition-colors hover:border-[#E63E32] hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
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
