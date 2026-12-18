"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  FileCheck2,
  Landmark,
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
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import { TechnicianBasePicker } from "@/components/TechnicianBasePicker";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  PrivacyEthicsModal,
  getConsentSummaryCopy,
  type PrivacyEthicsTab,
} from "@/components/PrivacyEthicsModal";
import {
  MIN_PASSWORD_LENGTH,
  TECH_CERTIFICATION_OPTIONS,
  TECH_EXPERIENCE_OPTIONS,
  TECH_PAYOUT_BANK_OPTIONS,
  isValidEmail,
  validateKtpUploadFile,
  validatePhoneNumber,
} from "@/lib/auth";
import { DEPOK_PILOT_CENTER } from "@/lib/geo";
import {
  DEFAULT_TECH_RADIUS_KM,
  type TechnicianBaseLocation,
} from "@/lib/technicianLocation";
import type { TradeCategory, UserRole } from "@/types/database";
import { bi, type BilingualText } from "@/lib/i18n";
import { localizeExperience, resolveText } from "@/lib/demoLocalization";

type PartnerDocKey =
  | "ktp"
  | "selfie_ktp"
  | "domicile"
  | "skck"
  | "kk"
  | "work_tools"
  | "portfolio_rating"
  | "certification"
  | "bank_book";

interface DocUploadSlot {
  url: string;
  previewUrl: string;
  fileName: string;
  uploading: boolean;
}

const EMPTY_DOC_SLOT: DocUploadSlot = {
  url: "",
  previewUrl: "",
  fileName: "",
  uploading: false,
};

const TECH_TRADE_OPTIONS: {
  id: TradeCategory;
  labelKey: "service.ac" | "service.plumbing" | "service.electrical";
  specialty: string;
}[] = [
  { id: "ac", labelKey: "service.ac", specialty: "AC Specialist" },
  { id: "plumbing", labelKey: "service.plumbing", specialty: "Plumbing Specialist" },
  { id: "electrical", labelKey: "service.electrical", specialty: "Electrical Specialist" },
];

const WIZARD_STEPS = [
  { num: 1, shortKey: "signup.step1Short" },
  { num: 2, shortKey: "signup.step2Short" },
  { num: 3, shortKey: "signup.step3Short" },
  { num: 4, shortKey: "signup.step4Short" },
] as const;

const TERMS_REQUIRED = bi(
  "Please agree to ToolMate's Terms of Service and Privacy Policy to continue.",
  "Setujui Ketentuan Layanan dan Kebijakan Privasi ToolMate untuk melanjutkan."
);

interface DocumentUploadFieldProps {
  id: string;
  docType: PartnerDocKey;
  label: string;
  helper: string;
  required?: boolean;
  recommendedBadge?: string;
  slot: DocUploadSlot;
  onSelectFile: (docType: PartnerDocKey, file: File) => void;
  onRemove: (docType: PartnerDocKey) => void;
}

