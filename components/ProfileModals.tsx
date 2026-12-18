"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Building2,
  ChevronDown,
  Compass,
  Globe,
  HelpCircle,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Sun,
  UserCheck,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import { formatRupiahLocale, resolveText } from "@/lib/demoLocalization";

export type ProfileModalKey =
  | "edit_profile"
  | "verification"
  | "escrow"
  | "payment_payout"
  | "preferences"
  | "help_safety"
  | "reset_confirm"
  | null;

const FAQ_ITEMS = [
  {
    q: "What if the technician cancels?",
    a: "If your technician cancels or does not respond within 15 minutes, 1-Tap Rebook switches you to the next nearest verified pro at no extra fee, or you can cancel for a full refund.",
    qId: "Bagaimana jika teknisi membatalkan?",
    aId: "Jika teknisi membatalkan atau tidak merespons dalam 15 menit, fitur Pindah Teknisi 1 Ketuk mengalihkan pesanan ke teknisi terverifikasi terdekat berikutnya tanpa biaya tambahan. Anda juga bisa membatalkan dengan pengembalian dana penuh.",
  },
  {
    q: "When is my Rp 35,000 fee released?",
    a: "Your Rp 35,000 on-site inspection fee stays protected until the pro completes an approved repair (with Rp 35,000 credited toward the total) or submits a Verified Handover Report.",
    qId: "Kapan biaya Rp 35.000 saya diteruskan?",
    aId: "Biaya survei Rp 35.000 tetap terlindungi sampai teknisi menyelesaikan perbaikan yang Anda setujui (Rp 35.000 dipotong dari total) atau mengirim Laporan Serah Terima Terverifikasi.",
  },
  {
    q: "What if I decline the quote?",
    a: "You never have to accept a repair quote. If you decline after inspection, the pro must submit a photo and root-cause Verified Handover Report so you keep the findings for any future visit.",
    qId: "Bagaimana jika saya menolak penawaran?",
    aId: "Anda tidak wajib menerima penawaran perbaikan. Jika menolak setelah survei, teknisi wajib mengirim Laporan Serah Terima Terverifikasi berisi foto dan penyebab masalah, jadi temuan itu tetap Anda simpan untuk kunjungan berikutnya.",
  },
  {
    q: "Is it safe to touch a leaking AC near a socket?",
    a: "Never touch wet walls, plugs, or breakers near electrical outlets. Turn off the room breaker from the main panel if safely reachable and wait for a skill-vetted on-site pro.",
    qId: "Amankah menyentuh AC bocor di dekat stopkontak?",
    aId: "Jangan menyentuh dinding basah, colokan, atau MCB di dekat stopkontak. Matikan MCB ruangan dari panel utama bila aman dijangkau, lalu tunggu teknisi kunjungan yang keahliannya sudah teruji.",
  },
];

