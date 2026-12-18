"use client";

import React, { useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileText,
  LocateFixed,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDateTimeLocale } from "@/lib/demoLocalization";
import type { Locale } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

export type PrivacyEthicsTab = "privacy" | "terms";

interface PrivacyEthicsModalProps {
  open: boolean;
  role?: UserRole;
  defaultTab?: PrivacyEthicsTab;
  onClose: () => void;
  showAcceptAction?: boolean;
  onAccept?: () => void;
  consentAt?: string | null;
  liveGpsActive?: boolean;
  locationArea?: string;
}

export function getConsentSummaryCopy(
  role: UserRole,
  locale: Locale = "en"
): string {
  const id = locale === "id";
  if (role === "technician") {
    return id
      ? "Foto KTP dan kontak pemberi rekomendasi hanya dipakai untuk verifikasi identitas dan tidak pernah ditampilkan ke publik."
      : "Your KTP photo and recommender contact are used strictly for identity verification and never displayed publicly.";
  }
  return id
    ? "Alamat lengkap Anda tetap tersembunyi sampai teknisi terverifikasi menerima pesanan."
    : "Your exact address stays hidden until a verified technician accepts your order.";
}

const HOMEOWNER_ETHICS_PILLARS = [
  {
    icon: Lock,
    title: "Location Privacy & Address Masking",
    body: "Exact street address stays hidden while browsing; technicians only receive your full address after accepting your booking. Live GPS is strictly opt-in and never tracked in the background.",
    titleId: "Privasi Lokasi & Alamat Tersamar",
    bodyId: "Alamat lengkap tetap tersembunyi saat Anda menjelajah; teknisi baru menerima alamat lengkap setelah menerima pesanan. GPS langsung hanya aktif bila Anda izinkan dan tidak pernah melacak di latar belakang.",
  },
  {
    icon: Camera,
    title: "Media Minimization & Retention",
    body: "Issue photos and inspection reports are used strictly for issue triage, safety warnings, and order dispute verification, accessible only to active order participants and never sold for advertising.",
    titleId: "Foto Seperlunya & Masa Simpan",
    bodyId: "Foto masalah dan laporan pemeriksaan hanya dipakai untuk menilai masalah, peringatan keselamatan, dan penyelesaian sengketa pesanan. Hanya pihak dalam pesanan yang bisa melihatnya, dan tidak pernah dijual untuk iklan.",
  },
  {
    icon: Sparkles,
    title: "Safety-First AI Guardrail",
    body: "Handy provides preliminary diagnosis and safe stabilization alerts only (such as turning off the breaker) and never suggests hazardous DIY electrical or plumbing fixes.",
    titleId: "Handy AI Mengutamakan Keselamatan",
    bodyId: "Handy hanya memberi dugaan awal dan langkah pengamanan sementara (misalnya mematikan MCB), dan tidak pernah menyarankan perbaikan listrik atau pipa sendiri yang berbahaya.",
  },
  {
    icon: Wallet,
    title: "Payment Protection",
    body: "Payments are processed through licensed payment rails (QRIS / Virtual Account) with no internal e-wallet storage; funds are released only after verified handover reports or homeowner completion confirmation.",
    titleId: "Perlindungan Pembayaran",
    bodyId: "Pembayaran diproses lewat jalur resmi berizin (QRIS / Virtual Account) tanpa saldo dompet di dalam aplikasi. Dana baru diteruskan setelah laporan serah terima terverifikasi atau konfirmasi selesai dari pemilik rumah.",
  },
];

const HOMEOWNER_TERMS_CLAUSES = [
  {
    title: "1. Flat Inspection Fee & Repair Credit",
    body: "Bookings hold a flat Rp 35,000 inspection fee safely. If you approve the technician's itemized repair quote, the full Rp 35,000 is deducted from your final repair balance.",
    titleId: "1. Biaya Pengecekan Tetap & Potongan Perbaikan",
    bodyId: "Setiap pesanan menahan biaya survei tetap Rp 35.000 dengan aman. Jika Anda menyetujui rincian penawaran teknisi, Rp 35.000 itu dipotong penuh dari sisa tagihan perbaikan.",
  },
  {
    title: "2. 15-Minute Confirmation SLA & 1-Tap Rebook",
    body: "If the assigned technician does not confirm within 15 minutes (or declines before arrival), your Rp 35,000 remains held safely so you can rebook another nearby pro at zero extra cost.",
    titleId: "2. Konfirmasi 15 Menit & Pindah Teknisi 1 Ketuk",
    bodyId: "Jika teknisi tidak mengonfirmasi dalam 15 menit (atau menolak sebelum datang), Rp 35.000 Anda tetap aman sehingga Anda bisa memesan teknisi terdekat lain tanpa biaya tambahan.",
  },
  {
    title: "3. Quote Declines & Verified Handover",
    body: "If you decline an on-site quote after inspection, the technician must submit a photo-backed Verified Inspection Report before the Rp 35,000 inspection fee is settled.",
    titleId: "3. Penawaran Ditolak & Serah Terima Terverifikasi",
    bodyId: "Jika Anda menolak penawaran setelah survei, teknisi wajib mengirim Laporan Pemeriksaan Terverifikasi lengkap dengan foto sebelum biaya survei Rp 35.000 diteruskan.",
  },
  {
    title: "4. 48-Hour Completion Window & KTP Verification",
    body: "Repair balance is released upon your completion confirmation (or automatically 48 hours after completion proof if no issue is reported). All active pros complete KTP verification.",
    titleId: "4. Batas Konfirmasi 48 Jam & Verifikasi KTP",
    bodyId: "Sisa biaya perbaikan diteruskan setelah Anda mengonfirmasi pekerjaan selesai (atau otomatis 48 jam setelah bukti selesai bila tidak ada laporan masalah). Semua teknisi aktif sudah lolos verifikasi KTP.",
  },
];