function DocumentUploadField({
  id,
  docType,
  label,
  helper,
  required = false,
  recommendedBadge,
  slot,
  onSelectFile,
  onRemove,
}: DocumentUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { t, tr } = useLanguage();

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[12px] font-bold text-[var(--text-primary)]">
          {label}
        </span>
        {required ? (
          <span className="rounded-md bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-primary)]">
            {t("signup.requiredBadge")}
          </span>
        ) : recommendedBadge ? (
          <span className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
            {recommendedBadge}
          </span>
        ) : (
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
            {t("signup.optionalBadge")}
          </span>
        )}
      </div>
      <span className="mt-0.5 block text-[11px] leading-[1.35] text-[var(--text-secondary)]">
        {helper}
      </span>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onSelectFile(docType, file);
          }
          e.target.value = "";
        }}
        className="sr-only"
      />

      {slot.previewUrl ? (
        <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
          <img
            src={slot.previewUrl}
            alt={tr(`${label} preview`, `Pratinjau ${label}`)}
            className="h-14 w-20 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] object-contain"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-bold text-[var(--text-primary)]">
              {slot.fileName || tr("Document ready", "Dokumen siap")}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-[var(--success-fg)]">
              {slot.uploading
                ? tr("Uploading photo...", "Mengunggah foto...")
                : tr("Uploaded for review", "Terunggah untuk ditinjau")}
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <button
                type="button"
                disabled={slot.uploading}
                onClick={() => inputRef.current?.click()}
                className="text-[11px] font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline disabled:opacity-60"
              >
                {tr("Replace", "Ganti")}
              </button>
              <button
                type="button"
                disabled={slot.uploading}
                onClick={() => onRemove(docType)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--danger-fg)] underline-offset-2 hover:underline disabled:opacity-60"
              >
                <Trash2 size={11} />
                <span>{tr("Remove", "Hapus")}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={slot.uploading}
          onClick={() => inputRef.current?.click()}
          className="tm-tactile mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
        >
          {slot.uploading ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>{tr("Uploading...", "Mengunggah...")}</span>
            </>
          ) : (
            <>
              <Camera
                size={14}
                strokeWidth={1.85}
                className="text-[var(--accent-primary)]"
              />
              <span>{tr("Upload Photo", "Unggah Foto")}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

export default function SignUpPage() {
  const router = useRouter();
  const { signUpWithPassword, authLoading, recordConsent } = useDemoApp();
  const { t, tr, locale } = useLanguage();

  const [role, setRole] = useState<UserRole>("homeowner");
  const [techStep, setTechStep] = useState<1 | 2 | 3 | 4>(1);

  // Shared core fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  // Step 1: Technician profile & trade
  const [phone, setPhone] = useState("");
  const [tradeCategory, setTradeCategory] = useState<TradeCategory>("ac");
  const [experienceYears, setExperienceYears] = useState<string>(
    TECH_EXPERIENCE_OPTIONS[1]
  );
  const [techBase, setTechBase] = useState<TechnicianBaseLocation>({
    areaLabel: "Kukusan, Depok",
    privateBaseAddress: "",
    coords: { ...DEPOK_PILOT_CENTER },
    serviceRadiusKm: DEFAULT_TECH_RADIUS_KM,
  });

  // Step 2: Tier 1 identity & background documents + community reference
  const [docs, setDocs] = useState<Record<PartnerDocKey, DocUploadSlot>>({
    ktp: { ...EMPTY_DOC_SLOT },
    selfie_ktp: { ...EMPTY_DOC_SLOT },
    domicile: { ...EMPTY_DOC_SLOT },
    skck: { ...EMPTY_DOC_SLOT },
    kk: { ...EMPTY_DOC_SLOT },
    work_tools: { ...EMPTY_DOC_SLOT },
    portfolio_rating: { ...EMPTY_DOC_SLOT },
    certification: { ...EMPTY_DOC_SLOT },
    bank_book: { ...EMPTY_DOC_SLOT },
  });
  const [recommenderName, setRecommenderName] = useState("");
  const [recommenderPhone, setRecommenderPhone] = useState("");

  // Step 3: Competency & certification (Tier 2)
  const [certOption, setCertOption] = useState<string>("None");
  const [customCert, setCustomCert] = useState("");
  const [openToPartnerTraining, setOpenToPartnerTraining] = useState(false);

  // Step 4: Payout account & consent
  const [payoutBankChoice, setPayoutBankChoice] = useState<string>("BCA");
  const [customBankName, setCustomBankName] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [payoutAccountHolder, setPayoutAccountHolder] = useState("");

  const [agreedTerms, setAgreedTerms] = useState(false);
  const [formError, setFormError] = useState<string | BilingualText | null>(
    null
  );
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [ethicsTab, setEthicsTab] = useState<PrivacyEthicsTab>("privacy");

  const anyUploading = Object.values(docs).some((slot) => slot.uploading);

  function handleRoleToggle(nextRole: UserRole) {
    setRole(nextRole);
    setFormError(null);
  }

  async function handleDocFileSelect(docType: PartnerDocKey, file: File) {
    setFormError(null);
    const check = validateKtpUploadFile({ type: file.type, size: file.size });
    if (!check.ok) {
      setFormError(
        bi(
          check.error || "Upload a valid JPG, PNG, or WebP photo (max 5 MB).",
          "Unggah foto JPG, PNG, atau WebP yang valid (maks. 5 MB)."
        )
      );
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setDocs((prev) => ({
      ...prev,
      [docType]: {
        url: "",
        previewUrl: localPreview,
        fileName: file.name,
        uploading: true,
      },
    }));

    try {
      const formData = new FormData();
      formData.append("photo", file);
      formData.append("doc_type", docType);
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
        setDocs((prev) => ({
          ...prev,
          [docType]: { ...EMPTY_DOC_SLOT },
        }));
        setFormError(
          json?.error ||
            bi(
              "Unable to upload document photo right now. Please try again.",
              "Foto dokumen belum bisa diunggah sekarang. Silakan coba lagi."
            )
        );
        return;
      }

      setDocs((prev) => ({
        ...prev,
        [docType]: {
          ...prev[docType],
          url: json.data!.url!,
          uploading: false,
        },
      }));
      if (docType === "certification") {
        setOpenToPartnerTraining(false);
      }
    } catch {
      setDocs((prev) => ({
        ...prev,
        [docType]: { ...EMPTY_DOC_SLOT },
      }));
      setFormError(
        bi(
          "Connection issue while uploading photo. Please try again.",
          "Koneksi terganggu saat mengunggah foto. Silakan coba lagi."
        )
      );
    }
  }

  function handleRemoveDoc(docType: PartnerDocKey) {
    setDocs((prev) => ({
      ...prev,
      [docType]: { ...EMPTY_DOC_SLOT },
    }));
  }

  function validateTechStep(step: 1 | 2 | 3 | 4): BilingualText | null {
    if (step === 1) {
      if (fullName.trim().length < 2) {
        return bi("Enter your full name.", "Masukkan nama lengkap Anda.");
      }
      if (!isValidEmail(email)) {
        return bi("Enter a valid email address.", "Masukkan alamat email yang valid.");
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        return bi(
          `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
          `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`
        );
      }
      const phoneCheck = validatePhoneNumber(phone, "active Phone / WhatsApp number");
      if (!phoneCheck.ok) {
        return bi(
          phoneCheck.error || "Enter a valid phone number.",
          "Masukkan nomor HP / WhatsApp aktif yang valid (9–15 digit)."
        );
      }
      if (techBase.privateBaseAddress.trim().length < 6) {
        return bi(
          "Enter your complete private base address for verification.",
          "Masukkan alamat lengkap tempat tinggal Anda untuk verifikasi."
        );
      }
      return null;
    }

    if (step === 2) {
      if (!docs.ktp.url) {
        return bi(
          "Upload your ID Card (KTP) photo to continue.",
          "Unggah foto KTP untuk melanjutkan."
        );
      }
      if (!docs.selfie_ktp.url) {
        return bi(
          "Upload a selfie holding your ID Card (Selfie + KTP) to continue.",
          "Unggah selfie sambil memegang KTP untuk melanjutkan."
        );
      }
      if (recommenderName.trim().length < 2) {
        return bi(
          "Enter your community recommender's name.",
          "Masukkan nama pemberi rekomendasi Anda."
        );
      }
      const recPhoneCheck = validatePhoneNumber(
        recommenderPhone,
        "recommender phone number"
      );
      if (!recPhoneCheck.ok) {
        return bi(
          recPhoneCheck.error || "Enter a valid recommender phone number.",
          "Masukkan nomor HP pemberi rekomendasi yang valid (9–15 digit)."
        );
      }
      return null;
    }

    if (step === 3) {
      if (certOption === "Other" && !customCert.trim()) {
        return bi(
          "Enter your certificate name or choose None.",
          "Tulis nama sertifikat Anda atau pilih Tidak Ada."
        );
      }
      return null;
    }

    // Step 4
    const resolvedBank =
      payoutBankChoice === "Other Bank"
        ? customBankName.trim()
        : payoutBankChoice;
    if (!resolvedBank) {
      return bi(
        "Select or enter your payout bank name.",
        "Pilih atau tulis nama bank pencairan Anda."
      );
    }
    const cleanAccNum = payoutAccountNumber.replace(/\s+/g, "");
    if (cleanAccNum.length < 6) {
      return bi(
        "Enter a valid bank account number (at least 6 digits).",
        "Masukkan nomor rekening yang valid (minimal 6 digit)."
      );
    }
    if (payoutAccountHolder.trim().length < 2) {
      return bi(
        "Enter the account holder name matching your bank passbook.",
        "Masukkan nama pemilik rekening sesuai buku tabungan."
      );
    }
    if (!docs.bank_book.url) {
      return bi(
        "Upload a clear photo of your bank passbook / savings book.",
        "Unggah foto buku tabungan yang jelas."
      );
    }
    if (!agreedTerms) {
      return TERMS_REQUIRED;
    }
    return null;
  }

  function handleNextStep() {
    if (anyUploading) return;
    const err = validateTechStep(techStep);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    if (techStep < 4) {
      setTechStep((s) => (s + 1) as 1 | 2 | 3 | 4);
    }
  }

  function handlePrevStep() {
    setFormError(null);
    if (techStep > 1) {
      setTechStep((s) => (s - 1) as 1 | 2 | 3 | 4);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading || anyUploading) return;

    if (role === "technician") {
      if (techStep < 4) {
        handleNextStep();
        return;
      }
      for (const s of [1, 2, 3, 4] as const) {
        const err = validateTechStep(s);
        if (err) {
          setTechStep(s);
          setFormError(err);
          return;
        }
      }
    } else if (!agreedTerms) {
      setFormError(TERMS_REQUIRED);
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

    const resolvedBankName =
      payoutBankChoice === "Other Bank"
        ? customBankName.trim()
        : payoutBankChoice;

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
      ktpPhotoUrl: role === "technician" ? docs.ktp.url : undefined,
      selfieKtpUrl: role === "technician" ? docs.selfie_ktp.url : undefined,
      domicileDocUrl:
        role === "technician" && docs.domicile.url
          ? docs.domicile.url
          : undefined,
      skckDocUrl:
        role === "technician" && docs.skck.url ? docs.skck.url : undefined,
      kkDocUrl:
        role === "technician" && docs.kk.url ? docs.kk.url : undefined,
      workToolsUrl:
        role === "technician" && docs.work_tools.url
          ? docs.work_tools.url
          : undefined,
      portfolioRatingUrl:
        role === "technician" && docs.portfolio_rating.url
          ? docs.portfolio_rating.url
          : undefined,
      certificationPhotoUrl:
        role === "technician" && docs.certification.url
          ? docs.certification.url
          : undefined,
      openToPartnerTraining:
        role === "technician" ? openToPartnerTraining : undefined,
      payoutBankName: role === "technician" ? resolvedBankName : undefined,
      payoutAccountNumber:
        role === "technician" ? payoutAccountNumber.trim() : undefined,
      payoutAccountHolder:
        role === "technician" ? payoutAccountHolder.trim() : undefined,
      bankBookUrl: role === "technician" ? docs.bank_book.url : undefined,
      recommenderName: role === "technician" ? recommenderName : undefined,
      recommenderPhone: role === "technician" ? recommenderPhone : undefined,
      agreedTerms,
      consentAt: consentIso,
    });

    if (!res.ok || !res.data) {
      setFormError(
        res.error || bi("Unable to create account.", "Akun belum bisa dibuat.")
      );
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
    <div
      data-i18n-native="true"
      className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Compact Dark Cocoa Header */}
      <header className="bg-[var(--bg-header)] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-10 text-white">
        <div className="relative flex min-h-[40px] items-center justify-center">
          <Link
            href="/"
            aria-label={tr("Back to sign in", "Kembali ke halaman masuk")}
            className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft size={18} strokeWidth={1.75} />
          </Link>
          <LogoLockup variant="dark" size="sm" />
          <div className="absolute right-0">
            <LanguageTogglePill variant="dark" />
          </div>
        </div>
      </header>

      {/* Overlapping Form Card */}
      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {t("signup.title")}
        </h1>
        <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
          {role === "technician"
            ? t("signup.subtitleTech")
            : t("signup.subtitleHomeowner")}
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
            {t("signup.roleHomeowner")}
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
            {t("signup.roleTech")}
          </button>
        </div>

        {/* 4-Step Progress Indicator (Technician Only) */}
        {role === "technician" && (
          <div
            data-testid="tech-signup-stepper"
            className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-[var(--accent-primary)]">
                {t("signup.stepOf", { step: techStep })}
              </span>
              <span className="text-[var(--text-primary)]">
                {techStep === 1
                  ? t("signup.step1Title")
                  : techStep === 2
                    ? t("signup.step2Title")
                    : techStep === 3
                      ? t("signup.step3Title")
                      : t("signup.step4Title")}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {WIZARD_STEPS.map((s) => {
                const done = s.num < techStep;
                const current = s.num === techStep;
                return (
                  <button
                    key={s.num}
                    type="button"
                    disabled={s.num > techStep}
                    onClick={() => {
                      if (s.num < techStep) {
                        setFormError(null);
                        setTechStep(s.num);
                      }
                    }}
                    className="flex flex-col items-start gap-1 text-left disabled:cursor-default"
                  >
                    <span
                      className={`h-1.5 w-full rounded-full transition-colors ${
                        current
                          ? "bg-[var(--accent-primary)]"
                          : done
                            ? "bg-[#15803D]"
                            : "bg-[var(--border-strong)]"
                      }`}
                    />
                    <span
                      className={`flex items-center gap-0.5 text-[10px] font-bold ${
                        current
                          ? "text-[var(--text-primary)]"
                          : done
                            ? "text-[var(--success-fg)]"
                            : "text-[var(--text-subtle)]"
                      }`}
                    >
                      {done && <Check size={10} strokeWidth={2.5} />}
                      <span>{t(s.shortKey)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {/* HOMEOWNER FLOW (unchanged compact form) */}
          {role === "homeowner" && (
            <>
              <div>
                <label
                  htmlFor="signup-name"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {t("signup.fullName")}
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
                    placeholder="Rani Putri"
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
                  {t("login.email")}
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
                    placeholder={tr("you@example.com", "nama@email.com")}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {t("login.password")}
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
                    placeholder={tr("At least 8 characters", "Minimal 8 karakter")}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPw
                        ? tr("Hide password", "Sembunyikan kata sandi")
                        : tr("Show password", "Tampilkan kata sandi")
                    }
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

              {/* Homeowner Consent */}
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
                    {tr("I agree to ToolMate's", "Saya menyetujui")}{" "}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setEthicsTab("terms");
                        setEthicsOpen(true);
                      }}
                      className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                    >
                      {tr("Terms of Service", "Ketentuan Layanan")}
                    </button>{" "}
                    {tr("and", "serta")}{" "}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setEthicsTab("privacy");
                        setEthicsOpen(true);
                      }}
                      className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                    >
                      {tr("Privacy & Data Ethics Policy", "Kebijakan Privasi & Etika Data")}
                    </button>
                    {tr(".", " ToolMate.")}
                  </span>
                </label>

                <div className="flex items-start gap-1.5 text-[11px] leading-[1.4] text-[var(--text-secondary)]">
                  <ShieldCheck
                    size={13}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-[var(--success-fg)]"
                  />
                  <span>{getConsentSummaryCopy("homeowner", locale)}</span>
                </div>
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
                  <span>{resolveText(locale, formError)}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
              >
                {authLoading
                  ? tr("Creating Account...", "Membuat Akun...")
                  : t("signup.submitHomeowner")}
              </button>
            </>
          )}

          {/* TECHNICIAN 4-STEP WIZARD */}
          {role === "technician" && (
            <>
              {/* STEP 1: Profile & Trade */}
              {techStep === 1 && (
                <div className="space-y-3" data-testid="tech-wizard-step-1">
                  <div>
                    <label
                      htmlFor="signup-name"
                      className="block text-[12px] font-bold text-[var(--text-primary)]"
                    >
                      {t("signup.fullName")}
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
                        autoComplete="name"
                        placeholder="Pak Budi"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-email"
                      className="block text-[12px] font-bold text-[var(--text-primary)]"
                    >
                      {t("login.email")}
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
                        autoComplete="email"
                        placeholder={tr("partner@example.com", "mitra@email.com")}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-password"
                      className="block text-[12px] font-bold text-[var(--text-primary)]"
                    >
                      {t("login.password")}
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
                        autoComplete="new-password"
                        placeholder={tr("At least 8 characters", "Minimal 8 karakter")}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={
                      showPw
                        ? tr("Hide password", "Sembunyikan kata sandi")
                        : tr("Show password", "Tampilkan kata sandi")
                    }
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      >
                        {showPw ? (
                          <EyeOff size={16} strokeWidth={1.65} />
                        ) : (
                          <Eye size={16} strokeWidth={1.65} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-tech-phone"
                      className="block text-[12px] font-bold text-[var(--text-primary)]"
                    >
                      {t("signup.phone")}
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
                        autoComplete="tel"
                        placeholder="+62 812-3456-7890"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                      <Wrench
                        size={14}
                        strokeWidth={1.85}
                        className="text-[var(--accent-primary)]"
                      />
                      <span>{t("signup.tradeCategory")}</span>
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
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
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {t(opt.labelKey)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[12px] font-bold text-[var(--text-primary)]">
                      {t("signup.experience")}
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
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {localizeExperience(locale, exp)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                    <TechnicianBasePicker
                      value={techBase}
                      onChange={(next) => {
                        setTechBase(next);
                        if (formError) setFormError(null);
                      }}
                    />
                  </div>
                </div>
              )}

              {/* STEP 2: Identity & Background (Tier 1 Documents) */}
              {techStep === 2 && (
                <div className="space-y-3" data-testid="tech-wizard-step-2">
                  <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11.5px] leading-[1.4] text-[var(--text-secondary)]">
                    <FileCheck2
                      size={15}
                      strokeWidth={1.85}
                      className="mt-0.5 shrink-0 text-[var(--accent-primary)]"
                    />
                    <span>
                      {tr(
                        "Your identity documents are stored privately and reviewed only by ToolMate's verification team. JPG, PNG, or WebP up to 5 MB each.",
                        "Dokumen identitas Anda disimpan secara privat dan hanya ditinjau tim verifikasi ToolMate. Format JPG, PNG, atau WebP, maks. 5 MB per file."
                      )}
                    </span>
                  </div>

                  <DocumentUploadField
                    id="signup-ktp-upload"
                    docType="ktp"
                    label={t("signup.ktpLabel")}
                    helper={tr(
                      "Clear, uncropped photo of your original Indonesian ID card.",
                      "Foto KTP asli yang jelas dan tidak terpotong."
                    )}
                    required
                    slot={docs.ktp}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  <DocumentUploadField
                    id="signup-selfie-ktp-upload"
                    docType="selfie_ktp"
                    label={t("signup.selfieKtpLabel")}
                    helper={tr(
                      "Hold your KTP next to your face in good lighting so both are clearly readable.",
                      "Pegang KTP di samping wajah dengan cahaya cukup agar wajah dan KTP terbaca jelas."
                    )}
                    required
                    slot={docs.selfie_ktp}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  <DocumentUploadField
                    id="signup-domicile-upload"
                    docType="domicile"
                    label={t("signup.domicileLabel")}
                    helper={t("signup.skckDomicileNote")}
                    recommendedBadge={t("signup.recommendedBadge")}
                    slot={docs.domicile}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  <DocumentUploadField
                    id="signup-skck-upload"
                    docType="skck"
                    label={t("signup.skckLabel")}
                    helper={t("signup.skckDomicileNote")}
                    recommendedBadge={t("signup.recommendedBadge")}
                    slot={docs.skck}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  <DocumentUploadField
                    id="signup-kk-upload"
                    docType="kk"
                    label={t("signup.kkLabel")}
                    helper={t("signup.kkHelper")}
                    slot={docs.kk}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  {/* Community Recommender / Reference */}
                  <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                    <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                      <UserCheck
                        size={14}
                        strokeWidth={1.85}
                        className="text-[var(--success-fg)]"
                      />
                      <span>
                        {tr(
                          "Community Recommender / Reference",
                          "Pemberi Rekomendasi"
                        )}
                      </span>
                    </span>
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      {tr(
                        "RT/RW leader, workshop owner, or community member vouching for your work.",
                        "Ketua RT/RW, pemilik bengkel, atau tokoh warga yang bisa menjamin hasil kerja Anda."
                      )}
                    </span>
                    <input
                      id="signup-recommender-name"
                      type="text"
                      placeholder={tr(
                        "Recommender full name (e.g. Pak Hendra, RT 04)",
                        "Nama lengkap pemberi rekomendasi (mis. Pak Hendra, RT 04)"
                      )}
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
                      placeholder={tr(
                        "Recommender phone / WhatsApp (+62 8...)",
                        "Nomor HP / WhatsApp pemberi rekomendasi (+62 8...)"
                      )}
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

              {/* STEP 3: Competency & Certification (Tier 2) */}
              {techStep === 3 && (
                <div className="space-y-3" data-testid="tech-wizard-step-3">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                    <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                      <Award
                        size={14}
                        strokeWidth={1.85}
                        className="text-[var(--accent-primary)]"
                      />
                      <span>
                        {tr(
                          "Trade Certification Type (Optional)",
                          "Jenis Sertifikat Keahlian (Opsional)"
                        )}
                      </span>
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {TECH_CERTIFICATION_OPTIONS.map((cert) => {
                        const active = certOption === cert;
                        return (
                          <button
                            key={cert}
                            type="button"
                            onClick={() => {
                              setCertOption(cert);
                              if (formError) setFormError(null);
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                              active
                                ? "border-[var(--bg-header)] bg-[var(--bg-header)] text-white"
                                : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                            }`}
                          >
                            {cert === "None"
                              ? tr("None", "Tidak Ada")
                              : cert === "Other"
                                ? tr("Other", "Lainnya")
                                : cert}
                          </button>
                        );
                      })}
                    </div>
                    {certOption === "Other" && (
                      <input
                        id="signup-tech-cert-custom"
                        type="text"
                        maxLength={80}
                        placeholder={tr(
                          "Enter certificate name (e.g. Daikin Pro Installer)",
                          "Tulis nama sertifikat (mis. Daikin Pro Installer)"
                        )}
                        value={customCert}
                        onChange={(e) => {
                          setCustomCert(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="mt-2 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    )}
                  </div>

                  <DocumentUploadField
                    id="signup-cert-upload"
                    docType="certification"
                    label={t("signup.certPhotoLabel")}
                    helper={tr(
                      "Upload your BNSP, BLK, AKLI, or brand technician certificate if you have one.",
                      "Unggah sertifikat BNSP, BLK, AKLI, atau sertifikat teknisi merek bila ada."
                    )}
                    slot={docs.certification}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  <DocumentUploadField
                    id="signup-work-tools-upload"
                    docType="work_tools"
                    label={t("signup.workToolsLabel")}
                    helper={t("signup.workToolsHelper")}
                    recommendedBadge={t("signup.skipOptionalBadge")}
                    slot={docs.work_tools}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  <DocumentUploadField
                    id="signup-portfolio-rating-upload"
                    docType="portfolio_rating"
                    label={t("signup.portfolioRatingLabel")}
                    helper={t("signup.portfolioRatingHelper")}
                    recommendedBadge={t("signup.skipOptionalBadge")}
                    slot={docs.portfolio_rating}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  {/* Partner Training Opt-In when no certificate uploaded */}
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                    <label
                      htmlFor="signup-partner-training-checkbox"
                      className="flex cursor-pointer items-start gap-2.5 text-left"
                    >
                      <input
                        id="signup-partner-training-checkbox"
                        type="checkbox"
                        checked={openToPartnerTraining}
                        onChange={(e) =>
                          setOpenToPartnerTraining(e.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-subtle)] accent-[#E63E32]"
                      />
                      <span className="text-[12px] font-semibold leading-[1.45] text-[var(--text-primary)]">
                        {t("signup.partnerTrainingLabel")}
                      </span>
                    </label>
                    <p className="mt-1.5 pl-6 text-[11px] leading-[1.45] text-[var(--text-secondary)]">
                      {tr(
                        "No certificate is required to apply. You can still submit your application, and our team may invite you to a partner training and hands-on skill session after review.",
                        "Sertifikat tidak wajib untuk mendaftar. Anda tetap bisa mengirim pendaftaran, dan setelah peninjauan tim kami bisa mengundang Anda ke pelatihan mitra serta sesi praktik keterampilan."
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 4: Payout Account & Consent */}
              {techStep === 4 && (
                <div className="space-y-3" data-testid="tech-wizard-step-4">
                  <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                        <Landmark
                          size={14}
                          strokeWidth={1.85}
                          className="text-[var(--accent-primary)]"
                        />
                        <span>{t("signup.payoutBank")}</span>
                      </span>
                      <span className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
                        {t("signup.bcaPreferred")}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {TECH_PAYOUT_BANK_OPTIONS.map((bank) => {
                        const active = payoutBankChoice === bank;
                        return (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => {
                              setPayoutBankChoice(bank);
                              if (formError) setFormError(null);
                            }}
                            className={`flex h-9 items-center justify-center rounded-lg border px-2 text-[11.5px] font-bold transition-colors ${
                              active
                                ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {bank === "Other Bank" ? tr("Other Bank", "Bank Lain") : bank}
                          </button>
                        );
                      })}
                    </div>

                    {payoutBankChoice === "Other Bank" && (
                      <input
                        id="signup-bank-custom"
                        type="text"
                        maxLength={60}
                        placeholder={tr(
                          "Enter bank name (e.g. Bank Permata)",
                          "Tulis nama bank (mis. Bank Permata)"
                        )}
                        value={customBankName}
                        onChange={(e) => {
                          setCustomBankName(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    )}

                    <div>
                      <label
                        htmlFor="signup-account-number"
                        className="block text-[12px] font-bold text-[var(--text-primary)]"
                      >
                        {t("signup.accountNumber")}
                      </label>
                      <input
                        id="signup-account-number"
                        type="text"
                        inputMode="numeric"
                        placeholder="5420198821"
                        value={payoutAccountNumber}
                        onChange={(e) => {
                          setPayoutAccountNumber(
                            e.target.value.replace(/[^\d\s-]/g, "").slice(0, 30)
                          );
                          if (formError) setFormError(null);
                        }}
                        className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="signup-account-holder"
                        className="block text-[12px] font-bold text-[var(--text-primary)]"
                      >
                        {t("signup.accountHolder")}
                      </label>
                      <input
                        id="signup-account-holder"
                        type="text"
                        placeholder={tr(
                          "Name matching your bank passbook",
                          "Nama sesuai buku tabungan"
                        )}
                        value={payoutAccountHolder}
                        onChange={(e) => {
                          setPayoutAccountHolder(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <DocumentUploadField
                    id="signup-bank-book-upload"
                    docType="bank_book"
                    label={t("signup.bankBookLabel")}
                    helper={tr(
                      "Clear photo of the first page showing your bank name, account number, and holder name.",
                      "Foto halaman pertama yang jelas, memuat nama bank, nomor rekening, dan nama pemilik."
                    )}
                    required
                    slot={docs.bank_book}
                    onSelectFile={handleDocFileSelect}
                    onRemove={handleRemoveDoc}
                  />

                  {/* UU PDP Privacy & Verification Consent */}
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
                        {tr("I agree to ToolMate's", "Saya menyetujui")}{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setEthicsTab("terms");
                            setEthicsOpen(true);
                          }}
                          className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                        >
                          {tr("Terms of Service", "Ketentuan Layanan")}
                        </button>{" "}
                        {tr("and", "serta")}{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setEthicsTab("privacy");
                            setEthicsOpen(true);
                          }}
                          className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                        >
                          {tr("Privacy & Data Ethics Policy", "Kebijakan Privasi & Etika Data")}
                        </button>{" "}
                        {tr(
                          "for identity and payout verification under UU No. 27/2022 (UU PDP).",
                          "ToolMate untuk verifikasi identitas dan pencairan dana sesuai UU No. 27/2022 (UU PDP)."
                        )}
                      </span>
                    </label>

                    <div className="flex items-start gap-1.5 text-[11px] leading-[1.4] text-[var(--text-secondary)]">
                      <ShieldCheck
                        size={13}
                        strokeWidth={1.75}
                        className="mt-0.5 shrink-0 text-[var(--success-fg)]"
                      />
                      <span>{getConsentSummaryCopy("technician", locale)}</span>
                    </div>
                  </div>
                </div>
              )}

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
                  <span>{resolveText(locale, formError)}</span>
                </div>
              )}

              {/* Step Navigation Controls */}
              <div className="flex items-center gap-2 pt-1">
                {techStep > 1 && (
                  <button
                    type="button"
                    disabled={authLoading || anyUploading}
                    onClick={handlePrevStep}
                    className="tm-tactile flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-display text-[13.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                  >
                    <ArrowLeft size={15} strokeWidth={2} />
                    <span>{t("signup.back")}</span>
                  </button>
                )}

                {techStep < 4 ? (
                  <button
                    type="button"
                    disabled={anyUploading}
                    onClick={handleNextStep}
                    className="tm-tactile flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                  >
                    <span>
                      {t("signup.nextPrefix", {
                        step: t(WIZARD_STEPS[Math.min(techStep, 3)].shortKey),
                      })}
                    </span>
                    <ArrowRight size={15} strokeWidth={2} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={authLoading || anyUploading}
                    className="tm-tactile flex h-12 flex-1 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                  >
                    {authLoading
                      ? tr("Submitting Application...", "Mengirim Pendaftaran...")
                      : t("signup.submitTech")}
                  </button>
                )}
              </div>
            </>
          )}
        </form>
      </section>

      {/* Bottom Links */}
      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          {t("signup.alreadyHaveAccount")}{" "}
          <Link
            href="/"
            className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
          >
            {t("login.signIn")}
          </Link>
        </p>
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          {t("login.support")}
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
