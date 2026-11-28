"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, ChevronLeft, ShieldCheck, Upload } from "lucide-react";
import { HandyMascot, WaitingDots } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";
import { getFallbackTriageResult } from "@/lib/demoFallback";
import type { HandyTriageResult } from "@/types/database";

const SYMPTOM_OPTIONS = [
  "Water dripping from indoor unit",
  "Near electrical outlet / socket",
  "Strange burning smell or sparks",
];

export default function HandyScanPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { triageInput, setTriageInput, setTriageResult } = useDemoApp();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    return () => {
      if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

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

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);
    setSelectedFile(file);
    setTriageInput((prev) => ({
      ...prev,
      photoUrl: objectUrl,
      photoFileName: `${file.name} • Uploaded photo`,
    }));
  }

  function useSamplePhoto() {
    if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setLocalPreviewUrl(null);
    setSelectedFile(null);
    setTriageInput((prev) => ({
      ...prev,
      photoUrl: "/demo/ac-leak.svg",
      photoFileName: "IMG_2048.jpg • Indoor AC unit, bedroom",
      description:
        "AC is leaking water near the wall socket and blowing warm air.",
      symptoms: [
        "Water dripping from indoor unit",
        "Near electrical outlet / socket",
      ],
    }));
  }

  async function handleAnalyze() {
    if (analyzing) return;
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append("description", triageInput.description);
      formData.append("symptoms", JSON.stringify(triageInput.symptoms));
      formData.append("samplePhotoUrl", triageInput.photoUrl);
      if (selectedFile) {
        formData.append("photo", selectedFile);
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 7000);
      const res = await fetch("/api/triage", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      if (!res.ok) throw new Error("Triage endpoint error");

      const data = (await res.json()) as {
        ok?: boolean;
        triage?: HandyTriageResult;
        photoUrl?: string;
      };
      if (data.triage) {
        setTriageResult(data.triage);
        setTriageInput((prev) => ({
          ...prev,
          category: data.triage!.trade_category,
          photoUrl: data.photoUrl || prev.photoUrl,
        }));
      } else {
        const fb = getFallbackTriageResult(
          triageInput.description,
          triageInput.symptoms
        );
        setTriageResult(fb);
      }
      router.push("/diagnosis");
    } catch {
      const fb = getFallbackTriageResult(
        triageInput.description,
        triageInput.symptoms
      );
      setTriageResult(fb);
      setTriageInput((prev) => ({ ...prev, category: fb.trade_category }));
      router.push("/diagnosis");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label="Back to home"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[20px] font-extrabold text-[#302421] @3xl:text-[24px]">
          Ask Handy
        </h1>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Mascot + Photo Upload */}
        <div className="space-y-3 @3xl:col-span-6">
          <section className="flex items-center gap-2.5">
            <HandyMascot
              pose={analyzing ? "waiting" : "curious"}
              size={84}
              animTrigger={analyzing ? "wait" : triageInput.symptoms.length}
            />
            <div className="flex-1 rounded-[18px] border border-[#EFE3DE] bg-white p-3 shadow-card">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-[#E63E32]">Handy</span>
                {analyzing && <WaitingDots />}
              </div>
              <p className="mt-0.5 text-[13px] leading-snug text-[#302421]">
                {analyzing
                  ? "Inspecting your photo for electrical hazards and fair Depok repair prices..."
                  : "Upload a photo or describe the issue so I can check safety & estimate costs."}
              </p>
            </div>
          </section>

          <section className="rounded-[20px] border-[1.5px] border-[#E63E32] bg-white p-3 shadow-card">
            <div className="relative h-[132px] w-full overflow-hidden rounded-[14px] bg-[#EFE6DF] @3xl:h-[210px]">
              <img
                src={triageInput.photoUrl || "/demo/ac-leak.svg"}
                alt="Home repair issue preview"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-[12px] border border-white bg-[#FFD5CF] px-2.5 py-1 text-[11.5px] font-bold text-[#E63E32]">
                Detected: AC Repair
              </span>
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#302421]/90 px-3 text-[11.5px] font-semibold text-white"
                >
                  <Camera size={12} strokeWidth={1.65} className="shrink-0" />
                  <span>Retake Photo</span>
                </button>
                <button
                  type="button"
                  onClick={useSamplePhoto}
                  className="inline-flex h-7 items-center gap-1 rounded-full bg-white/95 px-2.5 text-[11px] font-semibold text-[#302421]"
                >
                  <Upload size={11} strokeWidth={1.65} className="shrink-0" />
                  <span>Sample AC</span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            <div className="mt-2 flex items-center justify-between px-0.5 text-[11.5px]">
              <span className="truncate text-[#7A6A65]">
                {triageInput.photoFileName}
              </span>
              <span className="shrink-0 font-semibold text-[#E63E32]">
                1/3 photos
              </span>
            </div>
          </section>
        </div>

        {/* Right Column: Description + Symptoms + Analyze CTA */}
        <div className="flex flex-col justify-between space-y-3 @3xl:col-span-6 @3xl:rounded-[20px] @3xl:border @3xl:border-[#EFE3DE] @3xl:bg-white @3xl:p-5 @3xl:shadow-card">
          <div className="space-y-3">
            <section>
              <label className="block font-display text-[13px] font-bold text-[#302421]">
                Optional Description
              </label>
              <textarea
                rows={3}
                value={triageInput.description}
                onChange={(e) =>
                  setTriageInput((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Describe what you see or hear..."
                className="mt-1.5 w-full resize-none rounded-[14px] border border-[#EFE3DE] bg-white px-3 py-2.5 text-[12.5px] leading-snug text-[#302421] focus:border-[#E63E32] focus:outline-none @3xl:bg-[#FFF8F5]"
              />
            </section>

            <section>
              <h2 className="font-display text-[13px] font-bold text-[#302421]">
                Confirm Symptoms (Tap all that apply)
              </h2>
              <div className="mt-2 space-y-2">
                {SYMPTOM_OPTIONS.map((symptom) => {
                  const selected = triageInput.symptoms.includes(symptom);
                  return (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => toggleSymptom(symptom)}
                      className={`flex h-10 w-full items-center gap-2.5 rounded-[20px] border px-3.5 text-left text-[12.5px] transition-colors ${
                        selected
                          ? "border-[#E63E32] bg-[#FFD5CF] font-semibold text-[#302421]"
                          : "border-[#EFE3DE] bg-white text-[#7A6A65] @3xl:bg-[#FFF8F5]"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          selected
                            ? "bg-[#E63E32] text-white"
                            : "border border-[#D6CCC8] bg-white"
                        }`}
                      >
                        {selected && (
                          <Check size={12} strokeWidth={1.65} className="shrink-0" />
                        )}
                      </span>
                      <span className="truncate">{symptom}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <button
            type="button"
            disabled={analyzing}
            onClick={() => void handleAnalyze()}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98] disabled:opacity-70"
          >
            <ShieldCheck size={17} strokeWidth={1.75} className="shrink-0" />
            <span>
              {analyzing
                ? "Checking Safety & Pricing..."
                : "Analyze & Check Safety"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