const TECHNICIAN_ETHICS_PILLARS = [
  {
    icon: UserCheck,
    title: "KTP & Recommender Contact Protection",
    body: "Your KTP identity photo and community recommender contact are used strictly for onboarding identity verification and are never sold, shared with advertisers, or displayed publicly on your profile.",
    titleId: "Perlindungan KTP & Kontak Pemberi Rekomendasi",
    bodyId: "Foto KTP dan kontak pemberi rekomendasi hanya dipakai untuk verifikasi identitas saat pendaftaran. Data ini tidak pernah dijual, dibagikan ke pengiklan, atau ditampilkan di profil publik Anda.",
  },
  {
    icon: Lock,
    title: "Customer Address Confidentiality",
    body: "Homeowner street addresses are revealed only after you accept an order and must be used solely for job navigation and on-site service delivery.",
    titleId: "Kerahasiaan Alamat Pelanggan",
    bodyId: "Alamat lengkap pemilik rumah baru terlihat setelah Anda menerima pesanan, dan hanya boleh dipakai untuk menuju lokasi dan mengerjakan layanan.",
  },
  {
    icon: Camera,
    title: "Job Photos & Chat Scope",
    body: "Order chat messages, diagnostic handover photos, and completion proof photos are restricted to active order triage, repair verification, and dispute resolution.",
    titleId: "Batas Pemakaian Foto & Chat Tugas",
    bodyId: "Chat pesanan, foto serah terima, dan foto bukti selesai hanya dipakai untuk menilai masalah, memastikan perbaikan, dan menyelesaikan sengketa pada pesanan yang sedang berjalan.",
  },
  {
    icon: Wallet,
    title: "Protected Payout Rails",
    body: "Inspection fees and approved repair balances settle through licensed QRIS and Virtual Account rails with a transparent payout ledger for every completed booking.",
    titleId: "Pencairan Dana Terlindungi",
    bodyId: "Biaya survei dan biaya perbaikan yang disetujui dicairkan lewat jalur resmi QRIS dan Virtual Account, dengan catatan pencairan yang jelas untuk setiap pesanan selesai.",
  },
];

const TECHNICIAN_TERMS_CLAUSES = [
  {
    title: "1. KTP, Certification & Community Reference Review",
    body: "Every new technician account stays in Pending Verification until ToolMate reviews your KTP photo, optional trade certification, and community recommender contact before activation.",
    titleId: "1. Peninjauan KTP, Sertifikat & Rekomendasi",
    bodyId: "Setiap akun teknisi baru berstatus Menunggu Verifikasi sampai ToolMate meninjau foto KTP, sertifikat keahlian (opsional), dan kontak pemberi rekomendasi sebelum akun diaktifkan.",
  },
  {
    title: "2. 15-Minute Acceptance SLA & 30-Minute Travel Buffer",
    body: "Incoming bookings carry a 15-minute response window. Accepting a job locks your 2-hour arrival slot plus a mandatory 30-minute travel buffer to prevent double-booking.",
    titleId: "2. Batas Respons 15 Menit & Jeda Perjalanan 30 Menit",
    bodyId: "Pesanan masuk punya batas respons 15 menit. Begitu Anda menerima tugas, jadwal kedatangan 2 jam dikunci beserta jeda perjalanan wajib 30 menit agar tidak ada jadwal bentrok.",
  },
  {
    title: "3. Transparent Itemized On-Site Quotes",
    body: "After on-site inspection, you must submit clear parts and labor line items. When the homeowner approves the quote, the Rp 35,000 inspection fee is automatically credited toward the final repair total.",
    titleId: "3. Penawaran Rinci & Transparan di Lokasi",
    bodyId: "Setelah survei di lokasi, Anda wajib mengirim rincian suku cadang dan jasa yang jelas. Saat pemilik rumah menyetujui penawaran, biaya survei Rp 35.000 otomatis dipotong dari total perbaikan.",
  },
  {
    title: "4. Verified Inspection Report & 48-Hour Completion Window",
    body: "If a homeowner declines a quote, you must upload a photo-backed Verified Inspection Report to release the Rp 35,000 inspection payout. Completed repairs enter a 48-hour homeowner confirmation window.",
    titleId: "4. Laporan Pemeriksaan Terverifikasi & Batas Konfirmasi 48 Jam",
    bodyId: "Jika pemilik rumah menolak penawaran, unggah Laporan Pemeriksaan Terverifikasi lengkap dengan foto agar bayaran survei Rp 35.000 bisa dicairkan. Perbaikan yang selesai menunggu konfirmasi pemilik rumah paling lama 48 jam.",
  },
];

