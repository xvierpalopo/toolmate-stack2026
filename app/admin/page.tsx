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
import { isRealUploadedKtpUrl } from "@/lib/ktpSpecimen";
import { buildSafeWhatsAppUrl, formatIndonesianPhone } from "@/lib/phoneFormat";
import { useLiveSync } from "@/lib/useLiveSync";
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
  status_key: string;
  status_label: string;
}

interface AdminKpis {
  pending_verifications: number;
  active_disputes: number;
  held_in_escrow_idr: number;
}

function formatRp(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString("en-US")}`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatTechStatusLabel(
  status: AdminTechnicianItem["verification_status"]
): string {
  if (status === "APPROVED") return "Verified";
  if (status === "REJECTED") return "Rejected";
  return "Pending Review";
}

function formatDisputeStatusLabel(status: string): string {
  if (status === "DISPUTED") return "Disputed · Action Needed";
  if (status === "UNDER_CS_REVIEW") return "Under Support Review";
  if (status === "COMPLETED") return "Resolved · Paid to Technician";
  if (status === "HANDOVER_COMPLETED") {
    return "Resolved · Inspection Paid to Technician";
  }
  if (status === "REFUNDED" || status === "CANCELLED") {
    return "Resolved · Refunded to Homeowner";
  }
  return "Under Review";
}

function formatOriginLabel(origin?: string): string {
  if (origin === "quote") return "Quote";
  if (origin === "handover") return "Inspection Handover";
  return "Completion";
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

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminProfileSession | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("technicians");
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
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
    title: string;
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

  const showNotice = useCallback((type: "ok" | "err", text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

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
        setAuthError(json?.error || "Invalid email or password.");
        return;
      }
      setPasswordInput("");
      setAdminUser((json?.data?.admin as AdminProfileSession) ?? null);
      setAuthenticated(true);
    } catch {
      setAuthError("Connection issue. Please try signing in again.");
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
          ? "Please enter a clear rejection reason (at least 5 characters)."
          : "Please enter a clear revoke reason (at least 5 characters)."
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
        showNotice("err", json?.error || "Could not update technician status.");
        return;
      }
      setRejectFormOpen(false);
      setRejectReason("");
      setRevokeFormOpen(false);
      setRevokeReason("");
      showNotice(
        "ok",
        action === "approve"
          ? `${tech.full_name} has been approved and verified.`
          : action === "revoke"
            ? `${tech.full_name}'s verification has been revoked.`
            : `${tech.full_name}'s application was rejected with feedback.`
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
      showNotice("err", "Enter a message before sending.");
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
        showNotice("err", json?.error || "Could not process mediation action.");
        return;
      }

      if (action === "send_note") {
        setMediationNote("");
        showNotice(
          "ok",
          activeChatTab === "support_homeowner"
            ? `Support message sent to ${dispute.homeowner.name}.`
            : `Support message sent to ${dispute.technician.name}.`
        );
      } else if (action === "release_to_technician") {
        setResolutionReason("");
        showNotice(
          "ok",
          `${dispute.order_code} resolved: escrow released to ${dispute.technician.name}.`
        );
      } else {
        setResolutionReason("");
        showNotice(
          "ok",
          `${dispute.order_code} resolved: escrow refunded to ${dispute.homeowner.name}.`
        );
      }
      await loadAllAdminData();
    } finally {
      setActingDispute(null);
    }
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] px-4 [scrollbar-gutter:stable]">
        <style>{ADMIN_LAYOUT_STYLE}</style>
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4 text-[13px] font-bold text-[var(--text-primary)]">
          <Loader2
            size={16}
            className="animate-spin text-[var(--accent-primary)]"
          />
          <span>Checking staff session...</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div
        data-testid="admin-login-gate"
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
                aria-label="Toggle color theme"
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
                  ToolMate Admin Console
                </h1>
                <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                  Sign in with your authorized staff email and password to manage
                  technician verifications, dispute mediation, and escrow.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-email-input"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                Staff Email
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
                Password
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
                  placeholder="Enter your password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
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
                <span>{authError}</span>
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
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={16} strokeWidth={2} />
                  <span>Sign In</span>
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-[var(--text-secondary)]">
              Restricted to authorized ToolMate staff.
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
                Operations &amp; Mediation Panel
              </h1>
              <p className="text-[11px] text-white/75">
                Technician Verification · Dispute Mediation · Escrow Monitor
              </p>
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <LanguageTogglePill variant="dark" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              disabled={isManualRefreshing}
              onClick={() => void loadAllAdminData({ manual: true })}
              aria-label="Refresh admin data"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-[12px] font-bold text-white hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                className={isManualRefreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Refresh</span>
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
              <span className="hidden sm:inline">Sign Out</span>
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
            <span>{banner.text}</span>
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
                Ongoing Orders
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
              Active online consults &amp; on-site visits
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                Pending Verifications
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
              Applicants awaiting ID, skill &amp; reference vetting
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                Active Disputes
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
              Orders paused for Admin mediation
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                Held in Escrow
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
                <Wallet size={15} strokeWidth={2} />
              </span>
            </div>
            <div
              data-testid="kpi-held-escrow"
              className="mt-2 font-display text-[26px] font-extrabold leading-none text-[var(--text-primary)]"
            >
              {formatRp(kpis.held_in_escrow_idr)}
            </div>
            <p className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
              Protected Stage 1 &amp; Stage 2 funds
            </p>
          </div>
        </section>

        {/* 4 Core Tab Navigation */}
        <nav
          aria-label="Admin sections"
          className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {(
            [
              {
                id: "technicians" as const,
                label: "Technician Verification",
                badge: techCounts.pending,
              },
              {
                id: "orders" as const,
                label: "Orders & History",
                badge: allOrders.filter((o) => o.status_bucket === "ongoing").length,
              },
              {
                id: "disputes" as const,
                label: "Dispute & Mediation",
                badge: disputeCounts.active,
              },
              {
                id: "transactions" as const,
                label: "Escrow & Transactions",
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
                      label: `Pending Review (${techCounts.pending})`,
                    },
                    {
                      id: "verified" as const,
                      label: `Verified (${techCounts.verified})`,
                    },
                    {
                      id: "rejected" as const,
                      label: `Rejected (${techCounts.rejected})`,
                    },
                    { id: "all" as const, label: `All (${techCounts.all})` },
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
                    placeholder="Search name, phone, area..."
                    value={techSearch}
                    onChange={(e) => setTechSearch(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Filter by trade category"
                  value={techCategoryFilter}
                  onChange={(e) => setTechCategoryFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="all">All Categories</option>
                  <option value="ac">AC</option>
                  <option value="plumbing">Plumbing</option>
                  <option value="electrical">Electrical</option>
                </select>

                <select
                  aria-label="Filter by city"
                  value={techCityFilter}
                  onChange={(e) => setTechCityFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="all">All Cities</option>
                  {techCities.map((city) => (
                    <option key={city} value={city}>
                      {city}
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
                    <span>Loading technicians...</span>
                  </div>
                ) : filteredTechnicians.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                    <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      No matching technicians
                    </p>
                    <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                      Try clearing your search or switching the status filter.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Full Table */}
                    <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] lg:block">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                          <tr>
                            <th className="px-4 py-3">Applicant</th>
                            <th className="px-3 py-3">Trade &amp; Cert</th>
                            <th className="px-3 py-3">Base &amp; Radius</th>
                            <th className="px-3 py-3">Status</th>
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
                                    {tech.specialty}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-secondary)]">
                                    {tech.experience_years} · {tech.certification}
                                  </div>
                                </td>
                                <td className="px-3 py-3">
                                  <div className="font-semibold text-[var(--text-primary)]">
                                    {tech.area}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-secondary)]">
                                    Up to {tech.service_radius_km} km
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
                                    {formatTechStatusLabel(
                                      tech.verification_status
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
                                  {tech.specialty} · {tech.area} (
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
                              {formatTechStatusLabel(tech.verification_status)}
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
                            {selectedTech.specialty} ·{" "}
                            {selectedTech.experience_years}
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
                        {formatTechStatusLabel(
                          selectedTech.verification_status
                        )}
                      </span>
                    </div>

                    {/* KTP Preview (Click to Zoom) */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                        <span>KTP Identity Check (Legal ID Only)</span>
                        <button
                          type="button"
                          data-testid="admin-ktp-zoom-btn"
                          onClick={() => setKtpZoomOpen(true)}
                          className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                        >
                          <ZoomIn size={12} />
                          <span>Inspect Full Size</span>
                        </button>
                      </div>
                      {selectedTechHasRealKtp && selectedTech.ktp_photo_url ? (
                        <button
                          type="button"
                          onClick={() => setKtpZoomOpen(true)}
                          aria-label={`Inspect uploaded KTP for ${selectedTech.full_name}`}
                          className="relative mt-1.5 block aspect-[1.586/1] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        >
                          <Image
                            src={selectedTech.ktp_photo_url}
                            alt={`KTP photo for ${selectedTech.full_name}`}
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
                            aria-label={`Inspect sample KTP for ${selectedTech.full_name}`}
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
                            Sample ID card generated for demo verification review.
                          </p>
                        </>
                      )}
                    </div>

                    {/* Partner Verification Documents & Certification Gallery */}
                    {(() => {
                      const extraDocs: Array<{
                        key: string;
                        title: string;
                        url: string;
                      }> = [];
                      if (
                        selectedTech.selfie_ktp_url &&
                        isRealUploadedKtpUrl(selectedTech.selfie_ktp_url)
                      ) {
                        extraDocs.push({
                          key: "selfie_ktp",
                          title: "Selfie Holding ID Card (Selfie + KTP)",
                          url: selectedTech.selfie_ktp_url,
                        });
                      }
                      if (
                        selectedTech.domicile_doc_url &&
                        isRealUploadedKtpUrl(selectedTech.domicile_doc_url)
                      ) {
                        extraDocs.push({
                          key: "domicile",
                          title: "Proof of Residence (Surat Domisili)",
                          url: selectedTech.domicile_doc_url,
                        });
                      }
                      if (
                        selectedTech.skck_doc_url &&
                        isRealUploadedKtpUrl(selectedTech.skck_doc_url)
                      ) {
                        extraDocs.push({
                          key: "skck",
                          title: "Police Clearance (SKCK)",
                          url: selectedTech.skck_doc_url,
                        });
                      }
                      if (
                        selectedTech.kk_doc_url &&
                        isRealUploadedKtpUrl(selectedTech.kk_doc_url)
                      ) {
                        extraDocs.push({
                          key: "kk",
                          title: "Family Card (KK)",
                          url: selectedTech.kk_doc_url,
                        });
                      }
                      if (
                        selectedTech.work_tools_url &&
                        isRealUploadedKtpUrl(selectedTech.work_tools_url)
                      ) {
                        extraDocs.push({
                          key: "work_tools",
                          title: "Photo with Work Tools",
                          url: selectedTech.work_tools_url,
                        });
                      }
                      if (
                        selectedTech.portfolio_rating_url &&
                        isRealUploadedKtpUrl(selectedTech.portfolio_rating_url)
                      ) {
                        extraDocs.push({
                          key: "portfolio_rating",
                          title: "Work Portfolio / Rating",
                          url: selectedTech.portfolio_rating_url,
                        });
                      }
                      if (
                        selectedTech.bank_book_url &&
                        isRealUploadedKtpUrl(selectedTech.bank_book_url)
                      ) {
                        extraDocs.push({
                          key: "bank_book",
                          title: "Bank Passbook / Savings Book",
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
                                Uploaded Verification Documents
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
                                        alt={`${doc.title} for ${selectedTech.full_name}`}
                                        fill
                                        unoptimized
                                        sizes="(max-width: 1024px) 50vw, 240px"
                                        className="object-contain"
                                      />
                                    </div>
                                    <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                                      <span className="truncate text-[10.5px] font-bold text-[var(--text-primary)]">
                                        {doc.title}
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
                              <span>Competency &amp; Certification</span>
                              {(hasRealCertPhoto || showDemoCertSpecimen) && (
                                <button
                                  type="button"
                                  data-testid="admin-cert-zoom-btn"
                                  onClick={() =>
                                    setDocLightbox(
                                      hasRealCertPhoto
                                        ? {
                                            title: "Professional Certificate Photo",
                                            url: selectedTech.certification_photo_url,
                                            kind: "image",
                                          }
                                        : {
                                            title: "Professional Certificate (Specimen)",
                                            kind: "cert_specimen",
                                          }
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                                >
                                  <ZoomIn size={12} />
                                  <span>Inspect Full Size</span>
                                </button>
                              )}
                            </div>

                            {hasRealCertPhoto && selectedTech.certification_photo_url ? (
                              <button
                                type="button"
                                data-testid="admin-cert-real-photo"
                                onClick={() =>
                                  setDocLightbox({
                                    title: "Professional Certificate Photo",
                                    url: selectedTech.certification_photo_url,
                                    kind: "image",
                                  })
                                }
                                className="relative mt-1.5 block aspect-[1.42/1] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                              >
                                <Image
                                  src={selectedTech.certification_photo_url}
                                  alt={`Certificate photo for ${selectedTech.full_name}`}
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
                                No certificate uploaded — open to partner training
                              </div>
                            ) : showDemoCertSpecimen ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setDocLightbox({
                                    title: "Professional Certificate (Specimen)",
                                    kind: "cert_specimen",
                                  })
                                }
                                aria-label={`Inspect sample certificate for ${selectedTech.full_name}`}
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
                                No formal certificate uploaded.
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
                                <span>Payout Account (Staff Only)</span>
                              </div>
                              <div className="mt-1 font-bold text-[var(--text-primary)]">
                                {selectedTech.payout_bank_name || "Bank"} ·{" "}
                                {selectedTech.payout_account_number || "—"}
                              </div>
                              {selectedTech.payout_account_holder && (
                                <div className="text-[11px] text-[var(--text-secondary)]">
                                  Account Holder:{" "}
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
                          <span>Phone / WhatsApp</span>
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
                          <span>Certification</span>
                        </dt>
                        <dd className="font-bold text-[var(--text-primary)]">
                          {selectedTech.certification}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <Compass size={12} />
                          <span>Area &amp; Radius</span>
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
                            <span>Base Coordinates</span>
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
                          <span>Private Base Address (Staff Only)</span>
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
                          <span>Community Recommender</span>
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
                            ? "Revocation Reason:"
                            : "Rejection Reason:"}
                        </span>{" "}
                        {selectedTech.revoked_reason ||
                          selectedTech.rejection_reason}
                      </div>
                    )}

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
                              <span>Approve Technician</span>
                            </button>
                            <button
                              type="button"
                              data-testid="admin-reject-toggle-btn"
                              disabled={actingTech}
                              onClick={() => setRejectFormOpen((v) => !v)}
                              className="tm-tactile flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 font-display text-[13px] font-bold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)] disabled:opacity-60"
                            >
                              <XCircle size={15} />
                              <span>Reject</span>
                            </button>
                          </div>

                          {rejectFormOpen && (
                            <div className="space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                              <label
                                htmlFor="admin-reject-reason"
                                className="block text-[11.5px] font-bold text-[var(--danger-title)]"
                              >
                                Rejection reason (shown to technician)
                              </label>
                              <textarea
                                id="admin-reject-reason"
                                data-testid="admin-reject-reason-input"
                                rows={2}
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="e.g. KTP photo is blurry; please re-upload a clear image."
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
                                Confirm Rejection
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
                              <span>Verified Technician</span>
                            </span>
                            {selectedTech.reviewed_by?.name && (
                              <span className="text-[11px] text-[var(--text-secondary)]">
                                Reviewed by {selectedTech.reviewed_by.name}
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
                            <span>Revoke Verification</span>
                          </button>

                          {revokeFormOpen && (
                            <div className="space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                              <label
                                htmlFor="admin-revoke-reason"
                                className="block text-[11.5px] font-bold text-[var(--danger-title)]"
                              >
                                Revocation reason (required)
                              </label>
                              <textarea
                                id="admin-revoke-reason"
                                data-testid="admin-revoke-reason-input"
                                rows={2}
                                value={revokeReason}
                                onChange={(e) => setRevokeReason(e.target.value)}
                                placeholder="e.g. Repeated service complaints or expired credentials."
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
                                Confirm Revocation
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
                          <span>Approve / Re-activate</span>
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
                      label: `Active Disputes (${disputeCounts.active})`,
                    },
                    {
                      id: "resolved" as const,
                      label: `Resolved (${disputeCounts.resolved})`,
                    },
                    {
                      id: "all" as const,
                      label: `All (${disputeCounts.all})`,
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
                    placeholder="Search case number or name..."
                    value={disputeSearch}
                    onChange={(e) => setDisputeSearch(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Filter by dispute stage"
                  value={disputeStageFilter}
                  onChange={(e) =>
                    setDisputeStageFilter(e.target.value as DisputeStageFilter)
                  }
                  className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="all">All Stages</option>
                  <option value="quote">Quote</option>
                  <option value="handover">Inspection Handover</option>
                  <option value="completion">Completion</option>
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
                    Safety Hazard Flags
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--text-primary)]">
                    {hazardFlags.length}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Tracks technician-flagged hazards and homeowner safety overrides
                </span>
              </div>

              {hazardFlags.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--text-secondary)]">
                  No safety hazard flags reported.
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
                          {flag.label}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                          #{flag.order_code}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 font-medium text-[var(--text-primary)]">
                        {flag.note}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-secondary)]">
                        <span className="truncate">
                          {flag.flagged_by_name} · {flag.category}
                        </span>
                        <span className="shrink-0">
                          {formatShortDate(flag.flagged_at)}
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
                <span>Loading disputes...</span>
              </div>
            ) : filteredDisputes.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  No disputes in this filter
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  All matching orders are running smoothly without open disputes.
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
                          {d.homeowner.complaint_category}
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
                            Case #{selectedDispute.order_code}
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
                            {formatDisputeStatusLabel(selectedDispute.status)}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                          Frozen Escrow:{" "}
                          <span className="font-bold text-[var(--text-primary)]">
                            {formatRp(
                              selectedDispute.homeowner.frozen_amount_idr
                            )}
                          </span>{" "}
                          · Stage:{" "}
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatOriginLabel(
                              selectedDispute.dispute_origin ||
                                selectedDispute.admin_mediation?.origin ||
                                undefined
                            )}
                          </span>{" "}
                          · Updated {formatShortDate(selectedDispute.updated_at)}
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
                              Homeowner · {selectedDispute.homeowner.name}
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
                              alt="Initial homeowner scan photo"
                              fill
                              unoptimized
                              sizes="80px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                              Initial Scan &amp; Assessment
                            </div>
                            <div className="text-[13px] font-bold text-[var(--text-primary)]">
                              {selectedDispute.homeowner.issue_summary}
                            </div>
                            {selectedDispute.homeowner.safety_alert && (
                              <p className="mt-1 text-[11.5px] leading-snug text-[var(--danger-fg)]">
                                {selectedDispute.homeowner.safety_alert}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3">
                          <div className="text-[11px] font-bold text-[var(--danger-title)]">
                            Reported Issue ·{" "}
                            {selectedDispute.homeowner.complaint_category}
                          </div>
                          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                            {selectedDispute.homeowner.complaint_reason}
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
                              Technician · {selectedDispute.technician.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {selectedDispute.technician.specialty}
                          </span>
                        </div>

                        {selectedDispute.technician.quote_items.length > 0 && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[12px]">
                            <div className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                              Itemized Quote
                            </div>
                            <div className="mt-1.5 space-y-1">
                              {selectedDispute.technician.quote_items.map(
                                (q, idx) => (
                                  <div
                                    key={q.id || idx}
                                    className="flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate text-[var(--text-primary)]">
                                      {q.label}
                                    </span>
                                    <span className="shrink-0 font-bold text-[var(--text-primary)]">
                                      {formatRp(q.amount)}
                                    </span>
                                  </div>
                                )
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center justify-between border-t border-[var(--border-divider)] pt-1.5 font-extrabold text-[var(--text-primary)]">
                              <span>Total Quote</span>
                              <span>
                                {formatRp(
                                  selectedDispute.technician.total_quote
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
                                  alt="Technician completion proof"
                                  fill
                                  unoptimized
                                  sizes="(max-width: 640px) 100vw, 240px"
                                  className="object-cover"
                                />
                              </div>
                              <div className="px-2 py-1 text-[10.5px] font-bold text-[var(--text-secondary)]">
                                Completion Proof
                              </div>
                            </div>
                          )}
                          {selectedDispute.technician.handover_report && (
                            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[11.5px]">
                              <div className="flex items-center gap-1 font-bold text-[var(--text-primary)]">
                                <FileText size={12} />
                                <span>Inspection Report</span>
                              </div>
                              <p className="mt-1 line-clamp-3 text-[var(--text-secondary)]">
                                {
                                  selectedDispute.technician.handover_report
                                    .root_cause
                                }
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[12px]">
                          <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                            Technician Clarification
                          </div>
                          <p className="mt-0.5 text-[var(--text-primary)]">
                            {selectedDispute.technician.clarification ||
                              "No clarification note submitted by technician yet."}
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
                          <span>Case Communication Channels</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
                          {(
                            [
                              {
                                id: "order" as const,
                                label: "Order Chat (Read-Only)",
                                count: disputeChannelMessages.order.length,
                              },
                              {
                                id: "support_homeowner" as const,
                                label: "Homeowner",
                                count:
                                  disputeChannelMessages.support_homeowner
                                    .length,
                              },
                              {
                                id: "support_technician" as const,
                                label: "Technician",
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
                              ? "No order chat messages recorded between homeowner and technician."
                              : activeChatTab === "support_homeowner"
                                ? `No support messages with ${selectedDispute.homeowner.name} yet.`
                                : `No support messages with ${selectedDispute.technician.name} yet.`}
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
                                    ? "Official Admin"
                                    : m.sender_role === "technician"
                                      ? "Technician"
                                      : m.sender_role === "system"
                                        ? "System"
                                        : "Homeowner"}
                                </span>
                                <span className="text-[var(--text-subtle)]">
                                  {formatShortDate(m.created_at)}
                                </span>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap break-words leading-snug">
                                {m.content || m.message}
                              </p>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Input hidden on Order Chat (Read-Only) or Terminal Dispute */}
                      {activeChatTab === "order" ? (
                        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                          Order chat between homeowner and technician is
                          view-only for support staff.
                        </p>
                      ) : isTerminalDisputeStatus(selectedDispute.status) ? (
                        <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                          This dispute is closed. Support threads are read-only.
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
                                ? `Send a support message to ${selectedDispute.homeowner.name}...`
                                : `Send a support message to ${selectedDispute.technician.name}...`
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
                                ? "Send to Homeowner"
                                : "Send to Technician"}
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
                          Final Mediation Decision:{" "}
                          {selectedDispute.admin_mediation?.decision ===
                          "RELEASED_TO_TECHNICIAN"
                            ? "Escrow Released to Technician"
                            : selectedDispute.admin_mediation?.decision ===
                                "REFUNDED_TO_HOMEOWNER"
                              ? "Escrow Refunded to Homeowner"
                              : "Dispute Closed"}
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
                          Final Resolution Summary (Optional)
                        </label>
                        <input
                          id="admin-resolution-note"
                          type="text"
                          placeholder="Add official decision rationale for both parties..."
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
                            <span>Resolve → Release to Technician</span>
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
                            <span>Resolve → Refund to Homeowner</span>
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
                  placeholder="Search Order ID, Homeowner, or Tech..."
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all" as const, label: "All" },
                    { id: "held" as const, label: "Held in Escrow" },
                    { id: "paid_out" as const, label: "Paid Out" },
                    { id: "disputed" as const, label: "Disputed" },
                    { id: "refunded" as const, label: "Refunded" },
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
                <span>Loading transactions...</span>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  No matching escrow transactions
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  Try clearing your search or switching the status filter.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] md:block">
                  <table className="w-full text-left text-[12.5px]">
                    <thead className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">Order ID</th>
                        <th className="px-3 py-3">Date &amp; Time</th>
                        <th className="px-3 py-3">Homeowner / Tech</th>
                        <th className="px-3 py-3">Stage</th>
                        <th className="px-3 py-3">Method</th>
                        <th className="px-3 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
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
                            {formatShortDate(tx.created_at)}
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
                            {tx.stage_label}
                          </td>
                          <td className="px-3 py-3 text-[var(--text-secondary)]">
                            {tx.payment_method}
                          </td>
                          <td className="px-3 py-3 font-display font-extrabold text-[var(--text-primary)]">
                            {formatRp(tx.amount)}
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
                              {tx.status_label}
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
                          {tx.status_label}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-bold text-[var(--text-primary)]">
                          {tx.stage_label} · {tx.payment_method}
                        </span>
                        <span className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                          {formatRp(tx.amount)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
                        <span className="truncate">
                          {tx.homeowner_name} · {tx.technician_name}
                        </span>
                        <span className="shrink-0">
                          {formatShortDate(tx.created_at)}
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
                        { id: "ongoing" as const, label: `Ongoing (${orderCounts.ongoing})` },
                        { id: "completed" as const, label: `Completed (${orderCounts.completed})` },
                        {
                          id: "cancelled_refunded" as const,
                          label: `Cancelled & Refunded (${orderCounts.cancelled_refunded})`,
                        },
                        { id: "disputed" as const, label: `Disputed (${orderCounts.disputed})` },
                        { id: "all" as const, label: `All (${orderCounts.all})` },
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
                        placeholder="Search code, tech, homeowner..."
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    <select
                      aria-label="Filter orders by trade category"
                      data-testid="admin-order-category-filter"
                      value={orderCategoryFilter}
                      onChange={(e) => setOrderCategoryFilter(e.target.value)}
                      className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value="all">All Categories</option>
                      <option value="ac">AC Repair</option>
                      <option value="plumbing">Plumbing</option>
                      <option value="electrical">Electrical</option>
                    </select>

                    <select
                      aria-label="Filter orders by service line"
                      data-testid="admin-order-service-filter"
                      value={orderServiceFilter}
                      onChange={(e) => setOrderServiceFilter(e.target.value)}
                      className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value="all">All Services</option>
                      <option value="online_consult">Online Tech Consultant</option>
                      <option value="onsite">On-Site Verified Pro</option>
                    </select>
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                    <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      No matching orders
                    </p>
                    <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                      Try switching status, category, or service filter.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] md:block">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                          <tr>
                            <th className="px-4 py-3">Order &amp; Category</th>
                            <th className="px-3 py-3">Service</th>
                            <th className="px-3 py-3">Technician &amp; Homeowner</th>
                            <th className="px-3 py-3">Protected Amount</th>
                            <th className="px-3 py-3">Stage</th>
                            <th className="px-3 py-3">Updated</th>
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
                                  {order.category_label}
                                </div>
                              </td>
                              <td className="px-3 py-3 font-semibold text-[var(--text-primary)]">
                                {order.service_label}
                              </td>
                              <td className="px-3 py-3">
                                <div className="font-bold text-[var(--text-primary)]">
                                  {order.technician_name}
                                </div>
                                <div className="text-[11px] text-[var(--text-secondary)]">
                                  Homeowner: {order.homeowner_name}
                                </div>
                              </td>
                              <td className="px-3 py-3 font-display font-extrabold text-[var(--text-primary)]">
                                {formatRp(order.amount_idr)}
                              </td>
                              <td className="px-3 py-3">
                                <span
                                  className={`inline-flex shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${badgeClsForBucket(order.status_bucket)}`}
                                >
                                  {order.stage_label}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-[11.5px] text-[var(--text-secondary)]">
                                {formatShortDate(order.updated_at)}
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
                              #{order.order_code} · {order.category_label}
                            </span>
                            <span
                              className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${badgeClsForBucket(order.status_bucket)}`}
                            >
                              {order.stage_label}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-baseline justify-between gap-2">
                            <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                              {order.service_label}
                            </span>
                            <span className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                              {formatRp(order.amount_idr)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
                            <span className="truncate">
                              {order.technician_name} · {order.homeowner_name}
                            </span>
                            <span className="shrink-0">
                              {formatShortDate(order.updated_at)}
                            </span>
                          </div>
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
          aria-label={docLightbox.title}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setDocLightbox(null)}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
                {docLightbox.title}
              </span>
              <button
                type="button"
                aria-label="Close document preview"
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
                  alt={`${docLightbox.title} for ${selectedTech.full_name}`}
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
          aria-label="KTP Full Size Preview"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setKtpZoomOpen(false)}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
                KTP Identity Document Inspection
              </span>
              <button
                type="button"
                aria-label="Close KTP preview"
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
                  alt={`Full-size KTP preview for ${selectedTech.full_name}`}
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
