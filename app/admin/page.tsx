"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FileText,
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
  ShieldCheck,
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
import type {
  AdminDisputeItem,
  AdminTechnicianItem,
} from "@/lib/adminDemoStore";

type AdminTab = "technicians" | "disputes" | "transactions";
type TechFilter = "pending" | "verified" | "rejected" | "all";
type DisputeFilter = "active" | "resolved" | "all";
type TxFilter = "all" | "held" | "paid_out" | "disputed" | "refunded";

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

interface AdminSessionInfo {
  sub: string;
  email: string;
  name: string;
  avatar_url: string | null;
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

function formatTechStatusLabel(status: AdminTechnicianItem["verification_status"]): string {
  if (status === "APPROVED") return "Verified";
  if (status === "REJECTED") return "Rejected";
  return "Pending Review";
}

function formatDisputeStatusLabel(status: string): string {
  if (status === "DISPUTED") return "Disputed · Action Needed";
  if (status === "UNDER_CS_REVIEW") return "Under Support Review";
  if (status === "COMPLETED") return "Resolved · Paid to Technician";
  if (status === "REFUNDED" || status === "CANCELLED") {
    return "Resolved · Refunded to Homeowner";
  }
  return "Under Review";
}

export default function AdminDashboardPage() {
  const { theme, toggleTheme } = useTheme();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminSessionInfo | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("technicians");
  const [refreshing, setRefreshing] = useState(false);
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

  // Tab 1: Technicians
  const [techFilter, setTechFilter] = useState<TechFilter>("pending");
  const [technicians, setTechnicians] = useState<AdminTechnicianItem[]>([]);
  const [techCounts, setTechCounts] = useState({
    pending: 0,
    verified: 0,
    rejected: 0,
    all: 0,
  });
  const [selectedTechId, setSelectedTechId] = useState<string | null>(null);
  const [rejectFormOpen, setRejectFormOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [actingTech, setActingTech] = useState(false);
  const [ktpZoomUrl, setKtpZoomUrl] = useState<string | null>(null);

  // Tab 2: Disputes
  const [disputeFilter, setDisputeFilter] = useState<DisputeFilter>("active");
  const [disputes, setDisputes] = useState<AdminDisputeItem[]>([]);
  const [disputeCounts, setDisputeCounts] = useState({
    active: 0,
    resolved: 0,
    all: 0,
  });
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null);
  const [mediationNote, setMediationNote] = useState("");
  const [resolutionReason, setResolutionReason] = useState("");
  const [actingDispute, setActingDispute] = useState<string | null>(null);

  // Tab 3: Transactions
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [txSearch, setTxSearch] = useState("");
  const [transactions, setTransactions] = useState<AdminTxRow[]>([]);

  const showNotice = useCallback((type: "ok" | "err", text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const loadAllAdminData = useCallback(
    async (opts?: {
      techStatus?: TechFilter;
      disputeStatus?: DisputeFilter;
      txStatus?: TxFilter;
      txQuery?: string;
    }) => {
      setRefreshing(true);
      const tStatus = opts?.techStatus ?? techFilter;
      const dStatus = opts?.disputeStatus ?? disputeFilter;
      const eStatus = opts?.txStatus ?? txFilter;
      const eQuery = opts?.txQuery ?? txSearch;

      try {
        const [techRes, dispRes, txRes] = await Promise.all([
          fetch(`/api/admin/technicians?status=${encodeURIComponent(tStatus)}`, {
            cache: "no-store",
          }),
          fetch(`/api/admin/disputes?filter=${encodeURIComponent(dStatus)}`, {
            cache: "no-store",
          }),
          fetch(
            `/api/admin/transactions?status=${encodeURIComponent(eStatus)}${
              eQuery.trim() ? `&q=${encodeURIComponent(eQuery.trim())}` : ""
            }`,
            { cache: "no-store" }
          ),
        ]);

        if (
          techRes.status === 401 ||
          dispRes.status === 401 ||
          txRes.status === 401
        ) {
          setAuthenticated(false);
          return;
        }

        const [techJson, dispJson, txJson] = await Promise.all([
          techRes.json().catch(() => null),
          dispRes.json().catch(() => null),
          txRes.json().catch(() => null),
        ]);

        if (techJson?.ok && techJson.data) {
          const list = (techJson.data.technicians ?? []) as AdminTechnicianItem[];
          setTechnicians(list);
          if (techJson.data.counts) setTechCounts(techJson.data.counts);
          setSelectedTechId((prev) =>
            prev && list.some((item) => item.id === prev)
              ? prev
              : list[0]?.id ?? null
          );
        }

        if (dispJson?.ok && dispJson.data) {
          const list = (dispJson.data.disputes ?? []) as AdminDisputeItem[];
          setDisputes(list);
          if (dispJson.data.counts) setDisputeCounts(dispJson.data.counts);
          setSelectedDisputeId((prev) =>
            prev && list.some((item) => item.booking_id === prev)
              ? prev
              : list[0]?.booking_id ?? null
          );
        }

        if (txJson?.ok && txJson.data) {
          setTransactions((txJson.data.transactions ?? []) as AdminTxRow[]);
          if (txJson.data.kpis) setKpis(txJson.data.kpis as AdminKpis);
        }
      } finally {
        setRefreshing(false);
      }
    },
    [disputeFilter, techFilter, txFilter, txSearch]
  );

  // Check server-side admin cookie session on mount
  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const isAuthed = Boolean(json?.data?.authenticated);
        setAdminUser(
          isAuthed && json?.data?.admin
            ? (json.data.admin as AdminSessionInfo)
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
      setAdminUser((json?.data?.admin as AdminSessionInfo) ?? null);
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
    setTechnicians([]);
    setDisputes([]);
    setTransactions([]);
  }

  async function handleTechnicianAction(
    tech: AdminTechnicianItem,
    action: "approve" | "reject"
  ) {
    if (actingTech) return;
    if (action === "reject" && rejectReason.trim().length < 5) {
      showNotice("err", "Please enter a clear rejection reason (min 5 characters).");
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
          ...(action === "reject" ? { reason: rejectReason.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        showNotice("err", json?.error || "Could not update technician status.");
        return;
      }
      setRejectFormOpen(false);
      setRejectReason("");
      showNotice(
        "ok",
        action === "approve"
          ? `${tech.full_name} has been approved and verified.`
          : `${tech.full_name}'s application was rejected with feedback.`
      );
      await loadAllAdminData();
    } finally {
      setActingTech(false);
    }
  }

  async function handleDisputeAction(
    dispute: AdminDisputeItem,
    action: "send_note" | "release_to_technician" | "refund_to_homeowner"
  ) {
    if (actingDispute) return;
    const noteToSend =
      action === "send_note" ? mediationNote.trim() : resolutionReason.trim();
    if (action === "send_note" && noteToSend.length < 3) {
      showNotice("err", "Enter a mediation note before sending.");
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
        showNotice("ok", `Official Admin note sent to ${dispute.order_code}.`);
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

  const selectedTech =
    technicians.find((t) => t.id === selectedTechId) || technicians[0] || null;
  const selectedDispute =
    disputes.find((d) => d.booking_id === selectedDisputeId) ||
    disputes[0] ||
    null;

  if (checkingAuth) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] px-4">
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4 text-[13px] font-bold text-[var(--text-primary)]">
          <Loader2 size={16} className="animate-spin text-[var(--accent-primary)]" />
          <span>Checking admin session...</span>
        </div>
      </div>
    );
  }

  // Server-protected Admin Login Gate
  if (!authenticated) {
    return (
      <div
        data-testid="admin-login-gate"
        className="flex min-h-dvh w-full flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10"
      >
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-sm">
          <div className="flex items-center justify-between bg-[var(--bg-header)] px-5 py-4 text-white">
            <LogoLockup variant="dark" size="sm" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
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

  return (
    <div
      data-testid="admin-dashboard"
      className="flex min-h-dvh w-full flex-col bg-[var(--bg-canvas)] pb-12"
    >
      {/* Top Admin Header */}
      <header className="w-full border-b border-[var(--border-subtle)] bg-[var(--bg-header)] px-4 py-4 text-white sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoLockup variant="dark" size="sm" />
            <div className="hidden h-5 w-px bg-white/20 sm:block" />
            <div className="text-left">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[16px] font-extrabold leading-tight text-white">
                  Operations &amp; Mediation Panel
                </h1>
                {adminUser?.name && (
                  <span className="text-[11px] font-medium text-white/80">
                    Signed in as {adminUser.name}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-white/75">
                Technician Verification · Dispute Mediation · Escrow Monitor
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              disabled={refreshing}
              onClick={() => void loadAllAdminData()}
              aria-label="Refresh admin data"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-[12px] font-bold text-white hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                className={refreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              data-testid="admin-signout-btn"
              onClick={() => void handleAdminLogout()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-[12px] font-bold text-white hover:opacity-95"
            >
              <LogOut size={13} strokeWidth={2} />
              <span>Sign Out Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full flex-1 space-y-5 px-4 pt-5 sm:px-6">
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

        {/* 3 Live KPI Cards */}
        <section
          data-testid="admin-kpi-strip"
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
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
              Applicants awaiting KTP &amp; reference check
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

        {/* 3 Core Tab Navigation */}
        <nav
          aria-label="Admin sections"
          className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 sm:grid-cols-3"
        >
          {(
            [
              {
                id: "technicians" as const,
                label: "Technician Verification",
                badge: techCounts.pending,
              },
              {
                id: "disputes" as const,
                label: "Dispute & Mediation",
                badge: disputeCounts.active,
              },
              {
                id: "transactions" as const,
                label: "Escrow & Transactions",
                badge: transactions.length,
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
                  className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold ${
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
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "pending" as const, label: `Pending Review (${techCounts.pending})` },
                  { id: "verified" as const, label: `Verified (${techCounts.verified})` },
                  { id: "rejected" as const, label: `Rejected (${techCounts.rejected})` },
                  { id: "all" as const, label: `All (${techCounts.all})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`tech-filter-${f.id}`}
                  onClick={() => {
                    setTechFilter(f.id);
                    void loadAllAdminData({ techStatus: f.id });
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                    techFilter === f.id
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Queue List / Desktop Table */}
              <div className="space-y-2.5 lg:col-span-7">
                {technicians.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                    <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      No technicians in this filter
                    </p>
                    <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                      Switch filters to review verified or rejected technicians.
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
                          {technicians.map((tech) => {
                            const selected = selectedTech?.id === tech.id;
                            return (
                              <tr
                                key={tech.id}
                                onClick={() => {
                                  setSelectedTechId(tech.id);
                                  setRejectFormOpen(false);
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
                                        {tech.phone || tech.email}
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
                                    className={`inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                                      tech.verification_status === "APPROVED"
                                        ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                                        : tech.verification_status === "REJECTED"
                                          ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                                          : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                                    }`}
                                  >
                                    {formatTechStatusLabel(tech.verification_status)}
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
                      {technicians.map((tech) => {
                        const selected = selectedTech?.id === tech.id;
                        return (
                          <button
                            key={tech.id}
                            type="button"
                            onClick={() => {
                              setSelectedTechId(tech.id);
                              setRejectFormOpen(false);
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
                                  {tech.specialty} · {tech.area} ({tech.service_radius_km} km)
                                </div>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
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
                            {selectedTech.specialty} · {selectedTech.experience_years}
                          </p>
                        </div>
                      </div>
                      <span
                        data-testid="admin-tech-detail-status"
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                          selectedTech.verification_status === "APPROVED"
                            ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                            : selectedTech.verification_status === "REJECTED"
                              ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                              : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                        }`}
                      >
                        {formatTechStatusLabel(selectedTech.verification_status)}
                      </span>
                    </div>

                    {/* KTP Preview (Click to Zoom) */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                        <span>KTP Identity Document</span>
                        {selectedTech.ktp_photo_url && (
                          <button
                            type="button"
                            data-testid="admin-ktp-zoom-btn"
                            onClick={() =>
                              setKtpZoomUrl(selectedTech.ktp_photo_url)
                            }
                            className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                          >
                            <ZoomIn size={12} />
                            <span>Inspect Full Size</span>
                          </button>
                        )}
                      </div>
                      {selectedTech.ktp_photo_url ? (
                        <button
                          type="button"
                          onClick={() =>
                            setKtpZoomUrl(selectedTech.ktp_photo_url)
                          }
                          className="mt-1.5 block w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        >
                          <img
                            src={selectedTech.ktp_photo_url}
                            alt={`KTP photo for ${selectedTech.full_name}`}
                            className="h-44 w-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="mt-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[12px] text-[var(--text-secondary)]">
                          No KTP photo uploaded yet.
                        </div>
                      )}
                    </div>

                    {/* Structured Credentials & Private Base Info */}
                    <dl className="divide-y divide-[var(--border-divider)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[12px]">
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <Phone size={12} />
                          <span>Phone / WhatsApp</span>
                        </dt>
                        <dd className="font-bold text-[var(--text-primary)]">
                          {selectedTech.phone || "—"}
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
                          {selectedTech.area} · {selectedTech.service_radius_km} km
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
                          <span>Private Base Address (UU PDP Admin Only)</span>
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                          {selectedTech.private_base_address}
                        </dd>
                      </div>
                      <div className="py-2">
                        <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                          <UserCheck size={11} className="text-[var(--success-fg)]" />
                          <span>Community Recommender</span>
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                          {selectedTech.recommender_name} ·{" "}
                          {selectedTech.recommender_phone}
                        </dd>
                      </div>
                    </dl>

                    {selectedTech.rejection_reason && (
                      <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] text-[var(--danger-title)]">
                        <span className="font-bold">Rejection Reason:</span>{" "}
                        {selectedTech.rejection_reason}
                      </div>
                    )}

                    {/* Approve / Reject Controls */}
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          data-testid="admin-approve-tech-btn"
                          disabled={actingTech}
                          onClick={() =>
                            void handleTechnicianAction(selectedTech, "approve")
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
                            placeholder="e.g. KTP photo is blurry around NIK digits; please re-upload clearly."
                            className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
                          />
                          <button
                            type="button"
                            data-testid="admin-confirm-reject-btn"
                            disabled={actingTech || rejectReason.trim().length < 5}
                            onClick={() =>
                              void handleTechnicianAction(selectedTech, "reject")
                            }
                            className="flex h-10 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[12.5px] font-bold text-white disabled:opacity-60"
                          >
                            Confirm Rejection
                          </button>
                        </div>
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
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "active" as const, label: `Active Disputes (${disputeCounts.active})` },
                  { id: "resolved" as const, label: `Resolved (${disputeCounts.resolved})` },
                  { id: "all" as const, label: `All (${disputeCounts.all})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`dispute-filter-${f.id}`}
                  onClick={() => {
                    setDisputeFilter(f.id);
                    void loadAllAdminData({ disputeStatus: f.id });
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                    disputeFilter === f.id
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {disputes.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-left">
                <p className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  No disputes in this filter
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  All active orders are running smoothly without open disputes.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Dispute Selector Strip */}
                <div className="flex flex-wrap gap-2">
                  {disputes.map((d) => {
                    const active = selectedDispute?.booking_id === d.booking_id;
                    return (
                      <button
                        key={d.booking_id}
                        type="button"
                        onClick={() => setSelectedDisputeId(d.booking_id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12px] font-bold transition-colors ${
                          active
                            ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span>#{d.order_code}</span>
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {d.homeowner.name} vs {d.technician.name}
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
                            Case #{selectedDispute.order_code}
                          </h2>
                          <span
                            data-testid="admin-dispute-status-badge"
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              selectedDispute.status === "COMPLETED"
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
                        <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                          Frozen Escrow:{" "}
                          <span className="font-bold text-[var(--text-primary)]">
                            {formatRp(selectedDispute.homeowner.frozen_amount_idr)}
                          </span>{" "}
                          · Updated {formatShortDate(selectedDispute.updated_at)}
                        </p>
                      </div>
                    </div>

                    {/* Side-by-Side Evidence (2 Columns Desktop, Stacked Mobile) */}
                    <div
                      data-testid="admin-side-by-side-evidence"
                      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
                    >
                      {/* Left: Homeowner Evidence */}
                      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                            Homeowner Side · {selectedDispute.homeowner.name}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {selectedDispute.homeowner.area}
                          </span>
                        </div>

                        <div className="flex items-start gap-3">
                          <img
                            src={selectedDispute.homeowner.issue_photo_url}
                            alt="Initial homeowner scan photo"
                            className="h-20 w-20 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                              Initial Scan &amp; AI Triage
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
                            Reported Mismatch ·{" "}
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
                              Technician Side · {selectedDispute.technician.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {selectedDispute.technician.specialty}
                          </span>
                        </div>

                        {/* Itemized Quote */}
                        {selectedDispute.technician.quote_items.length > 0 && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-[12px]">
                            <div className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                              Server-Verified Quote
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
                                {formatRp(selectedDispute.technician.total_quote)}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Completion Proof & Handover Report */}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {selectedDispute.technician.completion_photo_url && (
                            <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]">
                              <img
                                src={selectedDispute.technician.completion_photo_url}
                                alt="Technician completion proof"
                                className="h-24 w-full object-cover"
                              />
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
                                {selectedDispute.technician.handover_report.root_cause}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Technician Clarification */}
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

                    {/* Order Chat History (Read-Only + Send Mediation Note) */}
                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                      <div className="flex items-center gap-2 font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                        <MessageSquare
                          size={14}
                          className="text-[var(--accent-primary)]"
                        />
                        <span>Order Chat &amp; Mediation Thread</span>
                      </div>

                      <div
                        data-testid="admin-order-chat-thread"
                        className="max-h-56 space-y-2 overflow-y-auto pr-1"
                      >
                        {selectedDispute.order_chat.length === 0 ? (
                          <p className="text-[12px] text-[var(--text-secondary)]">
                            No chat messages recorded on this order yet.
                          </p>
                        ) : (
                          selectedDispute.order_chat.map((m) => (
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
                                      : "Homeowner"}
                                </span>
                                <span className="text-[var(--text-subtle)]">
                                  {formatShortDate(m.created_at)}
                                </span>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap break-words leading-snug">
                                {m.message}
                              </p>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Send Official Mediation Note */}
                      {selectedDispute.status === "REFUNDED" ||
                      selectedDispute.status === "COMPLETED" ||
                      selectedDispute.status === "HANDOVER_COMPLETED" ||
                      selectedDispute.status === "CANCELLED" ? (
                        <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                          This dispute is closed. Mediation notes are read-only.
                        </p>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleDisputeAction(selectedDispute, "send_note");
                          }}
                          className="flex flex-col gap-2 sm:flex-row"
                        >
                          <input
                            type="text"
                            data-testid="admin-mediation-note-input"
                            placeholder="Send an official Admin mediation note visible to both parties..."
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
                            <span>Send Mediation Note</span>
                          </button>
                        </form>
                      )}
                    </div>

                    {/* Resolution Actions OR Final Decision Summary */}
                    {selectedDispute.admin_mediation?.decision ||
                    selectedDispute.status === "REFUNDED" ||
                    selectedDispute.status === "COMPLETED" ||
                    selectedDispute.status === "HANDOVER_COMPLETED" ||
                    selectedDispute.status === "CANCELLED" ? (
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
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setTxSearch(nextVal);
                    void loadAllAdminData({ txQuery: nextVal });
                  }}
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
                    onClick={() => {
                      setTxFilter(opt.id);
                      void loadAllAdminData({ txStatus: opt.id });
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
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

            {transactions.length === 0 ? (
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
                      {transactions.map((tx) => (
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
                              className={`inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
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
                  {transactions.map((tx) => (
                    <article
                      key={tx.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-bold text-[var(--text-primary)]">
                          #{tx.order_code}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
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
                          {tx.homeowner_name} → {tx.technician_name}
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
      </main>

      {/* KTP Lightbox Zoom Modal */}
      {ktpZoomUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="KTP Full Size Preview"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setKtpZoomUrl(null)}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
                KTP Identity Document Inspection
              </span>
              <button
                type="button"
                aria-label="Close KTP preview"
                onClick={() => setKtpZoomUrl(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <X size={15} />
              </button>
            </div>
            <img
              src={ktpZoomUrl}
              alt="Full-size KTP preview"
              className="max-h-[75dvh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