function ModalShell({
  title,
  subtitle,
  statusBadge,
  hasUnsavedChanges = false,
  onClose,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  statusBadge?: string;
  hasUnsavedChanges?: boolean;
  onClose: () => void;
  footer?:
    | React.ReactNode
    | ((helpers: { requestClose: () => void }) => React.ReactNode);
  children: React.ReactNode;
}) {
  return (
    <FloatingBottomSheet
      nativeI18n
      open
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      statusBadge={statusBadge}
      hasUnsavedChanges={hasUnsavedChanges}
      footer={footer}
    >
      {children}
    </FloatingBottomSheet>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3 text-left">
      <div className="min-w-0 flex-1">
        <div className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
          {label}
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          checked ? "bg-[var(--accent-primary)]" : "bg-[#D6CFCB]"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-[var(--bg-card)] transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function ProfileModals({
  activeModal,
  onClose,
  onProfileSaved,
  onResetConfirmed,
  onOpenEditProfile,
  onOpenWorkBase,
}: {
  activeModal: ProfileModalKey;
  onClose: () => void;
  onProfileSaved: (msg: BilingualText) => void;
  onResetConfirmed: () => void;
  onOpenEditProfile?: () => void;
  onOpenWorkBase?: () => void;
}) {
  if (!activeModal) return null;

  if (activeModal === "edit_profile") {
    return (
      <EditProfileModal
        onClose={onClose}
        onSaved={(name) => {
          onProfileSaved(
            bi(`Profile updated for ${name}`, `Profil ${name} sudah diperbarui`)
          );
          onClose();
        }}
      />
    );
  }

  if (activeModal === "verification") {
    return <VerificationStandardModal onClose={onClose} />;
  }

  if (activeModal === "escrow") {
    return <EscrowHowItWorksModal onClose={onClose} />;
  }

  if (activeModal === "payment_payout") {
    return <PaymentPayoutModal onClose={onClose} />;
  }

  if (activeModal === "preferences") {
    return (
      <PreferencesModal
        onClose={onClose}
        onOpenEditProfile={onOpenEditProfile}
        onOpenWorkBase={onOpenWorkBase}
      />
    );
  }

  if (activeModal === "help_safety") {
    return <HelpSafetyModal onClose={onClose} />;
  }

  return (
    <ResetConfirmModal
      onClose={onClose}
      onConfirm={() => {
        onResetConfirmed();
        onClose();
      }}
    />
  );
}

function EditProfileModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const {
    activeRole,
    homeownerProfile,
    technicianProfile,
    updateHomeownerProfile,
    updateTechnicianProfile,
  } = useDemoApp();
  const isTech = activeRole === "technician";
  const { tr, locale } = useLanguage();

  const initialName = isTech
    ? technicianProfile.fullName
    : homeownerProfile.fullName;
  const initialPhone = isTech ? technicianProfile.phone : homeownerProfile.phone;
  const initialEmail = isTech ? technicianProfile.email : homeownerProfile.email;
  const initialFee = String(technicianProfile.baseInspectionFee);
  const initialBio = technicianProfile.bio;

  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState(initialEmail);
  const [fee, setFee] = useState(initialFee);
  const [bio, setBio] = useState(initialBio);
  const [error, setError] = useState<BilingualText | null>(null);

  const isDirty =
    fullName !== initialName ||
    phone !== initialPhone ||
    email !== initialEmail ||
    (isTech && (fee !== initialFee || bio !== initialBio));

  function saveForm() {
    if (!fullName.trim()) {
      setError(bi("Full name is required.", "Nama lengkap wajib diisi."));
      return;
    }
    if (!email.trim()) {
      setError(bi("Email address is required.", "Alamat email wajib diisi."));
      return;
    }
    if (isTech) {
      const parsedFee = Math.max(15000, Number(fee) || 35000);
      updateTechnicianProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || "+62 812-9876-5432",
        email: email.trim(),
        baseInspectionFee: parsedFee,
        bio: bio.trim(),
      });
    } else {
      updateHomeownerProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || "+62 812-3456-7890",
        email: email.trim(),
      });
    }
    onSaved(fullName.trim());
  }

  return (
    <ModalShell
      title={tr("Edit Profile", "Ubah Profil")}
      subtitle={
        isTech
          ? tr(
              "Updates your public technician card & dashboard",
              "Memperbarui kartu teknisi publik & dasbor Anda"
            )
          : tr(
              "Updates your homeowner name across bookings",
              "Memperbarui nama Anda di semua pesanan"
            )
      }
      hasUnsavedChanges={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={requestClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            {tr("Cancel", "Batal")}
          </button>
          <button
            type="button"
            onClick={saveForm}
            className="h-12 flex-[1.5] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
          >
            {tr("Save Changes", "Simpan Perubahan")}
          </button>
        </div>
      )}
    >
      <div className="space-y-3 text-left">
        <label className="block">
          <span className="text-[12px] font-bold text-[var(--text-primary)]">
            {tr("Full Name *", "Nama Lengkap *")}
          </span>
          <input
            type="text"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (error) setError(null);
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-[12px] font-bold text-[var(--text-primary)]">
            {tr("Phone Number", "Nomor HP")}
          </span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-[12px] font-bold text-[var(--text-primary)]">
            {tr("Email Address *", "Alamat Email *")}
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
        </label>

        {isTech && (
          <>
            <label className="block">
              <span className="text-[12px] font-bold text-[var(--text-primary)]">
                {tr("Base Inspection Fee (Rp)", "Biaya Survei Dasar (Rp)")}
              </span>
              <input
                type="number"
                min={15000}
                step={5000}
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-bold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-bold text-[var(--text-primary)]">
                {tr("Short Bio", "Bio Singkat")}
              </span>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </label>
          </>
        )}

        {error && (
          <p className="text-[12px] font-semibold text-[var(--danger-fg)]">
            {resolveText(locale, error)}
          </p>
        )}
      </div>
    </ModalShell>
  );
}

