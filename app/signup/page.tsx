"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  Camera,
  ChevronLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  Wrench,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { TechnicianBasePicker } from "@/components/TechnicianBasePicker";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  PrivacyEthicsModal,
  getConsentSummaryCopy,
  type PrivacyEthicsTab,
} from "@/components/PrivacyEthicsModal";
import {
  TECH_CERTIFICATION_OPTIONS,
  TECH_EXPERIENCE_OPTIONS,
  validateKtpUploadFile,
} from "@/lib/auth";
import { DEPOK_PILOT_CENTER } from "@/lib/geo";
import {
  DEFAULT_TECH_RADIUS_KM,
  type TechnicianBaseLocation,
} from "@/lib/technicianLocation";
import type { TradeCategory, UserRole } from "@/types/database";

const TECH_TRADE_OPTIONS: {
  id: TradeCategory;
  label: string;
  specialty: string;
}[] = [
  { id: "ac", label: "AC Repair", specialty: "AC Specialist" },
  { id: "plumbing", label: "Plumbing", specialty: "Plumbing Specialist" },
  { id: "electrical", label: "Electrical", specialty: "Electrical Specialist" },
];

export default function SignUpPage() {
  const router = useRouter();
  const { signUpWithPassword, authLoading, recordConsent } = useDemoApp();

  const [role, setRole] = useState<UserRole>("homeowner");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [tradeCategory, setTradeCategory] = useState<TradeCategory>("ac");
  const [techBase, setTechBase] = useState<TechnicianBaseLocation>({
    areaLabel: "Kukusan, Depok",
    privateBaseAddress: "",
    coords: { ...DEPOK_PILOT_CENTER },
    serviceRadiusKm: DEFAULT_TECH_RADIUS_KM,
  });

  // Technician verification fields
  const [phone, setPhone] = useState("");
  const [experienceYears, setExperienceYears] = useState<string>(
    TECH_EXPERIENCE_OPTIONS[1]
  );
  const [certOption, setCertOption] = useState<string>("None");
  const [customCert, setCustomCert] = useState("");
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState("");
  const [ktpPreviewUrl, setKtpPreviewUrl] = useState("");
  const [ktpFileName, setKtpFileName] = useState("");
  const [ktpUploading, setKtpUploading] = useState(false);
  const [recommenderName, setRecommenderName] = useState("");
  const [recommenderPhone, setRecommenderPhone] = useState("");

  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [ethicsTab, setEthicsTab] = useState<PrivacyEthicsTab>("privacy");

  const ktpInputRef = useRef<HTMLInputElement | null>(null);

  function handleRoleToggle(nextRole: UserRole) {
    setRole(nextRole);
    setFormError(null);
  }

  async function handleKtpFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFormError(null);
    const check = validateKtpUploadFile({ type: file.type, size: file.size });
    if (!check.ok) {
      setFormError(check.error || "Upload a valid JPG, PNG, or WebP KTP photo.");
      e.target.value = "";
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setKtpPreviewUrl(localPreview);
    setKtpFileName(file.name);
    setKtpUploading(true);

    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await fetch("/api/auth/upload-ktp", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { url?: string };
      } | null;

      if (!res.ok || !json?.ok || !json.data?.url) {
        setKtpPhotoUrl("");
        setKtpPreviewUrl("");
        setKtpFileName("");
        setFormError(
          json?.error || "Unable to upload KTP photo right now. Please try again."
        );
        return;
      }

      setKtpPhotoUrl(json.data.url);
    } catch {
      setKtpPhotoUrl("");
      setKtpPreviewUrl("");
      setKtpFileName("");
      setFormError("Connection issue while uploading KTP photo. Please try again.");
    } finally {
      setKtpUploading(false);
    }
  }

  function handleRemoveKtp() {
    setKtpPhotoUrl("");
    setKtpPreviewUrl("");
    setKtpFileName("");
    if (ktpInputRef.current) {
      ktpInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading || ktpUploading) return;

    if (!agreedTerms) {
      setFormError(
        "Please agree to ToolMate's Terms of Service and Privacy Policy to continue."
      );
      return;
    }

    setFormError(null);
    const consentIso = new Date().toISOString();
    recordConsent(consentIso);

    const selectedTrade =
      TECH_TRADE_OPTIONS.find((opt) => opt.id === tradeCategory) ||
      TECH_TRADE_OPTIONS[0];

    const resolvedCertification =
      certOption === "None"
        ? undefined
        : certOption === "Other"
          ? customCert.trim() || undefined
          : certOption;

    if (role === "technician" && techBase.privateBaseAddress.trim().length < 6) {
      setFormError(
        "Enter your complete private base address for verification."
      );
      return;
    }

    const res = await signUpWithPassword({
      fullName,
      email,
      password,
      role,
      phone: role === "technician" ? phone : undefined,
      specialty: role === "technician" ? selectedTrade.specialty : undefined,
      tradeCategory: role === "technician" ? selectedTrade.id : undefined,
      serviceArea: role === "technician" ? techBase.areaLabel : undefined,
      privateBaseAddress:
        role === "technician" ? techBase.privateBaseAddress.trim() : undefined,
      baseCoords: role === "technician" ? techBase.coords : undefined,
      serviceRadiusKm:
        role === "technician" ? techBase.serviceRadiusKm : undefined,
      experienceYears: role === "technician" ? experienceYears : undefined,
      certification: role === "technician" ? resolvedCertification : undefined,
      ktpPhotoUrl: role === "technician" ? ktpPhotoUrl : undefined,
      recommenderName: role === "technician" ? recommenderName : undefined,
      recommenderPhone: role === "technician" ? recommenderPhone : undefined,
      agreedTerms,
      consentAt: consentIso,
    });

    if (!res.ok || !res.data) {
      setFormError(res.error || "Unable to create account.");
      return;
    }

    if (res.data.needsEmailConfirmation) {
      const normalized = email.trim().toLowerCase();
      router.replace(`/auth/verify-email?email=${encodeURIComponent(normalized)}`);
      return;
    }

    router.push(role === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]">
      {/* Compact Dark Cocoa Header */}
      <header className="bg-[var(--bg-header)] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-10 text-white">
        <div className="relative flex min-h-[40px] items-center justify-center">
          <Link
            href="/"
            aria-label="Back to sign in"
            className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft size={18} strokeWidth={1.75} />
          </Link>
          <LogoLockup variant="dark" size="sm" />
        </div>
      </header>

      {/* Overlapping Form Card */}
      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]">
          Create Account
        </h1>
        <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
          {role === "technician"
            ? "Apply as a verified ToolMate technician."
            : "Join ToolMate for verified home repairs."}
        </p>

        {/* Segmented Role Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
          <button
            type="button"
            onClick={() => handleRoleToggle("homeowner")}
            className={`flex h-10 items-center justify-center rounded-xl text-center text-[12.5px] font-bold transition-colors ${
              role === "homeowner"
                ? "bg-[var(--bg-header)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Homeowner
          </button>
          <button
            type="button"
            onClick={() => handleRoleToggle("technician")}
            className={`flex h-10 items-center justify-center rounded-xl text-center text-[12.5px] font-bold transition-colors ${
              role === "technician"
                ? "bg-[var(--bg-header)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Technician
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="signup-name"
              className="block text-[12px] font-bold text-[var(--text-primary)]"
            >
              Full Name
            </label>
            <div className="relative mt-1">
              <User
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
              />
              <input
                id="signup-name"
                type="text"
                required
                autoComplete="name"
                placeholder={role === "technician" ? "Pak Budi" : "Rani Putri"}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-[12px] font-bold text-[var(--text-primary)]"
            >
              Email
            </label>
            <div className="relative mt-1">
              <Mail
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
              />
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>
          </div>

          {role === "technician" && (
            <div className="space-y-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
              {/* 1. Trade Category */}
              <div>
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                  <Wrench
                    size={14}
                    strokeWidth={1.85}
                    className="text-[var(--accent-primary)]"
                  />
                  <span>Trade Category</span>
                </span>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {TECH_TRADE_OPTIONS.map((opt) => {
                    const active = tradeCategory === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTradeCategory(opt.id)}
                        className={`flex h-9 items-center justify-center rounded-lg border px-2 text-[11.5px] font-bold transition-colors ${
                          active
                            ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Base Location (GPS + Draggable Pin), Private Address & Max Service Radius */}
              <TechnicianBasePicker
                value={techBase}
                onChange={(next) => {
                  setTechBase(next);
                  if (formError) setFormError(null);
                }}
              />

              {/* 3. Active Phone / WhatsApp */}
              <div>
                <label
                  htmlFor="signup-tech-phone"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  Active Phone / WhatsApp
                </label>
                <div className="relative mt-1">
                  <Phone
                    size={15}
                    strokeWidth={1.75}
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                  />
                  <input
                    id="signup-tech-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="+62 812-3456-7890"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3.5 pl-10 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>

              {/* 4. Years of Experience */}
              <div>
                <span className="block text-[12px] font-bold text-[var(--text-primary)]">
                  Years of Experience
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {TECH_EXPERIENCE_OPTIONS.map((exp) => {
                    const active = experienceYears === exp;
                    return (
                      <button
                        key={exp}
                        type="button"
                        onClick={() => setExperienceYears(exp)}
                        className={`flex h-9 items-center justify-center rounded-lg border px-2 text-[11.5px] font-bold transition-colors ${
                          active
                            ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {exp}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Trade Certification (Optional) */}
              <div>
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                  <Award
                    size={14}
                    strokeWidth={1.85}
                    className="text-[var(--accent-primary)]"
                  />
                  <span>Trade Certification (Optional)</span>
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TECH_CERTIFICATION_OPTIONS.map((cert) => {
                    const active = certOption === cert;
                    return (
                      <button
                        key={cert}
                        type="button"
                        onClick={() => setCertOption(cert)}
                        className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                          active
                            ? "border-[var(--bg-header)] bg-[var(--bg-header)] text-white"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {cert}
                      </button>
                    );
                  })}
                </div>
                {certOption === "Other" && (
                  <input
                    id="signup-tech-cert-custom"
                    type="text"
                    maxLength={80}
                    placeholder="Enter certificate name (e.g. Daikin Pro Installer)"
                    value={customCert}
                    onChange={(e) => setCustomCert(e.target.value)}
                    className="mt-2 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                )}
              </div>

              {/* 6. KTP Identity Photo Upload (Required) */}
              <div>
                <span className="block text-[12px] font-bold text-[var(--text-primary)]">
                  KTP Identity Photo
                </span>
                <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
                  JPG, PNG, or WebP · Max 5 MB · Reviewed privately by ToolMate
                </span>
                <input
                  ref={ktpInputRef}
                  id="signup-ktp-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleKtpFileSelect}
                  className="sr-only"
                />

                {ktpPreviewUrl ? (
                  <div className="mt-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={ktpPreviewUrl}
                        alt="KTP upload preview"
                        className="h-14 w-20 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12px] font-bold text-[var(--text-primary)]">
                          {ktpFileName || "KTP photo ready"}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[var(--success-fg)]">
                          {ktpUploading
                            ? "Uploading KTP photo..."
                            : "Uploaded for verification"}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={ktpUploading}
                            onClick={() => ktpInputRef.current?.click()}
                            className="text-[11px] font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline disabled:opacity-60"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            disabled={ktpUploading}
                            onClick={handleRemoveKtp}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--danger-fg)] underline-offset-2 hover:underline disabled:opacity-60"
                          >
                            <Trash2 size={11} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={ktpUploading}
                    onClick={() => ktpInputRef.current?.click()}
                    className="tm-tactile mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] disabled:opacity-60"
                  >
                    {ktpUploading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Uploading KTP...</span>
                      </>
                    ) : (
                      <>
                        <Camera
                          size={15}
                          strokeWidth={1.85}
                          className="text-[var(--accent-primary)]"
                        />
                        <span>Upload KTP Photo</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* 7. Community Recommender / Reference */}
              <div className="space-y-2 border-t border-[var(--border-divider)] pt-3">
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                  <UserCheck
                    size={14}
                    strokeWidth={1.85}
                    className="text-[var(--success-fg)]"
                  />
                  <span>Community Recommender / Reference</span>
                </span>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  RT/RW leader, workshop owner, or community member vouching for
                  your work.
                </span>
                <input
                  id="signup-recommender-name"
                  type="text"
                  required
                  placeholder="Recommender full name (e.g. Pak Hendra, RT 04)"
                  value={recommenderName}
                  onChange={(e) => {
                    setRecommenderName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <input
                  id="signup-recommender-phone"
                  type="tel"
                  required
                  placeholder="Recommender phone / WhatsApp (+62 8...)"
                  value={recommenderPhone}
                  onChange={(e) => {
                    setRecommenderPhone(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="signup-password"
              className="block text-[12px] font-bold text-[var(--text-primary)]"
            >
              Password
            </label>
            <div className="relative mt-1">
              <Lock
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
              />
              <input
                id="signup-password"
                type={showPw ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                {showPw ? (
                  <EyeOff size={16} strokeWidth={1.65} />
                ) : (
                  <Eye size={16} strokeWidth={1.65} />
                )}
              </button>
            </div>
          </div>

          {/* Mandatory Terms & Data Ethics Consent */}
          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
            <label
              htmlFor="signup-consent-checkbox"
              className="flex cursor-pointer items-start gap-2.5 text-left"
            >
              <input
                id="signup-consent-checkbox"
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => {
                  setAgreedTerms(e.target.checked);
                  if (e.target.checked) setFormError(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-subtle)] accent-[#E63E32]"
              />
              <span className="text-[12px] leading-[1.45] text-[var(--text-primary)]">
                I agree to ToolMate&apos;s{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setEthicsTab("terms");
                    setEthicsOpen(true);
                  }}
                  className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                >
                  Terms of Service
                </button>{" "}
                and{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setEthicsTab("privacy");
                    setEthicsOpen(true);
                  }}
                  className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                >
                  Privacy &amp; Data Ethics Policy
                </button>
                .
              </span>
            </label>

            <div className="flex items-start gap-1.5 text-[11px] leading-[1.4] text-[var(--text-secondary)]">
              <ShieldCheck
                size={13}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-[var(--success-fg)]"
              />
              <span>{getConsentSummaryCopy(role)}</span>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-1.5 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--danger-fg)]"
              >
                <AlertCircle
                  size={13}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{formError}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={authLoading || ktpUploading}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
          >
            {authLoading
              ? "Creating Account..."
              : role === "technician"
                ? "Submit Technician Application"
                : "Create Account"}
          </button>
        </form>
      </section>

      {/* Bottom Links */}
      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Already have an account?{" "}
          <Link
            href="/"
            className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
          >
            Sign In
          </Link>
        </p>
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          Support: help@toolmate.id
        </p>
      </div>

      <PrivacyEthicsModal
        open={ethicsOpen}
        role={role}
        defaultTab={ethicsTab}
        showAcceptAction
        onAccept={() => {
          setAgreedTerms(true);
          setFormError(null);
        }}
        onClose={() => setEthicsOpen(false)}
      />
    </div>
  );
}
