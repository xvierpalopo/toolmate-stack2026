"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Moon,
  Phone,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sun,
  UserCheck,
  Wallet,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { UserAvatar } from "@/components/UserAvatar";
import { useTheme } from "@/components/ThemeProvider";
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import {
  AdminProfileModal,
  type AdminProfileSession,
} from "@/components/AdminProfileModal";
import { DynamicKtpSpecimenCard } from "@/components/DynamicKtpSpecimenCard";
import { DynamicCertSpecimenCard } from "@/components/DynamicCertSpecimenCard";
import { AdminTechPerformancePanel } from "@/components/AdminTechPerformancePanel";
import { isRealUploadedKtpUrl } from "@/lib/ktpSpecimen";
import { HAZARD_FLAG_CATEGORY_OPTIONS } from "@/lib/consultDefaults";
import { buildSafeWhatsAppUrl, formatIndonesianPhone } from "@/lib/phoneFormat";
import { useLiveSync } from "@/lib/useLiveSync";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, pick, type BilingualText, type Locale } from "@/lib/i18n";
import {
  formatDateTimeLocale,
  formatRupiahLocale,
  localizeComplaint,
  localizeCertification,
  localizeExperience,
  localizeHazardCategory,
  localizeMessage,
  localizeSpecialty,
  localizeStageName,
  resolveText,
} from "@/lib/demoLocalization";
import type {
  AdminDisputeItem,
  AdminTechnicianItem,
} from "@/lib/adminDemoStore";
import type {
  AdminOrderItem,
  AdminOrderStatusBucket,
} from "@/app/api/admin/orders/route";

type AdminTab = "technicians" | "disputes" | "transactions" | "orders";
type OrderFilter = "ongoing" | "completed" | "cancelled_refunded" | "disputed" | "all";
type TechFilter = "pending" | "verified" | "rejected" | "all";
type DisputeFilter = "active" | "resolved" | "all";
type DisputeStageFilter = "all" | "quote" | "handover" | "completion";
type DisputeChatTab = "order" | "support_homeowner" | "support_technician";
type TxFilter = "all" | "held" | "paid_out" | "disputed" | "refunded";

interface AdminTechnicianRow extends AdminTechnicianItem {
  revoked_reason?: string | null;
  reviewed_by?: { name: string; email: string } | null;
  reviewed_at?: string | null;
}

interface DisputeChatItem {
  id: string;
  booking_id: string;
  channel?: DisputeChatTab;
  sender_role: "homeowner" | "technician" | "admin" | "system";
  sender_name: string;
  sender_email?: string | null;
  message: string;
  content?: string;
  photo_url?: string | null;
  image_url?: string | null;
  created_at: string;
}

interface AdminDisputeRow extends Omit<AdminDisputeItem, "order_chat" | "homeowner"> {
  dispute_origin?: "quote" | "handover" | "completion";
  homeowner: AdminDisputeItem["homeowner"] & {
    avatar_url?: string | null;
  };
  order_chat: DisputeChatItem[];
}

interface AdminHazardFlagItem {
  id: string;
  flag_type: "ai_false_negative" | "homeowner_override";
  label: "AI False Negative Flag" | "Homeowner Safety Override";
  source: "technician_booking" | "technician_consult" | "homeowner_override";
  order_code: string;
  booking_id?: string | null;
  request_id?: string | null;
  category: string;
  note: string;
  flagged_by_name: string;
  flagged_at: string;
  issue_summary: string;
  homeowner_name: string;
}

interface AdminTxRow {
  id: string;
  booking_id: string;
  order_code: string;
  created_at: string;
  homeowner_name: string;
  technician_name: string;
  stage_key: string;
  stage_label: string;
  payment_method: string;
  amount: number;
  consult_credit_applied?: boolean;
  escrow_context?: string;
  status_key: string;
  status_label: string;
}

interface AdminKpis {
  pending_verifications: number;
  active_disputes: number;
  held_in_escrow_idr: number;
}

function formatRp(locale: Locale, amount: number): string {
  return formatRupiahLocale(locale, Math.max(0, Math.round(amount)));
}