export function getPrivacyEthicsContent(role: UserRole, locale: Locale = "en") {
  const isTech = role === "technician";
  const id = locale === "id";
  return {
    role,
    subtitle: isTech
      ? id
        ? "Verifikasi teknisi, privasi pelanggan, dan aturan pencairan dana"
        : "Technician verification, customer privacy, and payout rules"
      : id
        ? "Cara ToolMate melindungi alamat, foto, dan pembayaran Anda"
        : "How ToolMate protects your address, photos, and payments",
    privacyPillars: isTech
      ? TECHNICIAN_ETHICS_PILLARS
      : HOMEOWNER_ETHICS_PILLARS,
    termsClauses: isTech ? TECHNICIAN_TERMS_CLAUSES : HOMEOWNER_TERMS_CLAUSES,
  };
}

export function PrivacyEthicsModal(props: PrivacyEthicsModalProps) {
  if (!props.open) return null;
  return (
    <PrivacyEthicsModalInner
      key={`${props.role ?? "homeowner"}-${props.defaultTab ?? "privacy"}`}
      {...props}
    />
  );
}

function PrivacyEthicsModalInner({
  role = "homeowner",
  defaultTab = "privacy",
  onClose,
  showAcceptAction = false,
  onAccept,
  consentAt,
  liveGpsActive,
  locationArea,
}: PrivacyEthicsModalProps) {
  const [tab, setTab] = useState<PrivacyEthicsTab>(defaultTab);
  const { tr, locale } = useLanguage();
  const isId = locale === "id";
  const content = getPrivacyEthicsContent(role, locale);

  const formattedConsent = consentAt
    ? formatDateTimeLocale(locale, consentAt, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) || null
    : null;

  return (
    <FloatingBottomSheet
      nativeI18n
      open
      onClose={onClose}
      title={
        role === "technician"
          ? tr("Technician Privacy & Terms", "Privasi & Ketentuan Teknisi")
          : tr("Privacy & Terms", "Privasi & Ketentuan")
      }
      subtitle={content.subtitle}
      ariaLabel={tr(
        "Privacy, Data Ethics & Terms",
        "Privasi, Etika Data & Ketentuan"
      )}
      footer={
        showAcceptAction ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              {tr("Close", "Tutup")}
            </button>
            <button
              type="button"
              onClick={() => {
                onAccept?.();
                onClose();
              }}
              className="h-12 flex-[1.7] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              {tr("Accept & Close", "Setuju & Tutup")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="h-12 w-full rounded-xl bg-[var(--bg-header)] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            {tr("I Understand", "Saya Mengerti")}
          </button>
        )
      }
    >
      <div className="space-y-3 text-left">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
          <button
            type="button"
            onClick={() => setTab("privacy")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
              tab === "privacy"
                ? "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldCheck size={13} strokeWidth={1.75} className="text-[var(--success-fg)]" />
            <span>{tr("Privacy & Data Ethics", "Privasi & Etika Data")}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("terms")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
              tab === "terms"
                ? "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <FileText size={13} strokeWidth={1.75} className="text-[var(--accent-primary)]" />
            <span>{tr("Terms of Service", "Ketentuan Layanan")}</span>
          </button>
        </div>

        {(formattedConsent !== null || typeof liveGpsActive === "boolean") && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--success-fg)]">
                <CheckCircle2 size={13} strokeWidth={1.85} />
                <span>
                  {formattedConsent
                    ? tr(
                        `Consent recorded · ${formattedConsent}`,
                        `Persetujuan tercatat · ${formattedConsent}`
                      )
                    : tr(
                        "Pending consent confirmation",
                        "Menunggu konfirmasi persetujuan"
                      )}
                </span>
              </span>
              {typeof liveGpsActive === "boolean" && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                    liveGpsActive
                      ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                  }`}
                >
                  <LocateFixed size={11} strokeWidth={1.75} />
                  <span>
                    {liveGpsActive
                      ? tr("Live GPS Active", "GPS Langsung Aktif")
                      : tr("Manual Area", "Area Manual")}
                  </span>
                </span>
              )}
            </div>
            {locationArea && (
              <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                {tr("Active service area:", "Area layanan aktif:")} {locationArea}
              </div>
            )}
          </div>
        )}

        {tab === "privacy"
          ? content.privacyPillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="flex items-center gap-2 font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--accent-primary)]">
                      <Icon size={13} strokeWidth={1.75} />
                    </span>
                    <span>{isId ? item.titleId : item.title}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                    {isId ? item.bodyId : item.body}
                  </p>
                </div>
              );
            })
          : content.termsClauses.map((clause) => (
              <div
                key={clause.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
              >
                <div className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                  {isId ? clause.titleId : clause.title}
                </div>
                <p className="mt-1 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                  {isId ? clause.bodyId : clause.body}
                </p>
              </div>
            ))}
      </div>
    </FloatingBottomSheet>
  );
}