function VerificationStandardModal({ onClose }: { onClose: () => void }) {
  const { tr } = useLanguage();
  const layers = [
    {
      icon: UserCheck,
      title: tr("1. KTP Legal Identity Check", "1. Cek Identitas Resmi (KTP)"),
      desc: tr(
        "KTP checks confirm legal identity and live selfie match before listing. Identity verification alone never certifies technical skill.",
        "Cek KTP memastikan identitas resmi dan kecocokan selfie sebelum teknisi tampil. Verifikasi identitas saja tidak berarti keahlian teknisnya sudah teruji."
      ),
    },
    {
      icon: Award,
      title: tr("2. Trade Skill & Portfolio Vetting", "2. Uji Keahlian & Portofolio"),
      desc: tr(
        "Operations reviewers check trade experience, tool kits, certifications, and community references across AC, plumbing, and electrical work.",
        "Tim peninjau memeriksa pengalaman kerja, peralatan, sertifikat, dan rekomendasi warga untuk pekerjaan AC, pipa, dan listrik."
      ),
    },
    {
      icon: BadgeCheck,
      title: tr(
        "3. Verified Handover Reports & Ratings",
        "3. Laporan Serah Terima & Rating Terverifikasi"
      ),
      desc: tr(
        "Ratings and handover reports come only from completed bookings, building a traceable track record over time.",
        "Rating dan laporan serah terima hanya berasal dari pesanan yang selesai, sehingga rekam jejak teknisi bisa ditelusuri."
      ),
    },
  ];

  return (
    <ModalShell
      title={tr("ToolMate Verification Standard", "Standar Verifikasi ToolMate")}
      subtitle={tr(
        "Multi-tier identity, skill, and track-record checks",
        "Cek berlapis untuk identitas, keahlian, dan rekam jejak"
      )}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
        >
          {tr("Got it", "Mengerti")}
        </button>
      }
    >
      <div className="space-y-3 text-left">
        {layers.map((layer) => {
          const Icon = layer.icon;
          return (
            <div
              key={layer.title}
              className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
                <Icon size={17} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                  {layer.title}
                </h3>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {layer.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

function EscrowHowItWorksModal({ onClose }: { onClose: () => void }) {
  const { tr } = useLanguage();
  const steps = [
    {
      num: "1",
      title: tr(
        "Flat Rp 35,000 inspection fee held safely",
        "Biaya survei tetap Rp 35.000 ditahan dengan aman"
      ),
      desc: tr(
        "Your booking deposit stays protected until the pro completes work or submits a handover report.",
        "Uang muka pesanan tetap terlindungi sampai teknisi menyelesaikan pekerjaan atau mengirim laporan serah terima."
      ),
    },
    {
      num: "2",
      title: tr(
        "Approve itemized quote before repair starts",
        "Setujui rincian penawaran sebelum perbaikan dimulai"
      ),
      desc: tr(
        "Review parts & labor upfront against Handy's reference estimate. Decline with zero repair obligation.",
        "Cek dulu biaya suku cadang & jasa dibandingkan perkiraan Handy. Anda boleh menolak tanpa kewajiban perbaikan."
      ),
    },
    {
      num: "3",
      title: tr("Remaining balance held until done", "Sisa biaya ditahan sampai selesai"),
      desc: tr(
        "After approving the quote, remaining funds stay held safely while work happens.",
        "Setelah penawaran disetujui, sisa dana tetap ditahan dengan aman selama pekerjaan berlangsung."
      ),
    },
    {
      num: "4",
      title: tr(
        "48-hour confirmation window or instant dispute hold",
        "Konfirmasi dalam 48 jam atau tahan dana saat ada kendala"
      ),
      desc: tr(
        "Confirm when the repair works properly, or report an issue to pause technician payout immediately.",
        "Konfirmasi jika perbaikan sudah berfungsi baik, atau laporkan masalah agar pembayaran ke teknisi langsung ditahan."
      ),
    },
  ];

  return (
    <ModalShell
      title={tr("How Payment Protection Works", "Cara Kerja Perlindungan Pembayaran")}
      subtitle={tr(
        "Zero surprise fees · Protected from visit to completion",
        "Tanpa biaya kejutan · Terlindungi dari kunjungan sampai selesai"
      )}
      statusBadge={tr("Protected", "Terlindungi")}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--bg-header)] font-display text-[14px] font-bold text-white"
        >
          {tr("Close", "Tutup")}
        </button>
      }
    >
      <div className="space-y-3 text-left">
        {steps.map((step, idx) => (
          <div key={step.num} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#15803D] text-center font-display text-[12px] font-extrabold text-white">
                {step.num}
              </span>
              {idx < steps.length - 1 && (
                <span className="my-1 h-full w-0.5 bg-[var(--success-bg-strong)]" />
              )}
            </div>
            <div className="pb-2">
              <h3 className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                {step.title}
              </h3>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                {step.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

function PaymentPayoutModal({ onClose }: { onClose: () => void }) {
  const {
    activeRole,
    paymentMethod,
    setPaymentMethod,
    payoutAccounts,
    setPrimaryPayoutAccount,
    addSimulatedPayoutAccount,
    pendingPayout,
  } = useDemoApp();
  const isTech = activeRole === "technician";
  const { tr, locale } = useLanguage();
  const [draftMethod, setDraftMethod] = useState(paymentMethod);
  const [adding, setAdding] = useState(false);
  const [bankName, setBankName] = useState("Bank Mandiri");
  const [last4, setLast4] = useState("9124");

  const isDirty = isTech ? adding : draftMethod !== paymentMethod;

  function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!bankName.trim() || last4.replace(/\D/g, "").length < 4) return;
    addSimulatedPayoutAccount(bankName, last4);
    setAdding(false);
  }

  return (
    <ModalShell
      title={
        isTech
          ? tr("Payout Accounts", "Rekening Pencairan")
          : tr("Payment & Refunds", "Pembayaran & Pengembalian Dana")
      }
      subtitle={
        isTech
          ? tr(
              `Pending balance: ${formatRupiahLocale(locale, pendingPayout)}`,
              `Saldo tertunda: ${formatRupiahLocale(locale, pendingPayout)}`
            )
          : tr(
              "Choose your default checkout option",
              "Pilih metode pembayaran utama Anda"
            )
      }
      hasUnsavedChanges={isDirty}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            if (!isTech && draftMethod !== paymentMethod) {
              setPaymentMethod(draftMethod);
            }
            onClose();
          }}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
        >
          {isDirty && !isTech
            ? tr("Save Changes", "Simpan Perubahan")
            : tr("Done", "Selesai")}
        </button>
      }
    >
      {isTech ? (
        <div className="space-y-3 text-left">
          <div className="space-y-2">
            {payoutAccounts.map((acc) => (
              <div
                key={acc.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  acc.isPrimary
                    ? "border-[var(--success-border)] bg-[var(--success-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]">
                    <Building2 size={16} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                        {acc.bankName} {acc.maskedNumber}
                      </span>
                      {acc.isPrimary && (
                        <span className="rounded-md bg-[#15803D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {tr("Primary", "Utama")}
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[var(--text-secondary)]">
                      {tr("Account holder:", "Pemilik rekening:")} {acc.holderName}
                    </p>
                  </div>
                </div>
                {!acc.isPrimary && (
                  <button
                    type="button"
                    onClick={() => setPrimaryPayoutAccount(acc.id)}
                    className="h-9 shrink-0 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    {tr("Set Primary", "Jadikan Utama")}
                  </button>
                )}
              </div>
            ))}
          </div>

          {adding ? (
            <form
              onSubmit={handleAddAccount}
              className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <div className="text-[12px] font-bold text-[var(--text-primary)]">
                {tr("Add Simulated Payout Account", "Tambah Rekening Simulasi")}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder={tr("Bank / E-Wallet", "Bank / Dompet Digital")}
                  className="h-10 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={last4}
                  onChange={(e) =>
                    setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder={tr("Last 4 digits", "4 digit terakhir")}
                  className="h-10 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="h-9 flex-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-secondary)]"
                >
                  {tr("Cancel", "Batal")}
                </button>
                <button
                  type="submit"
                  className="h-9 flex-1 rounded-[10px] bg-[var(--accent-primary)] text-[12px] font-bold text-white"
                >
                  {tr("Add & Set Primary", "Tambah & Jadikan Utama")}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Plus size={14} strokeWidth={1.65} className="shrink-0" />
              <span>{tr("Add Simulated Account", "Tambah Rekening Simulasi")}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 text-left">
          {[
            {
              id: "qris" as const,
              title: tr("QRIS Instant", "QRIS Instan"),
              desc: tr("GoPay, OVO, Dana, or m-Banking", "GoPay, OVO, Dana, atau m-Banking"),
              icon: QrCode,
            },
            {
              id: "ewallet_va" as const,
              title: "Virtual Account",
              desc: tr("BCA, Mandiri, BNI, or BRI", "BCA, Mandiri, BNI, atau BRI"),
              icon: Building2,
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = draftMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDraftMethod(opt.id)}
                className={`flex w-full items-center gap-3 rounded-xl bg-[var(--bg-card)] p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                  active
                    ? "border-[1.5px] border-[var(--accent-primary)]"
                    : "border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                    {opt.title}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                    {opt.desc}
                  </p>
                </div>
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    active ? "border-[var(--accent-primary)]" : "border-[var(--border-subtle)]"
                  }`}
                >
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}

function PreferencesModal({
  onClose,
  onOpenEditProfile,
  onOpenWorkBase,
}: {
  onClose: () => void;
  onOpenEditProfile?: () => void;
  onOpenWorkBase?: () => void;
}) {
  const { activeRole, preferences, updatePreferences } = useDemoApp();
  const { locale, setLocale, tr } = useLanguage();
  const { theme, setTheme } = useTheme();
  const [draft, setDraft] = useState(preferences);
  const [draftLocale, setDraftLocale] = useState(locale);
  const [draftTheme, setDraftTheme] = useState(theme);
  const isTech = activeRole === "technician";

  const isDirty =
    draft.orderAlerts !== preferences.orderAlerts ||
    draft.showFloatingHandy !== preferences.showFloatingHandy ||
    draft.subtleAnimations !== preferences.subtleAnimations ||
    draftLocale !== locale ||
    draftTheme !== theme;

  function handleSave() {
    if (draftLocale !== locale) setLocale(draftLocale);
    if (draftTheme !== theme) setTheme(draftTheme);
    if (
      draft.orderAlerts !== preferences.orderAlerts ||
      draft.showFloatingHandy !== preferences.showFloatingHandy ||
      draft.subtleAnimations !== preferences.subtleAnimations
    ) {
      updatePreferences(draft);
    }
    onClose();
  }

  return (
    <ModalShell
      title={tr("Settings", "Pengaturan")}
      subtitle={tr(
        "Language, theme, and account controls",
        "Atur bahasa, tema, dan akun Anda"
      )}
      hasUnsavedChanges={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={requestClose}
            className="h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            {tr("Close", "Tutup")}
          </button>
          <button
            type="button"
            data-testid="settings-save-btn"
            onClick={handleSave}
            className="h-11 flex-[1.4] rounded-xl bg-[var(--accent-primary)] font-display text-[13.5px] font-bold text-white"
          >
            {tr("Save", "Simpan")}
          </button>
        </div>
      )}
    >
      <div className="space-y-3 text-left">
        {/* Theme & Language compact controls */}
        <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--text-primary)]">
              {draftTheme === "dark" ? (
                <Moon size={13} strokeWidth={1.9} className="text-[var(--accent-primary)]" />
              ) : (
                <Sun size={13} strokeWidth={1.9} className="text-[var(--accent-primary)]" />
              )}
              <span>{tr("Appearance", "Tema Tampilan")}</span>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
              <button
                type="button"
                aria-pressed={draftTheme === "light"}
                onClick={() => {
                  setDraftTheme("light");
                  setTheme("light");
                }}
                className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-[12px] font-bold transition-colors ${
                  draftTheme === "light"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Sun size={13} strokeWidth={1.85} />
                <span>{tr("Light", "Terang")}</span>
              </button>
              <button
                type="button"
                aria-pressed={draftTheme === "dark"}
                onClick={() => {
                  setDraftTheme("dark");
                  setTheme("dark");
                }}
                className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-[12px] font-bold transition-colors ${
                  draftTheme === "dark"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Moon size={13} strokeWidth={1.85} />
                <span>{tr("Dark", "Gelap")}</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--border-divider)] pt-2.5">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--text-primary)]">
              <Globe size={13} strokeWidth={1.9} className="text-[var(--accent-primary)]" />
              <span>{tr("Language", "Bahasa")}</span>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
              <button
                type="button"
                aria-pressed={draftLocale === "en"}
                onClick={() => {
                  setDraftLocale("en");
                  setLocale("en");
                }}
                className={`flex h-8 items-center justify-center rounded-md text-[12px] font-bold transition-colors ${
                  draftLocale === "en"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={draftLocale === "id"}
                onClick={() => {
                  setDraftLocale("id");
                  setLocale("id");
                }}
                className={`flex h-8 items-center justify-center rounded-md text-[12px] font-bold transition-colors ${
                  draftLocale === "id"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Bahasa Indonesia
              </button>
            </div>
          </div>
        </div>

        {/* Quick Shortcuts: Edit Profile & Work Area/Radius */}
        {(onOpenEditProfile || (isTech && onOpenWorkBase)) && (
          <div className={`grid gap-2 ${isTech && onOpenWorkBase ? "grid-cols-2" : "grid-cols-1"}`}>
            {onOpenEditProfile && (
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <Pencil size={13} strokeWidth={1.85} className="shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{tr("Edit Profile", "Ubah Profil")}</span>
              </button>
            )}
            {isTech && onOpenWorkBase && (
              <button
                type="button"
                onClick={onOpenWorkBase}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <Compass size={13} strokeWidth={1.85} className="shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{tr("Work Area & Radius", "Area & Jangkauan")}</span>
              </button>
            )}
          </div>
        )}

        {/* Notifications & Display */}
        <div className="space-y-2">
          <ToggleRow
            label={tr("Order & Quote Alerts", "Notifikasi Pesanan & Penawaran")}
            description={tr(
              "Live alerts for new jobs, quotes, and payment updates.",
              "Pemberitahuan langsung untuk pesanan, penawaran, dan pembayaran."
            )}
            checked={draft.orderAlerts}
            onChange={(orderAlerts) =>
              setDraft((prev) => ({ ...prev, orderAlerts }))
            }
          />

          <ToggleRow
            label={tr("Show Handy Quick Button", "Tampilkan Tombol Cepat Handy")}
            description={tr(
              "Show the Ask Handy help button on main screens.",
              "Tampilkan tombol bantuan Tanya Handy di halaman utama."
            )}
            checked={draft.showFloatingHandy}
            onChange={(showFloatingHandy) =>
              setDraft((prev) => ({ ...prev, showFloatingHandy }))
            }
          />

          <ToggleRow
            label={tr("Subtle UI Animations", "Animasi Halus")}
            description={tr(
              "Turn off if you prefer simpler screen movement.",
              "Matikan jika Anda lebih nyaman tanpa efek gerak."
            )}
            checked={draft.subtleAnimations}
            onChange={(subtleAnimations) =>
              setDraft((prev) => ({ ...prev, subtleAnimations }))
            }
          />
        </div>
      </div>
    </ModalShell>
  );
}

function HelpSafetyModal({ onClose }: { onClose: () => void }) {
  const { setQuickChatOpen } = useDemoApp();
  const { tr, locale } = useLanguage();
  const isId = locale === "id";
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <ModalShell
      title={tr("Help & Safety Center", "Pusat Bantuan & Keamanan")}
      subtitle={tr(
        "Answers on payment protection, cancellations & home safety",
        "Jawaban seputar perlindungan pembayaran, pembatalan & keamanan rumah"
      )}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            onClose();
            setQuickChatOpen(true);
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
        >
          <MessageSquare size={16} strokeWidth={1.75} className="shrink-0" />
          <span>{tr("Chat with Handy", "Chat dengan Handy")}</span>
        </button>
      }
    >
      <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--warning-bg)] p-3.5 text-left">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            size={17}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-[#D97706]"
          />
          <div>
            <div className="font-display text-[13px] font-extrabold text-[var(--danger-title)]">
              {tr(
                "Electrical emergency? Turn off your MCB breaker first",
                "Darurat listrik? Matikan MCB terlebih dahulu"
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--warning-title)]">
              {tr(
                "Keep away from water near wall sockets or sparks. Call 112, 113, or PLN 123 in an emergency, and wait for a skill-vetted on-site pro.",
                "Jauhi air di dekat stopkontak atau percikan api. Hubungi 112, 113, atau PLN 123 saat darurat, lalu tunggu teknisi kunjungan yang keahliannya sudah teruji."
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2 text-left">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span className="flex items-center gap-2 font-display text-[13px] font-bold text-[var(--text-primary)]">
                  <HelpCircle
                    size={14}
                    strokeWidth={1.65}
                    className="shrink-0 text-[var(--accent-primary)]"
                  />
                  <span>{isId ? item.qId : item.q}</span>
                </span>
                <ChevronDown
                  size={15}
                  strokeWidth={1.75}
                  className={`shrink-0 text-[var(--text-secondary)] transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {isId ? item.aId : item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

function ResetConfirmModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { tr } = useLanguage();
  return (
    <ModalShell
      title={tr("Reset Demo Data?", "Atur Ulang Data Demo?")}
      subtitle={tr(
        "Restore clean starting demo state",
        "Kembalikan demo ke kondisi awal"
      )}
      onClose={onClose}
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            {tr("Cancel", "Batal")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 flex-[1.4] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
          >
            {tr("Reset Everything", "Atur Ulang Semua")}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)]">
          <RotateCcw size={16} strokeWidth={1.75} />
        </span>
        <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          {tr(
            "This resets booking progress, itemized quotes, dispute status, reviews, schedules, profile edits, and notifications back to the clean starting state.",
            "Ini mengembalikan progres pesanan, rincian penawaran, status kendala, ulasan, jadwal, perubahan profil, dan notifikasi ke kondisi awal."
          )}
        </p>
      </div>
    </ModalShell>
  );
}
