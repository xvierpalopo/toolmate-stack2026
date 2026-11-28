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
  const selectedFileRef = useRef<File | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const previewUrl = triageInput.photoUrl || "/demo/ac-leaking.jpg";

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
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

  function handleUseSamplePhoto() {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    selectedFileRef.current = null;
    setTriageInput((prev) => ({
      ...prev,
      photoUrl: "/demo/ac-leaking.jpg",
      photoFileName: "AC Leaking Demo.jpg",
      category: "ac",
    }));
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
      formData.append("samplePhotoUrl", previewUrl);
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
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8 md:px-6 md:pt-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/home"
          aria-label="Back to Home"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center rounded-lg border border-[#E6E1DE] bg-white px-2.5 text-center text-[11.5px] font-bold text-[#6B625E]">
          Step 1 of 2 · AI Triage
        </span>
      </div>

      {/* Handy Header Card */}
      <section className="mt-3 flex items-center gap-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
        <HandyMascot pose="curious" size={56} className="shrink-0" />
        <div className="min-w-0">
          <h1 className="font-display text-[19px] font-extrabold text-[#302421]">
            Snap or Describe Issue
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
            Handy checks safety hazards &amp; recommends verified Depok
            specialists.
          </p>
        </div>
      </section>

      <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Left Column: Photo Evidence */}
        <section className="space-y-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left md:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[14px] font-extrabold text-[#302421]">
              Issue Photo
            </h2>
            <span className="text-[11.5px] font-medium text-[#6B625E]">
              Optional but recommended
            </span>
          </div>

          <div className="relative h-56 w-full overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#302421]">
            <img
              src={previewUrl}
              alt="Issue photo preview"
              className="h-full w-full object-cover"
            />
            <span className="absolute top-3 left-3 inline-flex h-7 max-w-[85%] items-center gap-1.5 rounded-lg bg-[#302421] px-2.5 text-[11px] font-bold text-white">
              <ImageIcon size={12} strokeWidth={1.75} className="shrink-0" />
              <span className="truncate">
                {triageInput.photoFileName || "AC Leaking Demo.jpg"}
              </span>
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <Camera size={14} strokeWidth={1.75} />
              <span>Upload Photo</span>
            </button>
            <button
              type="button"
              onClick={handleUseSamplePhoto}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <ImageIcon size={14} strokeWidth={1.75} className="text-[#E63E32]" />
              <span>Use Sample Photo</span>
            </button>
          </div>
        </section>

        {/* Right Column: Category, Symptoms, Notes & Submit */}
        <div className="space-y-3.5 md:col-span-6">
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
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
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
            {analyzing ? "Analyzing Safety & Trade..." : "Analyze & Check Safety"}
          </button>
        </div>
      </div>
    </div>
  );
}