function formatShortDate(locale: Locale, iso: string): string {
  return (
    formatDateTimeLocale(locale, iso, {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) || "—"
  );
}

function formatTechStatusLabel(
  locale: Locale,
  status: AdminTechnicianItem["verification_status"]
): string {
  if (status === "APPROVED") return pick(locale, "Verified", "Terverifikasi");
  if (status === "REJECTED") return pick(locale, "Rejected", "Ditolak");
  return pick(locale, "Pending Review", "Menunggu Tinjauan");
}

function formatDisputeStatusLabel(locale: Locale, status: string): string {
  if (status === "DISPUTED")
    return pick(locale, "Disputed · Action Needed", "Ada Kendala · Perlu Tindakan");
  if (status === "UNDER_CS_REVIEW")
    return pick(locale, "Under Support Review", "Ditinjau Tim Bantuan");
  if (status === "COMPLETED")
    return pick(locale, "Resolved · Paid to Technician", "Selesai · Dibayar ke Teknisi");
  if (status === "HANDOVER_COMPLETED") {
    return pick(
      locale,
      "Resolved · Inspection Paid to Technician",
      "Selesai · Biaya Survei Dibayar ke Teknisi"
    );
  }
  if (status === "REFUNDED" || status === "CANCELLED") {
    return pick(
      locale,
      "Resolved · Refunded to Homeowner",
      "Selesai · Dana Kembali ke Pemilik Rumah"
    );
  }
  return pick(locale, "Under Review", "Sedang Ditinjau");
}

function formatOriginLabel(locale: Locale, origin?: string): string {
  if (origin === "quote") return pick(locale, "Quote", "Penawaran");
  if (origin === "handover")
    return pick(locale, "Inspection Handover", "Laporan Pemeriksaan");
  return pick(locale, "Completion", "Penyelesaian");
}

function formatHazardCategory(locale: Locale, category: string): string {
  const opt = HAZARD_FLAG_CATEGORY_OPTIONS.find((o) => o.value === category);
  if (opt) return localizeHazardCategory(locale, opt.value, opt.label);
  const trade = category.toLowerCase();
  if (trade === "ac") return "AC";
  if (trade === "plumbing") return pick(locale, "Plumbing", "Pipa & Air");
  if (trade === "electrical") return pick(locale, "Electrical", "Kelistrikan");
  return localizeMessage(locale, category);
}

function formatHazardFlagLabel(
  locale: Locale,
  flagType: AdminHazardFlagItem["flag_type"]
): string {
  return flagType === "ai_false_negative"
    ? pick(locale, "Missed Hazard · Technician Flag", "Bahaya Terlewat · Ditandai Teknisi")
    : pick(locale, "Homeowner Safety Flag", "Tanda Bahaya dari Pemilik Rumah");
}

function formatTxStageLabel(locale: Locale, tx: AdminTxRow): string {
  if (tx.stage_key === "INSPECTION_FEE")
    return pick(locale, "Inspection Fee", "Biaya Survei");
  if (tx.stage_key === "ONLINE_CONSULT")
    return pick(locale, "Online Tech Consultant", "Konsultan Teknis Online");
  if (tx.stage_key === "REPAIR_BALANCE" || tx.stage_key === "REPAIR_PAYMENT")
    return pick(locale, "Repair Balance", "Sisa Biaya Perbaikan");
  return localizeStageName(locale, tx.stage_label);
}

function formatTxStatusLabel(locale: Locale, tx: AdminTxRow): string {
  if (tx.escrow_context === "support_mediation") {
    return pick(
      locale,
      "Held in Escrow · Support Mediation",
      "Dana Ditahan · Mediasi Tim Bantuan"
    );
  }
  if (tx.escrow_context === "mediation") {
    return pick(locale, "Held in Escrow · Mediation", "Dana Ditahan · Mediasi");
  }
  if (tx.escrow_context === "hold_48h") {
    return pick(
      locale,
      "Held in Escrow · 48h Hold",
      "Dana Ditahan · Masa Tahan 48 Jam"
    );
  }
  switch (tx.status_key) {
    case "PENDING":
      return pick(locale, "Awaiting Payment", "Menunggu Pembayaran");
    case "HELD_IN_ESCROW":
      return pick(locale, "Held in Escrow", "Dana Ditahan di Escrow");
    case "PAID_OUT":
      return tx.stage_key === "ONLINE_CONSULT"
        ? pick(locale, "Paid", "Lunas")
        : pick(locale, "Paid Out", "Dana Dicairkan");
    case "DISPUTED":
      return pick(locale, "Held in Escrow · Mediation", "Dana Ditahan · Mediasi");
    case "REFUNDED":
      return pick(locale, "Refunded", "Dana Dikembalikan");
    case "EXPIRED":
      return pick(locale, "Expired", "Kedaluwarsa");
    case "FAILED":
      return pick(locale, "Failed", "Gagal");
    default:
      return localizeMessage(locale, tx.status_label);
  }
}

const ORDER_ESCROW_ID: Record<string, string> = {
  "Held in Escrow (Support Mediation)": "Dana Ditahan · Mediasi Tim Bantuan",
  "Held in Escrow (Mediation)": "Dana Ditahan · Mediasi",
  "Held in Escrow (48h Hold)": "Dana Ditahan · Masa Tahan 48 Jam",
  "Held in Escrow": "Dana Ditahan di Escrow",
  "Released to Technician": "Dana Dicairkan ke Teknisi",
  "Refunded to Homeowner": "Dana Dikembalikan ke Pemilik Rumah",
  "Paid (Consult Credit Eligible)": "Lunas (Bisa Potong Tahap 1)",
  "Awaiting Payment": "Menunggu Pembayaran",
  Cancelled: "Dibatalkan",
};

function formatOrderEscrowLabel(locale: Locale, label: string): string {
  if (locale !== "id") return label;
  return ORDER_ESCROW_ID[label] ?? localizeMessage(locale, label);
}

function formatPaymentMethod(locale: Locale, method: string): string {
  if (method === "Bank VA") return pick(locale, "Bank VA", "Virtual Account Bank");
  return method;
}

const ORDER_STAGE_ID: Record<string, string> = {
  "Waiting for Technician": "Menunggu Teknisi",
  "Technician En Route": "Teknisi Menuju Lokasi",
  "Waiting for Backup Technician": "Menunggu Teknisi Pengganti",
  "Quote Sent": "Penawaran Terkirim",
  "Repair In Progress": "Perbaikan Berjalan",
  "Inspection Report Pending": "Menunggu Laporan Pemeriksaan",
  "Handover Report Review": "Tinjau Laporan Pemeriksaan",
  "Awaiting Homeowner Confirmation": "Menunggu Konfirmasi Pemilik Rumah",
  Completed: "Selesai",
  "Inspection Completed": "Pemeriksaan Selesai",
  "Dispute Under Review": "Kendala Sedang Ditinjau",
  "Under Support Review": "Ditinjau Tim Bantuan",
  Refunded: "Dikembalikan",
  Cancelled: "Dibatalkan",
  "Online Consultation Active": "Konsultasi Online Berjalan",
  "Waiting for Specialist": "Menunggu Teknisi",
  "Awaiting Payment": "Menunggu Pembayaran",
  "Completed Remotely": "Selesai Lewat Online",
  "Escalated to On-Site": "Lanjut ke Kunjungan",
  "Safety Hazard Flagged": "Bahaya Keselamatan Ditandai",
};

function formatOrderStage(locale: Locale, label: string): string {
  if (locale !== "id") return label;
  return ORDER_STAGE_ID[label] ?? localizeStageName(locale, label);
}

function formatOrderService(locale: Locale, order: AdminOrderItem): string {
  return order.service_type === "online_consult"
    ? pick(locale, "Online Tech Consultant", "Konsultan Teknis Online")
    : pick(locale, "On-Site Verified Pro", "Teknisi Kunjungan Terverifikasi");
}

function formatOrderCategory(locale: Locale, order: AdminOrderItem): string {
  if (order.trade_category === "plumbing")
    return pick(locale, "Plumbing", "Pipa & Air");
  if (order.trade_category === "electrical")
    return pick(locale, "Electrical", "Kelistrikan");
  return pick(locale, "AC Repair", "Servis AC");
}

const HAZARD_NOTE_ID: Record<string, string> = {
  "Technician flagged an unpredicted safety hazard on site.":
    "Teknisi menemukan bahaya keselamatan di lokasi yang tidak terdeteksi sebelumnya.",
  "Homeowner manually flagged a safety hazard.":
    "Pemilik rumah menandai bahaya keselamatan secara manual.",
};

function formatHazardNote(locale: Locale, note: string): string {
  if (locale !== "id") return note;
  return HAZARD_NOTE_ID[note.trim()] ?? localizeMessage(locale, note);
}

function extractCityFromArea(area: string): string {
  const parts = area
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Other";
}

function resolveHomeownerAvatar(
  name: string,
  explicitUrl?: string | null
): string | null {
  if (explicitUrl && explicitUrl.trim()) return explicitUrl.trim();
  if (name.toLowerCase().includes("rani")) {
    return "/assets/avatars/user-rani.webp";
  }
  return null;
}

function isTerminalDisputeStatus(status: string): boolean {
  return (
    status === "REFUNDED" ||
    status === "COMPLETED" ||
    status === "HANDOVER_COMPLETED" ||
    status === "CANCELLED"
  );
}

const ADMIN_LAYOUT_STYLE = `
  html { scrollbar-gutter: stable; }
  [data-testid="admin-desktop-shell"] > div { max-width: 100% !important; }
`;

export default function AdminDashboardPage() {
  const { theme, toggleTheme } = useTheme();
  const { t, tr, locale } = useLanguage();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminProfileSession | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | BilingualText | null>(
    null
  );
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("technicians");
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string | BilingualText;
  } | null>(null);

  // KPIs
  const [kpis, setKpis] = useState<AdminKpis>({
    pending_verifications: 0,
    active_disputes: 0,
    held_in_escrow_idr: 0,
  });

  // Full datasets (filtered 0ms client-side)
  const [allTechnicians, setAllTechnicians] = useState<AdminTechnicianRow[]>([]);
  const [allDisputes, setAllDisputes] = useState<AdminDisputeRow[]>([]);
  const [hazardFlags, setHazardFlags] = useState<AdminHazardFlagItem[]>([]);
  const [allTransactions, setAllTransactions] = useState<AdminTxRow[]>([]);
  const [allOrders, setAllOrders] = useState<AdminOrderItem[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] =
    useState<OrderFilter>("ongoing");
  const [orderCategoryFilter, setOrderCategoryFilter] = useState<string>("all");
  const [orderServiceFilter, setOrderServiceFilter] = useState<string>("all");
  const [orderSearch, setOrderSearch] = useState("");

  // Tab 1: Technicians filters & actions
  const [techFilter, setTechFilter] = useState<TechFilter>("pending");
  const [techSearch, setTechSearch] = useState("");
  const [techCategoryFilter, setTechCategoryFilter] = useState<string>("all");
  const [techCityFilter, setTechCityFilter] = useState<string>("all");
  const [selectedTechId, setSelectedTechId] = useState<string | null>(null);
  const [rejectFormOpen, setRejectFormOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [revokeFormOpen, setRevokeFormOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [actingTech, setActingTech] = useState(false);
  const [ktpZoomOpen, setKtpZoomOpen] = useState(false);
  const [docLightbox, setDocLightbox] = useState<{
    title: BilingualText;
    url?: string | null;
    kind: "image" | "cert_specimen";
  } | null>(null);

  // Tab 2: Disputes filters & 3-channel chat
  const [disputeFilter, setDisputeFilter] = useState<DisputeFilter>("active");
  const [disputeSearch, setDisputeSearch] = useState("");
  const [disputeStageFilter, setDisputeStageFilter] =
    useState<DisputeStageFilter>("all");
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(
    null
  );
  const [activeChatTab, setActiveChatTab] = useState<DisputeChatTab>("order");
  const [mediationNote, setMediationNote] = useState("");
  const [resolutionReason, setResolutionReason] = useState("");
  const [actingDispute, setActingDispute] = useState<string | null>(null);

  // Tab 3: Transactions filters
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [txSearch, setTxSearch] = useState("");

  const showNotice = useCallback(
    (type: "ok" | "err", text: string | BilingualText) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
    },
    []
  );

  const loadAllAdminData = useCallback(
    async (opts?: { manual?: boolean; silent?: boolean }) => {
      if (opts?.silent && typeof document !== "undefined") {
        const activeTag = document.activeElement?.tagName;
        if (
          activeTag === "INPUT" ||
          activeTag === "TEXTAREA" ||
          activeTag === "SELECT"
        ) {
          return;
        }
      }
      if (opts?.manual) {
        setIsManualRefreshing(true);
      }

      try {
        const [techRes, dispRes, txRes, ordersRes] = await Promise.all([
          fetch("/api/admin/technicians?status=all", { cache: "no-store" }),
          fetch("/api/admin/disputes?filter=all", { cache: "no-store" }),
          fetch("/api/admin/transactions?status=all", { cache: "no-store" }),
          fetch("/api/admin/orders?status=all", { cache: "no-store" }),
        ]);

        if (
          techRes.status === 401 ||
          dispRes.status === 401 ||
          txRes.status === 401 ||
          ordersRes.status === 401
        ) {
          setAuthenticated(false);
          return;
        }

        const [techJson, dispJson, txJson, ordersJson] = await Promise.all([
          techRes.json().catch(() => null),
          dispRes.json().catch(() => null),
          txRes.json().catch(() => null),
          ordersRes.json().catch(() => null),
        ]);

        if (techJson?.ok && techJson.data) {
          setAllTechnicians(
            (techJson.data.technicians ?? []) as AdminTechnicianRow[]
          );
        }

        if (dispJson?.ok && dispJson.data) {
          setAllDisputes((dispJson.data.disputes ?? []) as AdminDisputeRow[]);
          setHazardFlags(
            (dispJson.data.hazard_flags ?? []) as AdminHazardFlagItem[]
          );
        }

        if (txJson?.ok && txJson.data) {
          setAllTransactions((txJson.data.transactions ?? []) as AdminTxRow[]);
          if (txJson.data.kpis) setKpis(txJson.data.kpis as AdminKpis);
        }

        if (ordersJson?.ok && ordersJson.data) {
          setAllOrders((ordersJson.data.orders ?? []) as AdminOrderItem[]);
        }
        setInitialLoaded(true);
      } finally {
        if (opts?.manual) {
          setIsManualRefreshing(false);
        }
      }
    },
    []
  );

  // Check server-side admin session on mount
  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const isAuthed = Boolean(json?.data?.authenticated);
        setAdminUser(
          isAuthed && json?.data?.admin
            ? (json.data.admin as AdminProfileSession)
            : null
        );
        setAuthenticated(isAuthed);
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadAllAdminData();
    });
    return () => {
      cancelled = true;
    };
  }, [authenticated, loadAllAdminData]);

  // Silent 9s live sync (pauses when modal/form open or action in progress)
  const liveSyncEnabled =
    authenticated &&
    !profileModalOpen &&
    !ktpZoomOpen &&
    !docLightbox &&
    !rejectFormOpen &&
    !revokeFormOpen &&
    !actingTech &&
    actingDispute === null;

  useLiveSync({
    onSync: () => loadAllAdminData({ silent: true }),
    enabled: liveSyncEnabled,
    intervalMs: 9000,
  });

  // Client-side 0ms counts & filtered lists
  const techCounts = useMemo(
    () => ({
      pending: allTechnicians.filter(
        (t) => t.verification_status === "PENDING_REVIEW"
      ).length,
      verified: allTechnicians.filter(
        (t) => t.verification_status === "APPROVED"
      ).length,
      rejected: allTechnicians.filter(
        (t) => t.verification_status === "REJECTED"
      ).length,
      all: allTechnicians.length,
    }),
    [allTechnicians]
  );

  const techCities = useMemo(() => {
    const set = new Set<string>();
    for (const t of allTechnicians) {
      set.add(extractCityFromArea(t.area));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allTechnicians]);

  const filteredTechnicians = useMemo(() => {
    const q = techSearch.trim().toLowerCase();
    return allTechnicians.filter((t) => {
      if (techFilter === "pending" && t.verification_status !== "PENDING_REVIEW")
        return false;
      if (techFilter === "verified" && t.verification_status !== "APPROVED")
        return false;
      if (techFilter === "rejected" && t.verification_status !== "REJECTED")
        return false;
      if (
        techCategoryFilter !== "all" &&
        t.trade_category !== techCategoryFilter
      ) {
        return false;
      }
      if (
        techCityFilter !== "all" &&
        extractCityFromArea(t.area) !== techCityFilter
      ) {
        return false;
      }
      if (q) {
        const formattedPhone = formatIndonesianPhone(t.phone);
        const rawDigits = (t.phone || "").replace(/\D/g, "");
        const hay =
          `${t.full_name} ${t.phone || ""} ${formattedPhone} ${rawDigits} ${t.email} ${t.area} ${t.specialty} ${t.certification}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allTechnicians,
    techFilter,
    techCategoryFilter,
    techCityFilter,
    techSearch,
  ]);

  const disputeCounts = useMemo(() => {
    const isActive = (d: AdminDisputeRow) =>
      d.status === "DISPUTED" || d.status === "UNDER_CS_REVIEW";
    return {
      active: allDisputes.filter(isActive).length,
      resolved: allDisputes.filter((d) => !isActive(d)).length,
      all: allDisputes.length,
    };
  }, [allDisputes]);

  const filteredDisputes = useMemo(() => {
    const q = disputeSearch.trim().toLowerCase();
    const isActive = (d: AdminDisputeRow) =>
      d.status === "DISPUTED" || d.status === "UNDER_CS_REVIEW";
    return allDisputes.filter((d) => {
      if (disputeFilter === "active" && !isActive(d)) return false;
      if (disputeFilter === "resolved" && isActive(d)) return false;
      const origin = d.dispute_origin || d.admin_mediation?.origin || "completion";
      if (disputeStageFilter !== "all" && origin !== disputeStageFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${d.order_code} ${d.homeowner.name} ${d.technician.name} ${d.homeowner.complaint_category} ${d.homeowner.issue_summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allDisputes, disputeFilter, disputeStageFilter, disputeSearch]);

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return allTransactions.filter((row) => {
      if (txFilter === "held" && row.status_key !== "HELD_IN_ESCROW")
        return false;
      if (txFilter === "paid_out" && row.status_key !== "PAID_OUT")
        return false;
      if (txFilter === "disputed" && row.status_key !== "DISPUTED")
        return false;
      if (txFilter === "refunded" && row.status_key !== "REFUNDED")
        return false;
      if (q) {
        const hay =
          `${row.order_code} ${row.homeowner_name} ${row.technician_name} ${row.stage_label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTransactions, txFilter, txSearch]);

  const selectedTech =
    filteredTechnicians.find((t) => t.id === selectedTechId) ||
    filteredTechnicians[0] ||
    null;

  const selectedDispute =
    filteredDisputes.find((d) => d.booking_id === selectedDisputeId) ||
    filteredDisputes[0] ||
    null;

  const disputeChannelMessages = useMemo(() => {
    if (!selectedDispute) {
      return {
        order: [] as DisputeChatItem[],
        support_homeowner: [] as DisputeChatItem[],
        support_technician: [] as DisputeChatItem[],
      };
    }
    const order: DisputeChatItem[] = [];
    const support_homeowner: DisputeChatItem[] = [];
    const support_technician: DisputeChatItem[] = [];
    for (const msg of selectedDispute.order_chat) {
      const ch = msg.channel || "order";
      if (ch === "support_homeowner") support_homeowner.push(msg);
      else if (ch === "support_technician") support_technician.push(msg);
      else order.push(msg);
    }
    return { order, support_homeowner, support_technician };
  }, [selectedDispute]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    if (loggingIn || !emailInput.trim() || !passwordInput) return;
    setLoggingIn(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setAuthError(
          json?.error ||
            bi("Invalid email or password.", "Email atau kata sandi salah.")
        );
        return;
      }
      setPasswordInput("");
      setAdminUser((json?.data?.admin as AdminProfileSession) ?? null);
      setAuthenticated(true);
    } catch {
      setAuthError(
        bi(
          "Connection issue. Please try signing in again.",
          "Koneksi terganggu. Silakan coba masuk lagi."
        )
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => null);
    setAuthenticated(false);
    setAdminUser(null);
    setProfileModalOpen(false);
    setAllTechnicians([]);
    setAllDisputes([]);
    setHazardFlags([]);
    setAllTransactions([]);
    setInitialLoaded(false);
  }

  async function handleTechnicianAction(
    tech: AdminTechnicianRow,
    action: "approve" | "reject" | "revoke"
  ) {
    if (actingTech) return;
    const reasonText =
      action === "reject"
        ? rejectReason.trim()
        : action === "revoke"
          ? revokeReason.trim()
          : "";
    if ((action === "reject" || action === "revoke") && reasonText.length < 5) {
      showNotice(
        "err",
        action === "reject"
          ? bi(
              "Please enter a clear rejection reason (at least 5 characters).",
              "Tulis alasan penolakan yang jelas (minimal 5 karakter)."
            )
          : bi(
              "Please enter a clear revoke reason (at least 5 characters).",
              "Tulis alasan pencabutan yang jelas (minimal 5 karakter)."
            )
      );
      return;
    }
    setActingTech(true);
    try {
      const res = await fetch("/api/admin/technicians", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technician_id: tech.id,
          action,
          ...(reasonText ? { reason: reasonText } : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        showNotice(
          "err",
          json?.error ||
            bi(
              "Could not update technician status.",
              "Status teknisi belum bisa diperbarui."
            )
        );
        return;
      }
      setRejectFormOpen(false);
      setRejectReason("");
      setRevokeFormOpen(false);
      setRevokeReason("");
      showNotice(
        "ok",
        action === "approve"
          ? bi(
              `${tech.full_name} has been approved and verified.`,
              `${tech.full_name} sudah disetujui dan terverifikasi.`
            )
          : action === "revoke"
            ? bi(
                `${tech.full_name}'s verification has been revoked.`,
                `Verifikasi ${tech.full_name} sudah dicabut.`
              )
            : bi(
                `${tech.full_name}'s application was rejected with feedback.`,
                `Pendaftaran ${tech.full_name} ditolak dengan catatan.`
              )
      );
      await loadAllAdminData();
    } finally {
      setActingTech(false);
    }
  }

  async function handleDisputeAction(
    dispute: AdminDisputeRow,
    action: "send_note" | "release_to_technician" | "refund_to_homeowner"
  ) {
    if (actingDispute) return;
    if (action === "send_note" && activeChatTab === "order") {
      return;
    }
    const noteToSend =
      action === "send_note" ? mediationNote.trim() : resolutionReason.trim();
    if (action === "send_note" && noteToSend.length < 3) {
      showNotice(
        "err",
        bi("Enter a message before sending.", "Tulis pesan sebelum mengirim.")
      );
      return;
    }

    setActingDispute(action);
    try {
      const res = await fetch("/api/admin/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: dispute.booking_id,
          action,
          ...(action === "send_note" ? { channel: activeChatTab } : {}),
          ...(noteToSend ? { note: noteToSend } : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        showNotice(
          "err",
          json?.error ||
            bi(
              "Could not process mediation action.",
              "Tindakan mediasi belum bisa diproses."
            )
        );
        return;
      }

      if (action === "send_note") {
        setMediationNote("");
        showNotice(
          "ok",
          activeChatTab === "support_homeowner"
            ? bi(
                `Support message sent to ${dispute.homeowner.name}.`,
                `Pesan tim bantuan terkirim ke ${dispute.homeowner.name}.`
              )
            : bi(
                `Support message sent to ${dispute.technician.name}.`,
                `Pesan tim bantuan terkirim ke ${dispute.technician.name}.`
              )
        );
      } else if (action === "release_to_technician") {
        setResolutionReason("");
        showNotice(
          "ok",
          bi(
            `${dispute.order_code} resolved: escrow released to ${dispute.technician.name}.`,
            `${dispute.order_code} selesai: dana ditahan dicairkan ke ${dispute.technician.name}.`
          )
        );
      } else {
        setResolutionReason("");
        showNotice(
          "ok",
          bi(
            `${dispute.order_code} resolved: escrow refunded to ${dispute.homeowner.name}.`,
            `${dispute.order_code} selesai: dana ditahan dikembalikan ke ${dispute.homeowner.name}.`
          )
        );
      }
      await loadAllAdminData();
    } finally {
      setActingDispute(null);
    }
  }

  if (checkingAuth) {
    return (
      <div
        data-i18n-native="true"
        className="flex min-h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] px-4 [scrollbar-gutter:stable]"
      >
        <style>{ADMIN_LAYOUT_STYLE}</style>
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4 text-[13px] font-bold text-[var(--text-primary)]">
          <Loader2
            size={16}
            className="animate-spin text-[var(--accent-primary)]"
          />
          <span>{tr("Checking staff session...", "Memeriksa sesi staf...")}</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div
        data-testid="admin-login-gate"
        data-i18n-native="true"
        className="flex min-h-dvh w-full flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 [scrollbar-gutter:stable]"
      >
        <style>{ADMIN_LAYOUT_STYLE}</style>
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-sm">
          <div className="flex items-center justify-between bg-[var(--bg-header)] px-5 py-4 text-white">
            <LogoLockup variant="dark" size="sm" />
            <div className="flex items-center gap-2">
              <LanguageTogglePill variant="dark" />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={tr("Toggle color theme", "Ganti tema warna")}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
              >
                {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4 p-5 text-left">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                <Lock size={18} strokeWidth={2} />
              </span>
              <div>
                <h1 className="font-display text-[19px] font-extrabold text-[var(--text-primary)]">
                  {tr("ToolMate Admin Console", "Konsol Admin ToolMate")}
                </h1>
                <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                  {tr(
                    "Sign in with your authorized staff email and password to manage technician verifications, dispute mediation, and escrow.",
                    "Masuk dengan email dan kata sandi staf untuk mengelola verifikasi teknisi, mediasi kendala, dan dana yang ditahan."
                  )}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-email-input"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                {tr("Staff Email", "Email Staf")}
              </label>
              <div className="relative mt-1.5">
                <Mail
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="admin-email-input"
                  data-testid="admin-email-input"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="staff@toolmate.id"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                {tr("Password", "Kata Sandi")}
              </label>
              <div className="relative mt-1.5">
                <Lock
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="admin-password-input"
                  data-testid="admin-password-input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder={tr("Enter your password", "Masukkan kata sandi")}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? tr("Hide password", "Sembunyikan kata sandi")
                      : tr("Show password", "Tampilkan kata sandi")
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  {showPassword ? (
                    <EyeOff size={16} strokeWidth={1.75} />
                  ) : (
                    <Eye size={16} strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                data-testid="admin-login-error"
                className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] font-semibold text-[var(--danger-title)]"
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>{resolveText(locale, authError)}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="admin-login-submit"
              disabled={loggingIn || !emailInput.trim() || !passwordInput}
              className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {loggingIn ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>{tr("Signing in...", "Sedang masuk...")}</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={16} strokeWidth={2} />
                  <span>{tr("Sign In", "Masuk")}</span>
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-[var(--text-secondary)]">
              {tr(
                "Restricted to authorized ToolMate staff.",
                "Khusus staf ToolMate yang berwenang."
              )}
            </p>
          </form>
        </div>
      </div>
    );
  }

  const activeChannelMessages = disputeChannelMessages[activeChatTab];
  const selectedTechHasRealKtp = isRealUploadedKtpUrl(
    selectedTech?.ktp_photo_url
  );
  const selectedTechPhoneFormatted = formatIndonesianPhone(selectedTech?.phone);
  const selectedRecommenderPhoneFormatted = formatIndonesianPhone(
    selectedTech?.recommender_phone
  );
  const selectedTechPhoneWa = buildSafeWhatsAppUrl(selectedTech?.phone, {
    isDemoSample: selectedTech?.is_demo_sample,
    email: selectedTech?.email,
  });
  const selectedRecommenderWa = buildSafeWhatsAppUrl(
    selectedTech?.recommender_phone,
    {
      isDemoSample: selectedTech?.is_demo_sample,
      email: selectedTech?.email,
    }
  );

  return (
    <div
      data-testid="admin-dashboard"
      data-i18n-native="true"
      className="flex min-h-dvh w-full flex-col bg-[var(--bg-canvas)] pb-12 [scrollbar-gutter:stable]"
    >
      <style>{ADMIN_LAYOUT_STYLE}</style>

      {/* Full-Bleed Top Admin Header */}
      <header className="w-full border-b border-[var(--border-subtle)] bg-[var(--bg-header)] text-white">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <LogoLockup variant="dark" size="sm" />
            <div className="hidden h-5 w-px bg-white/20 sm:block" />
            <div className="text-left">
              <h1 className="font-display text-[16px] font-extrabold leading-tight text-white">
                {tr("Operations & Mediation Panel", "Panel Operasional & Mediasi")}
              </h1>
              <p className="text-[11px] text-white/75">
                {tr(
                  "Technician Verification · Dispute Mediation · Escrow Monitor",
                  "Verifikasi Teknisi · Mediasi Kendala · Pantauan Dana Ditahan"
                )}
              </p>
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <LanguageTogglePill variant="dark" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={tr("Toggle color theme", "Ganti tema warna")}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              disabled={isManualRefreshing}
              onClick={() => void loadAllAdminData({ manual: true })}
              aria-label={tr("Refresh admin data", "Muat ulang data admin")}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-[12px] font-bold text-white hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                className={isManualRefreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">{tr("Refresh", "Muat Ulang")}</span>
            </button>

            {adminUser && (
              <button
                type="button"
                data-testid="admin-profile-trigger"
                onClick={() => setProfileModalOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/10 pr-3 pl-1.5 text-left text-white transition-colors hover:bg-white/20"
              >
                <UserAvatar
                  src={adminUser.avatar_url}
                  name={adminUser.name}
                  size="xs"
                  tone="accent"
                  className="!h-7 !w-7 !rounded-lg !border-white/20 !text-[10.5px]"
                />
                <span className="hidden max-w-[140px] truncate text-[12px] font-bold sm:inline">
                  {adminUser.name}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="admin-signout-btn"
              onClick={() => void handleAdminLogout()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-[12px] font-bold text-white hover:opacity-95"
            >
              <LogOut size={13} strokeWidth={2} />
              <span className="hidden sm:inline">{tr("Sign Out", "Keluar")}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 pt-5 sm:px-6 lg:px-8">
        {banner && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left text-[12.5px] font-semibold ${
              banner.type === "err"
                ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-title)]"
                : "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
            }`}
          >
            {banner.type === "err" ? (
              <AlertTriangle size={15} className="shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0" />
            )}
            <span>{resolveText(locale, banner.text)}</span>
          </div>
        )}

        {/* 4 Live KPI Cards */}
        <section
          data-testid="admin-kpi-strip"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                {tr("Ongoing Orders", "Pesanan Berjalan")}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                <ClipboardList size={15} strokeWidth={2} />
              </span>
            </div>
            <div
              data-testid="kpi-ongoing-orders"
              className="mt-2 font-display text-[26px] font-extrabold leading-none text-[var(--text-primary)]"
            >
              {allOrders.filter((o) => o.status_bucket === "ongoing").length}
            </div>
            <p className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
              {tr(
                "Active online consults & on-site visits",
                "Konsultasi online & kunjungan yang sedang berjalan"
              )}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                {tr("Pending Verifications", "Menunggu Verifikasi")}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--warning-bg)] text-[var(--warning-fg)]">
                <UserCheck size={15} strokeWidth={2} />
              </span>
            </div>
            <div
              data-testid="kpi-pending-verifications"
              className="mt-2 font-display text-[26px] font-extrabold leading-none text-[var(--text-primary)]"
            >
              {kpis.pending_verifications}
            </div>
            <p className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
              {tr(
                "Applicants awaiting ID, skill & reference vetting",
                "Pendaftar menunggu cek identitas, keahlian & pemberi rekomendasi"
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                {tr("Active Disputes", "Kendala Aktif")}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--danger-bg)] text-[var(--danger-fg)]">
                <Scale size={15} strokeWidth={2} />
              </span>
            </div>
            <div
              data-testid="kpi-active-disputes"
              className="mt-2 font-display text-[26px] font-extrabold leading-none text-[var(--text-primary)]"
            >
              {kpis.active_disputes}
            </div>
            <p className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
              {tr("Orders paused for Admin mediation", "Pesanan dijeda untuk mediasi Admin")}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                {tr("Held in Escrow", "Dana Ditahan")}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
                <Wallet size={15} strokeWidth={2} />
              </span>
            </div>
            <div
              data-testid="kpi-held-escrow"
              className="mt-2 font-display text-[26px] font-extrabold leading-none text-[var(--text-primary)]"
            >
              {formatRp(locale, kpis.held_in_escrow_idr)}
            </div>
            <p className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
              {tr("Protected Stage 1 & Stage 2 funds", "Dana Tahap 1 & Tahap 2 yang dilindungi")}
            </p>
          </div>
        </section>

        {/* 4 Core Tab Navigation */}
        <nav
          aria-label={tr("Admin sections", "Bagian admin")}
          className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {(
            [
              {
                id: "technicians" as const,
                label: tr("Technician Verification", "Verifikasi Teknisi"),
                badge: techCounts.pending,
              },
              {
                id: "orders" as const,
                label: tr("Orders & History", "Pesanan & Riwayat"),
                badge: allOrders.filter((o) => o.status_bucket === "ongoing").length,
              },
              {
                id: "disputes" as const,
                label: tr("Dispute & Mediation", "Kendala & Mediasi"),
                badge: disputeCounts.active,
              },
              {
                id: "transactions" as const,
                label: tr("Escrow & Transactions", "Dana Ditahan & Transaksi"),
                badge: allTransactions.length,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`admin-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl px-3 font-display text-[13px] font-bold transition-colors ${
                  active
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: TECHNICIAN VERIFICATION QUEUE */}
        {activeTab === "technicians" && (
          <section data-testid="admin-panel-technicians" className="space-y-4">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: "pending" as const,
                      label: tr(
                        `Pending Review (${techCounts.pending})`,
                        `Menunggu Tinjauan (${techCounts.pending})`
                      ),
                    },
                    {
                      id: "verified" as const,
                      label: tr(
                        `Verified (${techCounts.verified})`,
                        `Terverifikasi (${techCounts.verified})`
                      ),
                    },
                    {
                      id: "rejected" as const,
                      label: tr(
                        `Rejected (${techCounts.rejected})`,
                        `Ditolak (${techCounts.rejected})`
                      ),
                    },
                    {
                      id: "all" as const,
                      label: tr(`All (${techCounts.all})`, `Semua (${techCounts.all})`),
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`tech-filter-${f.id}`}
                    onClick={() => setTechFilter(f.id)}
                    className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                      techFilter === f.id
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
                  <Search
                    size={14}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-secondary)]"
                  />
                  <input
                    type="text"
                    data-testid="admin-tech-search"
                    placeholder={tr("Search name, phone, area...", "Cari nama, nomor HP, area...")}
                    value={techSearch}
                    onChange={(e) => setTechSearch(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <select
                  aria-label={tr("Filter by trade category", "Saring menurut keahlian")}
                  value={techCategoryFilter}
                  onChange={(e) => setTechCategoryFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="all">{tr("All Categories", "Semua Keahlian")}</option>
                  <option value="ac">AC</option>
                  <option value="plumbing">{t("service.plumbing")}</option>
                  <option value="electrical">{t("service.electrical")}</option>
                </select>

                <select
                  aria-label={tr("Filter by city", "Saring menurut kota")}
                  value={techCityFilter}
                  onChange={(e) => setTechCityFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="all">{tr("All Cities", "Semua Kota")}</option>
                  {techCities.map((city) => (
                    <option key={city} value={city}>
                      {city === "Other" ? tr("Other", "Lainnya") : city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Queue List / Desktop Table */}
              <div className="space-y-2.5 lg:col-span-7">
                {!initialLoaded ? (
                  <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-[13px] font-semibold text-[var(--text-secondary)]">
                    <Loader2
                      size={15}
                      className="animate-spin text-[var(--accent-primary)]"
                    />
                    <span>{tr("Loading technicians...", "Memuat data teknisi...")}</span>
                  </div>
                ) : filteredTechnicians.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                    <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      {tr("No matching technicians", "Teknisi tidak ditemukan")}
                    </p>
                    <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                      {tr(
                        "Try clearing your search or switching the status filter.",
                        "Coba hapus pencarian atau ganti saringan status."
                      )}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Full Table */}
                    <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] lg:block">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                          <tr>
                            <th className="px-4 py-3">{tr("Applicant", "Pendaftar")}</th>
                            <th className="px-3 py-3">{tr("Trade & Cert", "Keahlian & Sertifikat")}</th>
                            <th className="px-3 py-3">{tr("Base & Radius", "Area & Jangkauan")}</th>
                            <th className="px-3 py-3">{tr("Status", "Status")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-divider)]">
                          {filteredTechnicians.map((tech) => {
                            const selected = selectedTech?.id === tech.id;
                            return (
                              <tr
                                key={tech.id}
                                onClick={() => {
                                  setSelectedTechId(tech.id);
                                  setRejectFormOpen(false);
                                  setRevokeFormOpen(false);
                                }}
                                className={`cursor-pointer transition-colors ${
                                  selected
                                    ? "bg-[var(--accent-tint)]/60"
                                    : "hover:bg-[var(--bg-subtle)]"
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <UserAvatar
                                      src={tech.avatar_url}
                                      name={tech.full_name}
                                      size="sm"
                                      tone="dark"
                                    />
                                    <div className="min-w-0">
                                      <div className="truncate font-bold text-[var(--text-primary)]">
                                        {tech.full_name}
                                      </div>
                                      <div className="truncate text-[11px] text-[var(--text-secondary)]">
                                        {formatIndonesianPhone(tech.phone) ||
                                          tech.email}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-3">
                                  <div className="font-semibold text-[var(--text-primary)]">
                                    {localizeSpecialty(locale, tech.specialty)}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-secondary)]">
                                    {localizeExperience(locale, tech.experience_years)} ·{" "}
                                    {localizeCertification(locale, tech.certification)}
                                  </div>
                                </td>
                                <td className="px-3 py-3">
                                  <div className="font-semibold text-[var(--text-primary)]">
                                    {tech.area}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-secondary)]">
                                    {t("profile.coverageUpTo", { km: tech.service_radius_km })}
                                  </div>
                                </td>
                                <td className="px-3 py-3">
                                  <span
                                    className={`inline-flex shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                                      tech.verification_status === "APPROVED"
                                        ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                        : tech.verification_status === "REJECTED"
                                          ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                          : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                                    }`}
                                  >
                                    {formatTechStatusLabel(locale, tech.verification_status
                                    )}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="space-y-2.5 lg:hidden">
                      {filteredTechnicians.map((tech) => {
                        const selected = selectedTech?.id === tech.id;
                        return (
                          <button
                            key={tech.id}
                            type="button"
                            onClick={() => {
                              setSelectedTechId(tech.id);
                              setRejectFormOpen(false);
                              setRevokeFormOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-[var(--bg-card)] p-3.5 text-left transition-colors ${
                              selected
                                ? "border-[1.5px] border-[var(--accent-primary)]"
                                : "border-[var(--border-subtle)]"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                src={tech.avatar_url}
                                name={tech.full_name}
                                size="md"
                                tone="dark"
                              />
                              <div className="min-w-0">
                                <div className="truncate font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                                  {tech.full_name}
                                </div>
                                <div className="truncate text-[12px] text-[var(--text-secondary)]">
                                  {localizeSpecialty(locale, tech.specialty)} · {tech.area} (
                                  {tech.service_radius_km} km)
                                </div>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                                tech.verification_status === "APPROVED"
                                  ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                  : tech.verification_status === "REJECTED"
                                    ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                    : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                              }`}
                            >
                              {formatTechStatusLabel(locale, tech.verification_status)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Detail Inspection Panel */}
              <div className="lg:col-span-5">
                {selectedTech ? (
                  <div
                    data-testid="admin-tech-detail-panel"
                    className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left lg:sticky lg:top-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar
                          src={selectedTech.avatar_url}
                          name={selectedTech.full_name}
                          size="lg"
                          tone="dark"
                        />
                        <div className="min-w-0">
                          <h2 className="truncate font-display text-[16px] font-extrabold text-[var(--text-primary)]">
                            {selectedTech.full_name}
                          </h2>
                          <p className="truncate text-[12px] text-[var(--text-secondary)]">
                            {localizeSpecialty(locale, selectedTech.specialty)} ·{" "}
                            {localizeExperience(locale, selectedTech.experience_years)}
                          </p>
                        </div>
                      </div>
                      <span
                        data-testid="admin-tech-detail-status"
                        className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                          selectedTech.verification_status === "APPROVED"
                            ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                            : selectedTech.verification_status === "REJECTED"
                              ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                              : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                        }`}
                      >
                        {formatTechStatusLabel(locale, selectedTech.verification_status
                        )}
                      </span>
                    </div>

                    {/* KTP Preview (Click to Zoom) */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                        <span>
                          {tr(
                            "KTP Identity Check (Legal ID Only)",
                            "Cek Identitas KTP (Hanya KTP Resmi)"
                          )}
                        </span>
                        <button
                          type="button"
                          data-testid="admin-ktp-zoom-btn"
                          onClick={() => setKtpZoomOpen(true)}
                          className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                        >
                          <ZoomIn size={12} />
                          <span>{tr("Inspect Full Size", "Lihat Ukuran Penuh")}</span>
                        </button>
                      </div>
                      {selectedTechHasRealKtp && selectedTech.ktp_photo_url ? (
                        <button
                          type="button"
                          onClick={() => setKtpZoomOpen(true)}
                          aria-label={tr(
                            `Inspect uploaded KTP for ${selectedTech.full_name}`,
                            `Periksa KTP ${selectedTech.full_name}`
                          )}
                          className="relative mt-1.5 block aspect-[1.586/1] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        >
                          <Image
                            src={selectedTech.ktp_photo_url}
                            alt={tr(
                              `KTP photo for ${selectedTech.full_name}`,
                              `Foto KTP ${selectedTech.full_name}`
                            )}
                            fill
                            unoptimized
                            sizes="(max-width: 1024px) 100vw, 480px"
                            className="object-contain"
                          />
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setKtpZoomOpen(true)}
                            aria-label={tr(
                              `Inspect sample KTP for ${selectedTech.full_name}`,
                              `Periksa contoh KTP ${selectedTech.full_name}`
                            )}
                            className="mt-1.5 block w-full rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                          >
                            <DynamicKtpSpecimenCard
                              technicianId={selectedTech.id}
                              fullName={selectedTech.full_name}
                              area={selectedTech.area}
                              experienceYears={selectedTech.experience_years}
                              tradeCategory={selectedTech.trade_category}
                              avatarUrl={selectedTech.avatar_url}
                              variant="compact"
                              showCaption={false}
                            />
                          </button>
                          <p className="mt-1.5 text-[11px] text-[var(--text-subtle)]">
                            {tr(
                              "Sample ID card generated for demo verification review.",
                              "Contoh KTP yang dibuat untuk peninjauan verifikasi demo."
                            )}
                          </p>
                        </>
                      )}
                    </div>

                    {/* Partner Verification Documents & Certification Gallery */}
                    {(() => {
                      const extraDocs: Array<{
                        key: string;
                        title: BilingualText;
                        url: string;
                      }> = [];
                      if (
                        selectedTech.selfie_ktp_url &&
                        isRealUploadedKtpUrl(selectedTech.selfie_ktp_url)
                      ) {
                        extraDocs.push({
                          key: "selfie_ktp",
                          title: bi("Selfie Holding ID Card (Selfie + KTP)", "Swafoto Memegang KTP"),
                          url: selectedTech.selfie_ktp_url,
                        });
                      }
                      if (
                        selectedTech.domicile_doc_url &&
                        isRealUploadedKtpUrl(selectedTech.domicile_doc_url)
                      ) {
                        extraDocs.push({
                          key: "domicile",
                          title: bi("Proof of Residence (Surat Domisili)", "Surat Keterangan Domisili"),
                          url: selectedTech.domicile_doc_url,
                        });
                      }
                      if (
                        selectedTech.skck_doc_url &&
                        isRealUploadedKtpUrl(selectedTech.skck_doc_url)
                      ) {
                        extraDocs.push({
                          key: "skck",
                          title: bi("Police Clearance (SKCK)", "Surat Keterangan Catatan Kepolisian (SKCK)"),
                          url: selectedTech.skck_doc_url,
                        });
                      }
                      if (
                        selectedTech.kk_doc_url &&
                        isRealUploadedKtpUrl(selectedTech.kk_doc_url)
                      ) {
                        extraDocs.push({
                          key: "kk",
                          title: bi("Family Card (KK)", "Kartu Keluarga (KK)"),
                          url: selectedTech.kk_doc_url,
                        });
                      }
                      if (
                        selectedTech.work_tools_url &&
                        isRealUploadedKtpUrl(selectedTech.work_tools_url)
                      ) {
                        extraDocs.push({
                          key: "work_tools",
                          title: bi("Photo with Work Tools", "Foto dengan Alat Kerja"),
                          url: selectedTech.work_tools_url,
                        });
                      }
                      if (
                        selectedTech.portfolio_rating_url &&
                        isRealUploadedKtpUrl(selectedTech.portfolio_rating_url)
                      ) {
                        extraDocs.push({
                          key: "portfolio_rating",
                          title: bi("Work Portfolio / Rating", "Portofolio / Rating Kerja"),
                          url: selectedTech.portfolio_rating_url,
                        });
                      }
                      if (
                        selectedTech.bank_book_url &&
                        isRealUploadedKtpUrl(selectedTech.bank_book_url)
                      ) {
                        extraDocs.push({
                          key: "bank_book",
                          title: bi("Bank Passbook / Savings Book", "Buku Tabungan"),
                          url: selectedTech.bank_book_url,
                        });
                      }

                      const hasRealCertPhoto =
                        Boolean(selectedTech.certification_photo_url) &&
                        isRealUploadedKtpUrl(selectedTech.certification_photo_url);
                      const showDemoCertSpecimen =
                        !hasRealCertPhoto &&
                        Boolean(selectedTech.is_demo_sample) &&
                        selectedTech.certification !== "None";

                      return (
                        <div
                          data-testid="admin-partner-documents-gallery"
                          className="space-y-3"
                        >
                          {extraDocs.length > 0 && (
                            <div>
                              <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                                {tr("Uploaded Verification Documents", "Dokumen Verifikasi Terunggah")}
                              </div>
                              <div className="mt-1.5 grid grid-cols-2 gap-2">
                                {extraDocs.map((doc) => (
                                  <button
                                    key={doc.key}
                                    type="button"
                                    data-testid={`admin-doc-thumb-${doc.key}`}
                                    onClick={() =>
                                      setDocLightbox({
                                        title: doc.title,
                                        url: doc.url,
                                        kind: "image",
                                      })
                                    }
                                    className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-left transition-colors hover:border-[var(--accent-primary)]"
                                  >
                                    <div className="relative aspect-[1.586/1] w-full bg-[var(--bg-subtle)]">
                                      <Image
                                        src={doc.url}
                                        alt={`${resolveText(locale, doc.title)} · ${selectedTech.full_name}`}
                                        fill
                                        unoptimized
                                        sizes="(max-width: 1024px) 50vw, 240px"
                                        className="object-contain"
                                      />
                                    </div>
                                    <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                                      <span className="truncate text-[10.5px] font-bold text-[var(--text-primary)]">
                                        {resolveText(locale, doc.title)}
                                      </span>
                                      <ZoomIn
                                        size={11}
                                        className="shrink-0 text-[var(--accent-primary)]"
                                      />
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Certification Photo / Specimen / Training Status */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                              <span>{tr("Competency & Certification", "Kompetensi & Sertifikasi")}</span>
                              {(hasRealCertPhoto || showDemoCertSpecimen) && (
                                <button
                                  type="button"
                                  data-testid="admin-cert-zoom-btn"
                                  onClick={() =>
                                    setDocLightbox(
                                      hasRealCertPhoto
                                        ? {
                                            title: bi("Professional Certificate Photo", "Foto Sertifikat Keahlian"),
                                            url: selectedTech.certification_photo_url,
                                            kind: "image",
                                          }
                                        : {
                                            title: bi("Professional Certificate (Specimen)", "Sertifikat Keahlian (Contoh)"),
                                            kind: "cert_specimen",
                                          }
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                                >
                                  <ZoomIn size={12} />
                                  <span>{tr("Inspect Full Size", "Lihat Ukuran Penuh")}</span>
                                </button>
                              )}
                            </div>

                            {hasRealCertPhoto && selectedTech.certification_photo_url ? (
                              <button
                                type="button"
                                data-testid="admin-cert-real-photo"
                                onClick={() =>
                                  setDocLightbox({
                                    title: bi("Professional Certificate Photo", "Foto Sertifikat Keahlian"),
                                    url: selectedTech.certification_photo_url,
                                    kind: "image",
                                  })
                                }
                                className="relative mt-1.5 block aspect-[1.42/1] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                              >
                                <Image
                                  src={selectedTech.certification_photo_url}
                                  alt={tr(
                                    `Certificate photo for ${selectedTech.full_name}`,
                                    `Foto sertifikat ${selectedTech.full_name}`
                                  )}
                                  fill
                                  unoptimized
                                  sizes="(max-width: 1024px) 100vw, 480px"
                                  className="object-contain"
                                />
                              </button>
                            ) : selectedTech.open_to_partner_training ? (
                              <div
                                data-testid="admin-partner-training-notice"
                                className="mt-1.5 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2 text-[11.5px] font-semibold text-[var(--warning-title)]"
                              >
                                {tr(
                                  "No certificate uploaded — open to partner training",
                                  "Belum ada sertifikat — bersedia ikut pelatihan mitra"
                                )}
                              </div>
                            ) : showDemoCertSpecimen ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setDocLightbox({
                                    title: bi("Professional Certificate (Specimen)", "Sertifikat Keahlian (Contoh)"),
                                    kind: "cert_specimen",
                                  })
                                }
                                aria-label={tr(
                                  `Inspect sample certificate for ${selectedTech.full_name}`,
                                  `Periksa contoh sertifikat ${selectedTech.full_name}`
                                )}
                                className="mt-1.5 block w-full rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                              >
                                <DynamicCertSpecimenCard
                                  technicianId={selectedTech.id}
                                  fullName={selectedTech.full_name}
                                  certificationLabel={selectedTech.certification}
                                  tradeCategory={selectedTech.trade_category}
                                  variant="compact"
                                />
                              </button>
                            ) : (
                              <p className="mt-1 text-[11.5px] text-[var(--text-subtle)]">
                                {tr("No formal certificate uploaded.", "Belum ada sertifikat resmi.")}
                              </p>
                            )}
                          </div>

                          {/* Payout Account Info (Staff Only) */}
                          {(selectedTech.payout_bank_name ||
                            selectedTech.payout_account_number ||
                            selectedTech.payout_account_holder) && (
                            <div
                              data-testid="admin-payout-account-box"
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-[12px]"
                            >
                              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                                <Landmark
                                  size={12}
                                  className="text-[var(--accent-primary)]"
                                />
                                <span>{tr("Payout Account (Staff Only)", "Rekening Pencairan (Khusus Staf)")}</span>
                              </div>
                              <div className="mt-1 font-bold text-[var(--text-primary)]">
                                {selectedTech.payout_bank_name || "Bank"} ·{" "}
                                {selectedTech.payout_account_number || "—"}
                              </div>
                              {selectedTech.payout_account_holder && (
                                <div className="text-[11px] text-[var(--text-secondary)]">
                                  {tr("Account Holder:", "Atas Nama:")}{" "}
                                  {selectedTech.payout_account_holder}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Structured Credentials & Private Base Info */}
                    <dl className="divide-y divide-[var(--border-divider)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[12px]">
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <Phone size={12} />
                          <span>{tr("Phone / WhatsApp", "Nomor HP / WhatsApp")}</span>
                        </dt>
                        <dd className="font-bold text-[var(--text-primary)]">
                          {selectedTechPhoneWa && selectedTechPhoneFormatted ? (
                            <a
                              href={selectedTechPhoneWa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                            >
                              <span>{selectedTechPhoneFormatted}</span>
                              <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span>{selectedTechPhoneFormatted || "—"}</span>
                          )}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <Award size={12} />
                          <span>{tr("Certification", "Sertifikasi")}</span>
                        </dt>
                        <dd className="font-bold text-[var(--text-primary)]">
                          {localizeCertification(locale, selectedTech.certification)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <Compass size={12} />
                          <span>{tr("Area & Radius", "Area & Jangkauan")}</span>
                        </dt>
                        <dd className="text-right font-bold text-[var(--text-primary)]">
                          {selectedTech.area} · {selectedTech.service_radius_km}{" "}
                          km
                        </dd>
                      </div>
                      {selectedTech.coords && (
                        <div className="flex items-center justify-between gap-2 py-2">
                          <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                            <MapPin size={12} />
                            <span>{tr("Work Area Pin", "Titik Area Kerja")}</span>
                          </dt>
                          <dd className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                            {selectedTech.coords.lat.toFixed(4)},{" "}
                            {selectedTech.coords.lng.toFixed(4)}
                          </dd>
                        </div>
                      )}
                      <div className="py-2">
                        <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                          <Lock size={11} className="text-[var(--success-fg)]" />
                          <span>
                            {tr(
                              "Private Base Address (Staff Only)",
                              "Alamat Domisili (Khusus Staf)"
                            )}
                          </span>
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                          {selectedTech.private_base_address}
                        </dd>
                      </div>
                      <div className="py-2">
                        <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                          <UserCheck
                            size={11}
                            className="text-[var(--success-fg)]"
                          />
                          <span>{tr("Community Recommender", "Pemberi Rekomendasi")}</span>
                        </dt>
                        <dd className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-semibold text-[var(--text-primary)]">
                          <span>{selectedTech.recommender_name}</span>
                          <span className="text-[var(--text-subtle)]">·</span>
                          {selectedRecommenderWa &&
                          selectedRecommenderPhoneFormatted ? (
                            <a
                              href={selectedRecommenderWa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                            >
                              <span>{selectedRecommenderPhoneFormatted}</span>
                              <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span>
                              {selectedRecommenderPhoneFormatted || "—"}
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    {(selectedTech.rejection_reason ||
                      selectedTech.revoked_reason) && (
                      <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] text-[var(--danger-title)]">
                        <span className="font-bold">
                          {selectedTech.revoked_reason
                            ? tr("Revocation Reason:", "Alasan Pencabutan:")
                            : tr("Rejection Reason:", "Alasan Penolakan:")}
                        </span>{" "}
                        {selectedTech.revoked_reason ||
                          selectedTech.rejection_reason}
                      </div>
                    )}

                    {/* Customer Reviews + Reports & Sanctions history */}
                    <AdminTechPerformancePanel
                      techId={selectedTech.id}
                      tradeCategory={selectedTech.trade_category}
                      rating={selectedTech.rating}
                      jobsCount={selectedTech.jobs_count}
                      reports={allDisputes
                        .filter((d) => d.technician.id === selectedTech.id)
                        .map((d) => ({
                          bookingId: d.booking_id,
                          orderCode: d.order_code,
                          category: d.homeowner.complaint_category,
                          reason: d.homeowner.complaint_reason,
                          status: d.status,
                          decision: d.admin_mediation?.decision ?? null,
                          updatedAt: d.updated_at,
                        }))}
                      sanction={
                        selectedTech.revoked_reason
                          ? {
                              kind: "revoked",
                              reason: selectedTech.revoked_reason,
                              at: selectedTech.reviewed_at,
                            }
                          : selectedTech.verification_status === "REJECTED" &&
                              selectedTech.rejection_reason
                            ? {
                                kind: "rejected",
                                reason: selectedTech.rejection_reason,
                                at: selectedTech.reviewed_at,
                              }
                            : null
                      }
                    />

                    {/* Status-Aware Action Controls */}
                    <div className="space-y-2.5 pt-1">
                      {selectedTech.verification_status === "PENDING_REVIEW" && (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              data-testid="admin-approve-tech-btn"
                              disabled={actingTech}
                              onClick={() =>
                                void handleTechnicianAction(
                                  selectedTech,
                                  "approve"
                                )
                              }
                              className="tm-tactile flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                            >
                              <CheckCircle2 size={15} />
                              <span>{tr("Approve Technician", "Setujui Teknisi")}</span>
                            </button>
                            <button
                              type="button"
                              data-testid="admin-reject-toggle-btn"
                              disabled={actingTech}
                              onClick={() => setRejectFormOpen((v) => !v)}
                              className="tm-tactile flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 font-display text-[13px] font-bold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)] disabled:opacity-60"
                            >
                              <XCircle size={15} />
                              <span>{tr("Reject", "Tolak")}</span>
                            </button>
                          </div>

                          {rejectFormOpen && (
                            <div className="space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                              <label
                                htmlFor="admin-reject-reason"
                                className="block text-[11.5px] font-bold text-[var(--danger-title)]"
                              >
                                {tr(
                                  "Rejection reason (shown to technician)",
                                  "Alasan penolakan (dilihat teknisi)"
                                )}
                              </label>
                              <textarea
                                id="admin-reject-reason"
                                data-testid="admin-reject-reason-input"
                                rows={2}
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder={tr(
                                  "e.g. KTP photo is blurry; please re-upload a clear image.",
                                  "mis. Foto KTP buram; mohon unggah ulang yang jelas."
                                )}
                                className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                              />
                              <button
                                type="button"
                                data-testid="admin-confirm-reject-btn"
                                disabled={
                                  actingTech || rejectReason.trim().length < 5
                                }
                                onClick={() =>
                                  void handleTechnicianAction(
                                    selectedTech,
                                    "reject"
                                  )
                                }
                                className="flex h-10 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[12.5px] font-bold text-white disabled:opacity-60"
                              >
                                {tr("Confirm Rejection", "Konfirmasi Penolakan")}
                              </button>
                            </div>
                          )}
                        </>
                      )}

                      {selectedTech.verification_status === "APPROVED" && (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2.5 text-[12px]">
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-bold text-[var(--success-fg)]">
                              <ShieldCheck size={14} />
                              <span>{tr("Verified Technician", "Teknisi Terverifikasi")}</span>
                            </span>
                            {selectedTech.reviewed_by?.name && (
                              <span className="text-[11px] text-[var(--text-secondary)]">
                                {tr(
                                  `Reviewed by ${selectedTech.reviewed_by.name}`,
                                  `Ditinjau oleh ${selectedTech.reviewed_by.name}`
                                )}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            data-testid="admin-revoke-toggle-btn"
                            disabled={actingTech}
                            onClick={() => setRevokeFormOpen((v) => !v)}
                            className="tm-tactile flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 font-display text-[13px] font-bold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)] disabled:opacity-60"
                          >
                            <ShieldOff size={15} />
                            <span>{tr("Revoke Verification", "Cabut Verifikasi")}</span>
                          </button>

                          {revokeFormOpen && (
                            <div className="space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                              <label
                                htmlFor="admin-revoke-reason"
                                className="block text-[11.5px] font-bold text-[var(--danger-title)]"
                              >
                                {tr("Revocation reason (required)", "Alasan pencabutan (wajib)")}
                              </label>
                              <textarea
                                id="admin-revoke-reason"
                                data-testid="admin-revoke-reason-input"
                                rows={2}
                                value={revokeReason}
                                onChange={(e) => setRevokeReason(e.target.value)}
                                placeholder={tr(
                                  "e.g. Repeated service complaints or expired credentials.",
                                  "mis. Keluhan layanan berulang atau dokumen kedaluwarsa."
                                )}
                                className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                              />
                              <button
                                type="button"
                                data-testid="admin-confirm-revoke-btn"
                                disabled={
                                  actingTech || revokeReason.trim().length < 5
                                }
                                onClick={() =>
                                  void handleTechnicianAction(
                                    selectedTech,
                                    "revoke"
                                  )
                                }
                                className="flex h-10 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[12.5px] font-bold text-white disabled:opacity-60"
                              >
                                {tr("Confirm Revocation", "Konfirmasi Pencabutan")}
                              </button>
                            </div>
                          )}
                        </>
                      )}

                      {selectedTech.verification_status === "REJECTED" && (
                        <button
                          type="button"
                          data-testid="admin-approve-tech-btn"
                          disabled={actingTech}
                          onClick={() =>
                            void handleTechnicianAction(selectedTech, "approve")
                          }
                          className="tm-tactile flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                        >
                          <CheckCircle2 size={15} />
                          <span>{tr("Approve / Re-activate", "Setujui / Aktifkan Lagi")}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: DISPUTE & MEDIATION CENTER */}
        {activeTab === "disputes" && (
          <section data-testid="admin-panel-disputes" className="space-y-4">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: "active" as const,
                      label: tr(
                        `Active Disputes (${disputeCounts.active})`,
                        `Kendala Aktif (${disputeCounts.active})`
                      ),
                    },
                    {
                      id: "resolved" as const,
                      label: tr(
                        `Resolved (${disputeCounts.resolved})`,
                        `Selesai (${disputeCounts.resolved})`
                      ),
                    },
                    {
                      id: "all" as const,
                      label: tr(`All (${disputeCounts.all})`, `Semua (${disputeCounts.all})`),
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`dispute-filter-${f.id}`}
                    onClick={() => setDisputeFilter(f.id)}
                    className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                      disputeFilter === f.id
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1 sm:w-60 sm:flex-none">
                  <Search
                    size={14}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-secondary)]"
                  />
                  <input
                    type="text"
                    data-testid="admin-dispute-search"
                    placeholder={tr("Search case number or name...", "Cari nomor kasus atau nama...")}
                    value={disputeSearch}
                    onChange={(e) => setDisputeSearch(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <select
                  aria-label={tr("Filter by dispute stage", "Saring menurut tahap kendala")}
                  value={disputeStageFilter}
                  onChange={(e) =>
                    setDisputeStageFilter(e.target.value as DisputeStageFilter)
                  }
                  className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="all">{tr("All Stages", "Semua Tahap")}</option>
                  <option value="quote">{formatOriginLabel(locale, "quote")}</option>
                  <option value="handover">{formatOriginLabel(locale, "handover")}</option>
                  <option value="completion">{formatOriginLabel(locale, "completion")}</option>
                </select>
              </div>
            </div>

            {/* Compact Safety Hazard Flags Summary */}
            <div
              data-testid="admin-hazard-flags-panel"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert
                    size={15}
                    className="shrink-0 text-[var(--danger-fg)]"
                  />
                  <span className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                    {tr("Safety Hazard Flags", "Tanda Bahaya Keselamatan")}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--text-primary)]">
                    {hazardFlags.length}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {tr(
                    "Tracks technician-flagged hazards and homeowner safety overrides",
                    "Mencatat bahaya yang ditandai teknisi dan pemilik rumah"
                  )}
                </span>
              </div>

              {hazardFlags.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--text-secondary)]">
                  {tr("No safety hazard flags reported.", "Belum ada tanda bahaya yang dilaporkan.")}
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
                  {hazardFlags.slice(0, 6).map((flag) => (
                    <div
                      key={flag.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-[12px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                            flag.flag_type === "ai_false_negative"
                              ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                              : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                          }`}
                        >
                          {formatHazardFlagLabel(locale, flag.flag_type)}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                          #{flag.order_code}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 font-medium text-[var(--text-primary)]">
                        {formatHazardNote(locale, flag.note)}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-secondary)]">
                        <span className="truncate">
                          {flag.flagged_by_name} · {formatHazardCategory(locale, flag.category)}
                        </span>
                        <span className="shrink-0">
                          {formatShortDate(locale, flag.flagged_at)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!initialLoaded ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-[13px] font-semibold text-[var(--text-secondary)]">
                <Loader2
                  size={15}
                  className="animate-spin text-[var(--accent-primary)]"
                />
                <span>{tr("Loading disputes...", "Memuat data kendala...")}</span>
              </div>
            ) : filteredDisputes.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {tr("No disputes in this filter", "Tidak ada kendala di saringan ini")}
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  {tr(
                    "All matching orders are running smoothly without open disputes.",
                    "Semua pesanan yang cocok berjalan lancar tanpa kendala."
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Dispute Selector Strip (no duplicate case number) */}
                <div className="flex flex-wrap gap-2">
                  {filteredDisputes.map((d) => {
                    const active = selectedDispute?.booking_id === d.booking_id;
                    return (
                      <button
                        key={d.booking_id}
                        type="button"
                        onClick={() => {
                          setSelectedDisputeId(d.booking_id);
                          setActiveChatTab("order");
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12px] font-bold transition-colors ${
                          active
                            ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <UserAvatar
                          src={resolveHomeownerAvatar(
                            d.homeowner.name,
                            d.homeowner.avatar_url
                          )}
                          name={d.homeowner.name}
                          size="xs"
                          tone="accent"
                          className="!h-6 !w-6 !rounded-md !text-[10px]"
                        />
                        <span>
                          {d.homeowner.name} · {d.technician.name}
                        </span>
                        <span className="hidden text-[11px] font-medium text-[var(--text-secondary)] sm:inline">
                          {localizeComplaint(locale, d.homeowner.complaint_category)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedDispute && (
                  <div
                    data-testid="admin-dispute-workspace"
                    className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left sm:p-5"
                  >
                    {/* Case Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-[17px] font-extrabold text-[var(--text-primary)]">
                            {selectedDispute.homeowner.name} ·{" "}
                            {selectedDispute.technician.name}
                          </h2>
                          <span className="shrink-0 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                            {tr("Case", "Kasus")} #{selectedDispute.order_code}
                          </span>
                          <span
                            data-testid="admin-dispute-status-badge"
                            className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              selectedDispute.status === "COMPLETED" ||
                              selectedDispute.status === "HANDOVER_COMPLETED"
                                ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                : selectedDispute.status === "REFUNDED" ||
                                    selectedDispute.status === "CANCELLED"
                                  ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                                  : "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                            }`}
                          >
                            {formatDisputeStatusLabel(locale, selectedDispute.status)}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                          {tr("Frozen Escrow:", "Dana Ditahan:")}{" "}
                          <span className="font-bold text-[var(--text-primary)]">
                            {formatRp(locale, selectedDispute.homeowner.frozen_amount_idr
                            )}
                          </span>{" "}
                          · {tr("Stage:", "Tahap:")}{" "}
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatOriginLabel(locale, selectedDispute.dispute_origin ||
                                selectedDispute.admin_mediation?.origin ||
                                undefined
                            )}
                          </span>{" "}
                          · {tr("Updated", "Diperbarui")}{" "}
                          {formatShortDate(locale, selectedDispute.updated_at)}
                        </p>
                      </div>
                    </div>

                    {/* Side-by-Side Evidence + 3-Channel Chat */}
                    <div
                      data-testid="admin-side-by-side-evidence"
                      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
                    >
                      {/* Left: Homeowner Evidence */}
                      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <UserAvatar
                              src={resolveHomeownerAvatar(
                                selectedDispute.homeowner.name,
                                selectedDispute.homeowner.avatar_url
                              )}
                              name={selectedDispute.homeowner.name}
                              size="xs"
                              tone="accent"
                            />
                            <span className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                              {t("common.roleHomeowner")} · {selectedDispute.homeowner.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {selectedDispute.homeowner.area}
                          </span>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                            <Image
                              src={selectedDispute.homeowner.issue_photo_url}
                              alt={tr("Initial homeowner scan photo", "Foto pindaian awal pemilik rumah")}
                              fill
                              unoptimized
                              sizes="80px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                              {tr("Initial Scan & Assessment", "Pindaian & Penilaian Awal")}
                            </div>
                            <div className="text-[13px] font-bold text-[var(--text-primary)]">
                              {localizeComplaint(locale, selectedDispute.homeowner.issue_summary)}
                            </div>
                            {selectedDispute.homeowner.safety_alert && (
                              <p className="mt-1 text-[11.5px] leading-snug text-[var(--danger-fg)]">
                                {localizeComplaint(locale, selectedDispute.homeowner.safety_alert)}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                          <div className="text-[11px] font-bold text-[var(--danger-title)]">
                            {tr("Reported Issue", "Masalah yang Dilaporkan")} ·{" "}
                            {localizeComplaint(locale, selectedDispute.homeowner.complaint_category)}
                          </div>
                          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                            {localizeComplaint(locale, selectedDispute.homeowner.complaint_reason)}
                          </p>
                        </div>
                      </div>

                      {/* Right: Technician Evidence */}
                      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <UserAvatar
                              src={selectedDispute.technician.avatar_url}
                              name={selectedDispute.technician.name}
                              size="xs"
                              tone="dark"
                            />
                            <span className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                              {t("common.roleTechnician")} · {selectedDispute.technician.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {localizeSpecialty(locale, selectedDispute.technician.specialty)}
                          </span>
                        </div>

                        {selectedDispute.technician.quote_items.length > 0 && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[12px]">
                            <div className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                              {tr("Itemized Quote", "Penawaran Rinci")}
                            </div>
                            <div className="mt-1.5 space-y-1">
                              {selectedDispute.technician.quote_items.map(
                                (q, idx) => (
                                  <div
                                    key={q.id || idx}
                                    className="flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate text-[var(--text-primary)]">
                                      {localizeComplaint(locale, q.label)}
                                    </span>
                                    <span className="shrink-0 font-bold text-[var(--text-primary)]">
                                      {formatRp(locale, q.amount)}
                                    </span>
                                  </div>
                                )
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center justify-between border-t border-[var(--border-divider)] pt-1.5 font-extrabold text-[var(--text-primary)]">
                              <span>{tr("Total Quote", "Total Penawaran")}</span>
                              <span>
                                {formatRp(locale, selectedDispute.technician.total_quote
                                )}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {selectedDispute.technician.completion_photo_url && (
                            <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]">
                              <div className="relative h-24 w-full">
                                <Image
                                  src={
                                    selectedDispute.technician
                                      .completion_photo_url
                                  }
                                  alt={tr("Technician completion proof", "Bukti selesai dari teknisi")}
                                  fill
                                  unoptimized
                                  sizes="(max-width: 640px) 100vw, 240px"
                                  className="object-cover"
                                />
                              </div>
                              <div className="px-2 py-1 text-[10.5px] font-bold text-[var(--text-secondary)]">
                                {tr("Completion Proof", "Bukti Selesai")}
                              </div>
                            </div>
                          )}
                          {selectedDispute.technician.handover_report && (
                            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[11.5px]">
                              <div className="flex items-center gap-1 font-bold text-[var(--text-primary)]">
                                <FileText size={12} />
                                <span>{tr("Inspection Report", "Laporan Pemeriksaan")}</span>
                              </div>
                              <p className="mt-1 line-clamp-3 text-[var(--text-secondary)]">
                                {localizeComplaint(
                                  locale,
                                  selectedDispute.technician.handover_report.root_cause ?? ""
                                )}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[12px]">
                          <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                            {tr("Technician Clarification", "Klarifikasi Teknisi")}
                          </div>
                          <p className="mt-0.5 text-[var(--text-primary)]">
                            {selectedDispute.technician.clarification ||
                              tr(
                                "No clarification note submitted by technician yet.",
                                "Teknisi belum mengirim klarifikasi."
                              )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 3-Channel Mediation Chat Panel */}
                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                          <MessageSquare
                            size={14}
                            className="text-[var(--accent-primary)]"
                          />
                          <span>{tr("Case Communication Channels", "Saluran Komunikasi Kasus")}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
                          {(
                            [
                              {
                                id: "order" as const,
                                label: tr("Order Chat (Read-Only)", "Chat Pesanan (Hanya Baca)"),
                                count: disputeChannelMessages.order.length,
                              },
                              {
                                id: "support_homeowner" as const,
                                label: t("common.roleHomeowner"),
                                count:
                                  disputeChannelMessages.support_homeowner
                                    .length,
                              },
                              {
                                id: "support_technician" as const,
                                label: t("common.roleTechnician"),
                                count:
                                  disputeChannelMessages.support_technician
                                    .length,
                              },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              data-testid={`dispute-chat-tab-${tab.id}`}
                              onClick={() => setActiveChatTab(tab.id)}
                              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                                activeChatTab === tab.id
                                  ? "bg-[var(--bg-header)] text-white"
                                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              }`}
                            >
                              <span>{tab.label}</span>
                              <span
                                className={`rounded px-1 py-0.2 text-[10px] ${
                                  activeChatTab === tab.id
                                    ? "bg-white/20 text-white"
                                    : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                                }`}
                              >
                                {tab.count}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div
                        data-testid="admin-order-chat-thread"
                        className="max-h-60 space-y-2 overflow-y-auto pr-1"
                      >
                        {activeChannelMessages.length === 0 ? (
                          <p className="text-[12px] text-[var(--text-secondary)]">
                            {activeChatTab === "order"
                              ? tr(
                                  "No order chat messages recorded between homeowner and technician.",
                                  "Belum ada chat pesanan antara pemilik rumah dan teknisi."
                                )
                              : activeChatTab === "support_homeowner"
                                ? tr(
                                    `No support messages with ${selectedDispute.homeowner.name} yet.`,
                                    `Belum ada pesan tim bantuan dengan ${selectedDispute.homeowner.name}.`
                                  )
                                : tr(
                                    `No support messages with ${selectedDispute.technician.name} yet.`,
                                    `Belum ada pesan tim bantuan dengan ${selectedDispute.technician.name}.`
                                  )}
                          </p>
                        ) : (
                          activeChannelMessages.map((m) => (
                            <div
                              key={m.id}
                              className={`rounded-xl border px-3 py-2 text-[12px] ${
                                m.sender_role === "admin"
                                  ? "border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold">
                                <span
                                  className={
                                    m.sender_role === "admin"
                                      ? "text-[var(--accent-primary)]"
                                      : "text-[var(--text-secondary)]"
                                  }
                                >
                                  {m.sender_name} ·{" "}
                                  {m.sender_role === "admin"
                                    ? tr("Official Admin", "Admin Resmi")
                                    : m.sender_role === "technician"
                                      ? t("common.roleTechnician")
                                      : m.sender_role === "system"
                                        ? tr("System", "Sistem")
                                        : t("common.roleHomeowner")}
                                </span>
                                <span className="text-[var(--text-subtle)]">
                                  {formatShortDate(locale, m.created_at)}
                                </span>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap break-words leading-snug">
                                {m.sender_role === "system"
                                  ? localizeMessage(locale, m.content || m.message)
                                  : m.content || m.message}
                              </p>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Input hidden on Order Chat (Read-Only) or Terminal Dispute */}
                      {activeChatTab === "order" ? (
                        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                          {tr(
                            "Order chat between homeowner and technician is view-only for support staff.",
                            "Chat pesanan antara pemilik rumah dan teknisi hanya bisa dibaca oleh tim bantuan."
                          )}
                        </p>
                      ) : isTerminalDisputeStatus(selectedDispute.status) ? (
                        <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                          {tr(
                            "This dispute is closed. Support threads are read-only.",
                            "Kendala ini sudah ditutup. Percakapan tim bantuan hanya bisa dibaca."
                          )}
                        </p>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleDisputeAction(
                              selectedDispute,
                              "send_note"
                            );
                          }}
                          className="flex flex-col gap-2 sm:flex-row"
                        >
                          <input
                            type="text"
                            data-testid="admin-mediation-note-input"
                            placeholder={
                              activeChatTab === "support_homeowner"
                                ? tr(
                                    `Send a support message to ${selectedDispute.homeowner.name}...`,
                                    `Kirim pesan ke ${selectedDispute.homeowner.name}...`
                                  )
                                : tr(
                                    `Send a support message to ${selectedDispute.technician.name}...`,
                                    `Kirim pesan ke ${selectedDispute.technician.name}...`
                                  )
                            }
                            value={mediationNote}
                            onChange={(e) => setMediationNote(e.target.value)}
                            className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                          />
                          <button
                            type="submit"
                            data-testid="admin-send-note-btn"
                            disabled={
                              actingDispute !== null ||
                              mediationNote.trim().length < 3
                            }
                            className="tm-tactile inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-header)] px-4 font-display text-[12.5px] font-bold text-white disabled:opacity-60"
                          >
                            <Send size={13} />
                            <span>
                              {activeChatTab === "support_homeowner"
                                ? tr("Send to Homeowner", "Kirim ke Pemilik Rumah")
                                : tr("Send to Technician", "Kirim ke Teknisi")}
                            </span>
                          </button>
                        </form>
                      )}
                    </div>

                    {/* Resolution Actions OR Final Decision Summary */}
                    {selectedDispute.admin_mediation?.decision ||
                    isTerminalDisputeStatus(selectedDispute.status) ? (
                      <div
                        data-testid="admin-mediation-resolved-banner"
                        className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-[12.5px]"
                      >
                        <div className="font-display font-extrabold text-[var(--success-fg)]">
                          {tr("Final Mediation Decision:", "Keputusan Akhir Mediasi:")}{" "}
                          {selectedDispute.admin_mediation?.decision ===
                          "RELEASED_TO_TECHNICIAN"
                            ? tr("Escrow Released to Technician", "Dana Dicairkan ke Teknisi")
                            : selectedDispute.admin_mediation?.decision ===
                                "REFUNDED_TO_HOMEOWNER"
                              ? tr("Escrow Refunded to Homeowner", "Dana Dikembalikan ke Pemilik Rumah")
                              : tr("Dispute Closed", "Kendala Ditutup")}
                        </div>
                        {selectedDispute.admin_mediation?.decision_note && (
                          <p className="mt-1 text-[var(--text-primary)]">
                            {selectedDispute.admin_mediation.decision_note}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                        <label
                          htmlFor="admin-resolution-note"
                          className="block text-[12px] font-bold text-[var(--text-primary)]"
                        >
                          {tr("Final Resolution Summary (Optional)", "Ringkasan Keputusan Akhir (Opsional)")}
                        </label>
                        <input
                          id="admin-resolution-note"
                          type="text"
                          placeholder={tr(
                            "Add official decision rationale for both parties...",
                            "Tulis alasan keputusan resmi untuk kedua pihak..."
                          )}
                          value={resolutionReason}
                          onChange={(e) => setResolutionReason(e.target.value)}
                          className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            data-testid="admin-resolve-release-btn"
                            disabled={actingDispute !== null}
                            onClick={() =>
                              void handleDisputeAction(
                                selectedDispute,
                                "release_to_technician"
                              )
                            }
                            className="tm-tactile flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                          >
                            <CheckCircle2 size={15} />
                            <span>{tr("Resolve → Release to Technician", "Selesaikan → Cairkan ke Teknisi")}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="admin-resolve-refund-btn"
                            disabled={actingDispute !== null}
                            onClick={() =>
                              void handleDisputeAction(
                                selectedDispute,
                                "refund_to_homeowner"
                              )
                            }
                            className="tm-tactile flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                          >
                            <Scale size={15} />
                            <span>{tr("Resolve → Refund to Homeowner", "Selesaikan → Kembalikan ke Pemilik Rumah")}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ESCROW & TRANSACTIONS MONITOR */}
        {activeTab === "transactions" && (
          <section data-testid="admin-panel-transactions" className="space-y-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  type="text"
                  data-testid="admin-tx-search"
                  placeholder={tr(
                    "Search Order ID, Homeowner, or Tech...",
                    "Cari kode pesanan, pemilik rumah, atau teknisi..."
                  )}
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all" as const, label: tr("All", "Semua") },
                    { id: "held" as const, label: tr("Held in Escrow", "Dana Ditahan") },
                    { id: "paid_out" as const, label: tr("Paid Out", "Sudah Dicairkan") },
                    { id: "disputed" as const, label: tr("Disputed", "Ada Kendala") },
                    { id: "refunded" as const, label: tr("Refunded", "Dikembalikan") },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`tx-filter-${opt.id}`}
                    onClick={() => setTxFilter(opt.id)}
                    className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
                      txFilter === opt.id
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {!initialLoaded ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-[13px] font-semibold text-[var(--text-secondary)]">
                <Loader2
                  size={15}
                  className="animate-spin text-[var(--accent-primary)]"
                />
                <span>{tr("Loading transactions...", "Memuat transaksi...")}</span>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {tr("No matching escrow transactions", "Transaksi tidak ditemukan")}
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  {tr(
                    "Try clearing your search or switching the status filter.",
                    "Coba hapus pencarian atau ganti saringan status."
                  )}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] md:block">
                  <table className="w-full text-left text-[12.5px]">
                    <thead className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">{tr("Order ID", "Kode Pesanan")}</th>
                        <th className="px-3 py-3">{tr("Date & Time", "Tanggal & Jam")}</th>
                        <th className="px-3 py-3">{tr("Homeowner / Tech", "Pemilik Rumah / Teknisi")}</th>
                        <th className="px-3 py-3">{tr("Stage", "Tahap")}</th>
                        <th className="px-3 py-3">{tr("Method", "Metode")}</th>
                        <th className="px-3 py-3">{tr("Amount", "Nominal")}</th>
                        <th className="px-4 py-3">{tr("Status", "Status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-divider)]">
                      {filteredTransactions.map((tx) => (
                        <tr
                          key={tx.id}
                          className="transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                          <td className="px-4 py-3 font-mono text-[12px] font-bold text-[var(--text-primary)]">
                            #{tx.order_code}
                          </td>
                          <td className="px-3 py-3 text-[var(--text-secondary)]">
                            {formatShortDate(locale, tx.created_at)}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold text-[var(--text-primary)]">
                              {tx.homeowner_name}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {tx.technician_name}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-semibold text-[var(--text-primary)]">
                            <div>{formatTxStageLabel(locale, tx)}</div>
                            {tx.consult_credit_applied && (
                              <div className="text-[10.5px] font-semibold text-[var(--success-fg)]">
                                {tr("Includes Rp 15,000 consult credit", "Termasuk kredit konsultasi Rp 15.000")}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-[var(--text-secondary)]">
                            {formatPaymentMethod(locale, tx.payment_method)}
                          </td>
                          <td className="px-3 py-3 font-display font-extrabold text-[var(--text-primary)]">
                            {formatRp(locale, tx.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                                tx.status_key === "PAID_OUT"
                                  ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                  : tx.status_key === "DISPUTED"
                                    ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                    : tx.status_key === "HELD_IN_ESCROW"
                                      ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {formatTxStatusLabel(locale, tx)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="space-y-2.5 md:hidden">
                  {filteredTransactions.map((tx) => (
                    <article
                      key={tx.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-bold text-[var(--text-primary)]">
                          #{tx.order_code}
                        </span>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                            tx.status_key === "PAID_OUT"
                              ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                              : tx.status_key === "DISPUTED"
                                ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                : tx.status_key === "HELD_IN_ESCROW"
                                  ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {formatTxStatusLabel(locale, tx)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-bold text-[var(--text-primary)]">
                          {formatTxStageLabel(locale, tx)} ·{" "}
                          {formatPaymentMethod(locale, tx.payment_method)}
                        </span>
                        <span className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                          {formatRp(locale, tx.amount)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
                        <span className="truncate">
                          {tx.homeowner_name} · {tx.technician_name}
                        </span>
                        <span className="shrink-0">
                          {formatShortDate(locale, tx.created_at)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
        {/* TAB 4: ORDERS & HISTORY */}
        {activeTab === "orders" &&
          (() => {
            const orderCounts: Record<OrderFilter, number> = {
              ongoing: allOrders.filter((o) => o.status_bucket === "ongoing")
                .length,
              completed: allOrders.filter((o) => o.status_bucket === "completed")
                .length,
              cancelled_refunded: allOrders.filter(
                (o) => o.status_bucket === "cancelled_refunded"
              ).length,
              disputed: allOrders.filter((o) => o.status_bucket === "disputed")
                .length,
              all: allOrders.length,
            };
            const q = orderSearch.trim().toLowerCase();
            const filteredOrders = allOrders.filter((order) => {
              if (
                orderStatusFilter !== "all" &&
                order.status_bucket !== (orderStatusFilter as AdminOrderStatusBucket)
              ) {
                return false;
              }
              if (
                orderCategoryFilter !== "all" &&
                order.trade_category !== orderCategoryFilter
              ) {
                return false;
              }
              if (
                orderServiceFilter !== "all" &&
                order.service_type !== orderServiceFilter
              ) {
                return false;
              }
              if (q) {
                const hay =
                  `${order.order_code} ${order.homeowner_name} ${order.technician_name} ${order.category_label} ${order.service_label} ${order.issue_summary} ${order.stage_label}`.toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });

            const badgeClsForBucket = (bucket: AdminOrderStatusBucket) =>
              bucket === "completed"
                ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                : bucket === "disputed"
                  ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                  : bucket === "ongoing"
                    ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]";

            return (
              <section data-testid="admin-panel-orders" className="space-y-4">
                <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          id: "ongoing" as const,
                          label: tr(
                            `Ongoing (${orderCounts.ongoing})`,
                            `Berjalan (${orderCounts.ongoing})`
                          ),
                        },
                        {
                          id: "completed" as const,
                          label: tr(
                            `Completed (${orderCounts.completed})`,
                            `Selesai (${orderCounts.completed})`
                          ),
                        },
                        {
                          id: "cancelled_refunded" as const,
                          label: tr(
                            `Cancelled & Refunded (${orderCounts.cancelled_refunded})`,
                            `Batal & Dikembalikan (${orderCounts.cancelled_refunded})`
                          ),
                        },
                        {
                          id: "disputed" as const,
                          label: tr(
                            `Disputed (${orderCounts.disputed})`,
                            `Ada Kendala (${orderCounts.disputed})`
                          ),
                        },
                        {
                          id: "all" as const,
                          label: tr(`All (${orderCounts.all})`, `Semua (${orderCounts.all})`),
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        data-testid={`order-filter-${f.id}`}
                        onClick={() => setOrderStatusFilter(f.id)}
                        className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                          orderStatusFilter === f.id
                            ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
                      <Search
                        size={14}
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-secondary)]"
                      />
                      <input
                        type="text"
                        data-testid="admin-order-search"
                        placeholder={tr(
                          "Search code, tech, homeowner...",
                          "Cari kode, teknisi, pemilik rumah..."
                        )}
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    <select
                      aria-label={tr("Filter orders by trade category", "Saring pesanan menurut keahlian")}
                      data-testid="admin-order-category-filter"
                      value={orderCategoryFilter}
                      onChange={(e) => setOrderCategoryFilter(e.target.value)}
                      className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value="all">{tr("All Categories", "Semua Keahlian")}</option>
                      <option value="ac">{t("service.ac")}</option>
                      <option value="plumbing">{t("service.plumbing")}</option>
                      <option value="electrical">{t("service.electrical")}</option>
                    </select>

                    <select
                      aria-label={tr("Filter orders by service line", "Saring pesanan menurut layanan")}
                      data-testid="admin-order-service-filter"
                      value={orderServiceFilter}
                      onChange={(e) => setOrderServiceFilter(e.target.value)}
                      className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value="all">{tr("All Services", "Semua Layanan")}</option>
                      <option value="online_consult">{t("service.onlineConsultName")}</option>
                      <option value="onsite">{t("service.onSiteProName")}</option>
                    </select>
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                    <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      {tr("No matching orders", "Pesanan tidak ditemukan")}
                    </p>
                    <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                      {tr(
                        "Try switching status, category, or service filter.",
                        "Coba ganti saringan status, keahlian, atau layanan."
                      )}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] md:block">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                          <tr>
                            <th className="px-4 py-3">{tr("Order & Category", "Pesanan & Keahlian")}</th>
                            <th className="px-3 py-3">{tr("Service", "Layanan")}</th>
                            <th className="px-3 py-3">{tr("Technician & Homeowner", "Teknisi & Pemilik Rumah")}</th>
                            <th className="px-3 py-3">{tr("Protected Amount", "Dana Terlindungi")}</th>
                            <th className="px-3 py-3">{tr("Stage", "Tahap")}</th>
                            <th className="px-3 py-3">{tr("Updated", "Diperbarui")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-divider)]">
                          {filteredOrders.map((order) => (
                            <tr key={order.id} className="hover:bg-[var(--bg-subtle)]">
                              <td className="px-4 py-3">
                                <div className="font-mono text-[12px] font-bold text-[var(--text-primary)]">
                                  #{order.order_code}
                                </div>
                                <div className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                                  {formatOrderCategory(locale, order)}
                                </div>
                              </td>
                              <td className="px-3 py-3 font-semibold text-[var(--text-primary)]">
                                {formatOrderService(locale, order)}
                              </td>
                              <td className="px-3 py-3">
                                <div className="font-bold text-[var(--text-primary)]">
                                  {order.technician_name}
                                </div>
                                <div className="text-[11px] text-[var(--text-secondary)]">
                                  {t("common.roleHomeowner")}: {order.homeowner_name}
                                </div>
                              </td>
                              <td className="px-3 py-3 font-display font-extrabold text-[var(--text-primary)]">
                                <div>{formatRp(locale, order.amount_idr)}</div>
                                {(order.stage1_amount_idr || order.stage2_amount_idr) ? (
                                  <div className="mt-0.5 font-sans text-[10.5px] font-semibold text-[var(--text-secondary)]">
                                    {order.stage1_amount_idr
                                      ? `${tr("S1", "T1")} ${formatRp(locale, order.stage1_amount_idr)}`
                                      : ""}
                                    {order.stage1_amount_idr && order.stage2_amount_idr ? " · " : ""}
                                    {order.stage2_amount_idr
                                      ? `${tr("S2", "T2")} ${formatRp(locale, order.stage2_amount_idr)}`
                                      : ""}
                                  </div>
                                ) : null}
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex flex-col items-start gap-1">
                                  <span
                                    className={`inline-flex shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${badgeClsForBucket(order.status_bucket)}`}
                                  >
                                    {formatOrderStage(locale, order.stage_label)}
                                  </span>
                                  {order.escrow_status_label && (
                                    <span
                                      className={`inline-flex shrink-0 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                                        order.escrow_tone === "mediation"
                                          ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                          : order.escrow_tone === "hold48h" ||
                                              order.escrow_tone === "held"
                                            ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                                            : order.escrow_tone === "released"
                                              ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                                      }`}
                                    >
                                      {formatOrderEscrowLabel(locale, order.escrow_status_label)}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3 text-[11.5px] text-[var(--text-secondary)]">
                                {formatShortDate(locale, order.updated_at)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-2.5 md:hidden">
                      {filteredOrders.map((order) => (
                        <article
                          key={order.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[12px] font-bold text-[var(--text-primary)]">
                              #{order.order_code} · {formatOrderCategory(locale, order)}
                            </span>
                            <span
                              className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${badgeClsForBucket(order.status_bucket)}`}
                            >
                              {formatOrderStage(locale, order.stage_label)}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-baseline justify-between gap-2">
                            <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                              {formatOrderService(locale, order)}
                            </span>
                            <span className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                              {formatRp(locale, order.amount_idr)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
                            <span className="truncate">
                              {order.technician_name} · {order.homeowner_name}
                            </span>
                            <span className="shrink-0">
                              {formatShortDate(locale, order.updated_at)}
                            </span>
                          </div>
                          {order.escrow_status_label && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                              <span
                                className={`inline-flex rounded-md border px-1.5 py-0.5 font-bold ${
                                  order.escrow_tone === "mediation"
                                    ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                    : order.escrow_tone === "hold48h" ||
                                        order.escrow_tone === "held"
                                      ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                                      : order.escrow_tone === "released"
                                        ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                                }`}
                              >
                                {formatOrderEscrowLabel(locale, order.escrow_status_label)}
                              </span>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>
            );
          })()}
      </main>

      {/* Admin Profile Modal */}
      {adminUser && profileModalOpen && (
        <AdminProfileModal
          open={profileModalOpen}
          admin={adminUser}
          onClose={() => setProfileModalOpen(false)}
          onUpdated={(updated) => setAdminUser(updated)}
        />
      )}

      {/* Partner Document & Certificate Lightbox Modal */}
      {docLightbox && selectedTech && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={resolveText(locale, docLightbox.title)}
          data-i18n-native="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setDocLightbox(null)}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
                {resolveText(locale, docLightbox.title)}
              </span>
              <button
                type="button"
                aria-label={tr("Close document preview", "Tutup pratinjau dokumen")}
                onClick={() => setDocLightbox(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <X size={15} />
              </button>
            </div>
            {docLightbox.kind === "image" && docLightbox.url ? (
              <div className="relative aspect-[1.42/1] max-h-[72dvh] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                <Image
                  src={docLightbox.url}
                  alt={`${resolveText(locale, docLightbox.title)} · ${selectedTech.full_name}`}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 672px"
                  className="object-contain"
                />
              </div>
            ) : (
              <DynamicCertSpecimenCard
                technicianId={selectedTech.id}
                fullName={selectedTech.full_name}
                certificationLabel={selectedTech.certification}
                tradeCategory={selectedTech.trade_category}
                variant="full"
              />
            )}
          </div>
        </div>
      )}

      {/* KTP Lightbox Zoom Modal */}
      {ktpZoomOpen && selectedTech && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr("KTP Full Size Preview", "Pratinjau KTP Ukuran Penuh")}
          data-i18n-native="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setKtpZoomOpen(false)}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
                {tr("KTP Identity Document Inspection", "Pemeriksaan Dokumen KTP")}
              </span>
              <button
                type="button"
                aria-label={tr("Close KTP preview", "Tutup pratinjau KTP")}
                onClick={() => setKtpZoomOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <X size={15} />
              </button>
            </div>
            {selectedTechHasRealKtp && selectedTech.ktp_photo_url ? (
              <div className="relative aspect-[1.586/1] max-h-[72dvh] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                <Image
                  src={selectedTech.ktp_photo_url}
                  alt={tr(
                    `Full-size KTP preview for ${selectedTech.full_name}`,
                    `Pratinjau KTP ukuran penuh ${selectedTech.full_name}`
                  )}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 672px"
                  className="object-contain"
                />
              </div>
            ) : (
              <DynamicKtpSpecimenCard
                technicianId={selectedTech.id}
                fullName={selectedTech.full_name}
                area={selectedTech.area}
                experienceYears={selectedTech.experience_years}
                tradeCategory={selectedTech.trade_category}
                avatarUrl={selectedTech.avatar_url}
                variant="full"
                showCaption
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
