"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_TRIAGE_RESULT,
  DEMO_USERS,
  FALLBACK_TECHNICIANS,
  type TechnicianDirectoryItem,
} from "@/lib/demoFallback";
import type { HandyTriageResult, TradeCategory, UserRole } from "@/types/database";

export type BookingStage =
  | "idle"
  | "waiting_confirmation"
  | "quote_sent"
  | "fallback_rebook"
  | "completed"
  | "declined_report_required";

export type CompletionStatus = "pending_confirm" | "completed" | "disputed";

export interface IssueReportRecord {
  category: string;
  description: string;
  photoUrl: string | null;
  submittedAt: string;
}

export interface AppNotification {
  id: string;
  role: UserRole | "both";
  icon: "escrow" | "quote" | "alert" | "job" | "check";
  title: string;
  body: string;
  timeLabel: string;
  href: string;
  read: boolean;
}

export interface UserLocationState {
  area: string;
  address: string;
  coords?: { lat: number; lng: number };
}

export interface QuoteLineItem {
  id: string;
  section: "parts" | "labor";
  label: string;
  amount: number;
}

export interface ScheduleBlock {
  id: string;
  timeRange: string;
  status: "blocked" | "booked" | "available";
  bookingLabel?: string;
}

export interface InspectionReportState {
  photoUrl: string;
  rootCause: string;
  partsSummary: string;
  submitted: boolean;
}

export interface TriageInputState {
  photoUrl: string;
  photoFileName: string;
  description: string;
  symptoms: string[];
  category: TradeCategory;
}

export interface HomeownerProfileState {
  fullName: string;
  email: string;
  phone: string;
}

export interface TechnicianProfileState {
  fullName: string;
  email: string;
  phone: string;
  specialty: string;
  baseInspectionFee: number;
  bio: string;
}

export interface PayoutAccount {
  id: string;
  bankName: string;
  maskedNumber: string;
  holderName: string;
  isPrimary: boolean;
}

export interface AppPreferences {
  orderAlerts: boolean;
  showFloatingHandy: boolean;
  subtleAnimations: boolean;
}

export type ViewMode = "desktop" | "mobile-preview";

interface PersistedDemoState {
  activeRole: UserRole;
  isOnline: boolean;
  viewMode: ViewMode;
  homeownerProfile: HomeownerProfileState;
  technicianProfile: TechnicianProfileState;
  privacyHideAddress: boolean;
  paymentMethod: "qris" | "ewallet_va";
  payoutAccounts: PayoutAccount[];
  preferences: AppPreferences;
  userLocation: UserLocationState;
  triageInput: TriageInputState;
  triageResult: HandyTriageResult;
  selectedTechId: string;
  selectedTechName: string;
  selectedTechInitials: string;
  selectedTechRating: number;
  selectedTechJobs: number;
  selectedTechDistance: number;
  selectedTechSpecialty: string;
  selectedSlotLabel: string;
  bookingStage: BookingStage;
  completionStatus: CompletionStatus;
  issueReport: IssueReportRecord | null;
  countdownSeconds: number;
  qrisSeconds: number;
  quoteItems: QuoteLineItem[];
  inspectionReport: InspectionReportState;
  techSchedule: ScheduleBlock[];
  weeklyHours: string;
  pendingPayout: number;
  escrowReleased: boolean;
  reviewSubmitted: boolean;
  reviewRating: number;
  reviewComment: string;
  reviewTags: string[];
  notifications: AppNotification[];
}

const STORAGE_KEY = "toolmate_demo_state_v2";

const DEFAULT_SCHEDULE: ScheduleBlock[] = [
  {
    id: "blk-09",
    timeRange: "09:00 – 11:00",
    status: "blocked",
    bookingLabel: "Blocked (Offline Job)",
  },
  {
    id: "blk-11",
    timeRange: "11:00 – 13:00",
    status: "booked",
    bookingLabel: "Booked • Rani (AC)",
  },
  {
    id: "blk-13",
    timeRange: "13:30 – 15:30",
    status: "available",
  },
  {
    id: "blk-15",
    timeRange: "15:30 – 17:30",
    status: "available",
  },
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: "n-1",
    role: "homeowner",
    icon: "escrow",
    title: "Inspection Fee Protected",
    body: "Rp 35,000 is held safely in ToolMate Escrow for order #TM-2026-084.",
    timeLabel: "2m ago",
    href: "/bookings",
    read: false,
  },
  {
    id: "n-2",
    role: "homeowner",
    icon: "alert",
    title: "Safety Alert Attached",
    body: "Handy attached your AC leak brief & electrical caution to Pak Budi.",
    timeLabel: "5m ago",
    href: "/diagnosis",
    read: false,
  },
  {
    id: "n-3",
    role: "technician",
    icon: "job",
    title: "New AC Job Nearby (1.2 km)",
    body: "Rani in Kukusan, Depok requested slot 11:00 – 13:00. Respond within 15m.",
    timeLabel: "Just now",
    href: "/tech/jobs",
    read: false,
  },
  {
    id: "n-4",
    role: "technician",
    icon: "escrow",
    title: "Inspection Fee Secured",
    body: "Rp 35,000 inspection fee for #TM-2026-084 is paid via QRIS.",
    timeLabel: "4m ago",
    href: "/tech/jobs",
    read: true,
  },
];

const DEFAULT_STATE: PersistedDemoState = {
  activeRole: "homeowner",
  isOnline: true,
  viewMode: "desktop",
  homeownerProfile: {
    fullName: DEMO_USERS.homeowner.name,
    email: DEMO_USERS.homeowner.email,
    phone: "+62 812-3456-7890",
  },
  technicianProfile: {
    fullName: DEMO_USERS.technician.name,
    email: DEMO_USERS.technician.email,
    phone: "+62 812-9876-5432",
    specialty: "AC Specialist",
    baseInspectionFee: 35000,
    bio: "Certified AC & cooling specialist serving Kukusan, Margonda & Beji with upfront pricing.",
  },
  privacyHideAddress: true,
  paymentMethod: "qris",
  payoutAccounts: [
    {
      id: "pa-bank",
      bankName: "Local Bank",
      maskedNumber: "•••• 4821",
      holderName: "Pak Budi",
      isPrimary: true,
    },
    {
      id: "pa-gopay",
      bankName: "GoPay",
      maskedNumber: "•••• 7890",
      holderName: "Pak Budi",
      isPrimary: false,
    },
  ],
  preferences: {
    orderAlerts: true,
    showFloatingHandy: true,
    subtleAnimations: true,
  },
  userLocation: {
    area: DEMO_USERS.homeowner.locationLabel,
    address: DEMO_USERS.homeowner.fullAddress,
  },
  triageInput: {
    photoUrl: "/demo/ac-leak.svg",
    photoFileName: "IMG_2048.jpg • Indoor AC unit, bedroom",
    description:
      "AC is leaking water near the wall socket and blowing warm air.",
    symptoms: [
      "Water dripping from indoor unit",
      "Near electrical outlet / socket",
    ],
    category: "ac",
  },
  triageResult: DEFAULT_TRIAGE_RESULT,
  selectedTechId: FALLBACK_TECHNICIANS[0].id,
  selectedTechName: "Pak Budi",
  selectedTechInitials: "PB",
  selectedTechRating: 4.9,
  selectedTechJobs: 42,
  selectedTechDistance: 1.2,
  selectedTechSpecialty: "AC Specialist",
  selectedSlotLabel: "11:00 – 13:00",
  bookingStage: "waiting_confirmation",
  completionStatus: "pending_confirm",
  issueReport: null,
  countdownSeconds: 872, // 14:32
  qrisSeconds: 585, // 09:45
  quoteItems: [
    {
      id: "q-parts",
      section: "parts",
      label: "Drain Hose Replacement (Spare Part)",
      amount: 65000,
    },
    {
      id: "q-labor",
      section: "labor",
      label: "AC Drain Flush & Service Labor",
      amount: 120000,
    },
  ],
  inspectionReport: {
    photoUrl: "/demo/ac-inside.svg",
    rootCause:
      "Drain pipe severely clogged with sludge and elbow joint cracked, causing water overflow.",
    partsSummary:
      "Drain Hose Elbow (Rp 65,000) + Flush Service (Rp 120,000)",
    submitted: false,
  },
  techSchedule: DEFAULT_SCHEDULE,
  weeklyHours: "Mon–Sat · 09:00 – 17:00",
  pendingPayout: 185000,
  escrowReleased: false,
  reviewSubmitted: false,
  reviewRating: 5,
  reviewComment: "Fixed it fast & explained every cost clearly.",
  reviewTags: ["Transparent Price", "On Time", "Clean Work"],
  notifications: INITIAL_NOTIFICATIONS,
};

interface DemoAppContextValue extends PersistedDemoState {
  hydrated: boolean;
  quickChatOpen: boolean;
  setQuickChatOpen: (open: boolean) => void;
  locationModalOpen: boolean;
  setLocationModalOpen: (open: boolean) => void;
  setActiveRole: (role: UserRole) => void;
  setIsOnline: (online: boolean) => void;
  setViewMode: (mode: ViewMode) => void;
  setUserLocation: (loc: UserLocationState) => void;
  setTriageInput: (updater: (prev: TriageInputState) => TriageInputState) => void;
  setTriageResult: (result: HandyTriageResult) => void;
  selectTechnician: (tech: TechnicianDirectoryItem) => void;
  setSelectedSlotLabel: (slotLabel: string) => void;
  setBookingStage: (stage: BookingStage) => void;
  resetQrisTimer: () => void;
  simulatePaymentSuccess: () => void;
  acceptIncomingJob: () => void;
  declineIncomingJob: () => void;
  sendQuote: (items: QuoteLineItem[]) => void;
  approveQuote: () => void;
  declineQuote: () => void;
  reopenQuoteDemo: () => void;
  rebookWithTechnician: (tech: {
    id: string;
    name: string;
    initials: string;
    rating: number;
    distanceKm: number;
    slotLabel: string;
  }) => void;
  confirmRepairComplete: () => void;
  submitIssueReport: (report: Omit<IssueReportRecord, "submittedAt">) => void;
  withdrawIssueReport: () => void;
  submitVerifiedReview: (rating: number, tags: string[], comment: string) => void;
  submitInspectionReport: (report: Omit<InspectionReportState, "submitted">) => void;
  toggleScheduleBlock: (blockId: string) => void;
  setWeeklyHours: (hours: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateHomeownerProfile: (patch: Partial<HomeownerProfileState>) => void;
  updateTechnicianProfile: (patch: Partial<TechnicianProfileState>) => void;
  setPrivacyHideAddress: (hide: boolean) => void;
  setPaymentMethod: (method: "qris" | "ewallet_va") => void;
  setPrimaryPayoutAccount: (id: string) => void;
  addSimulatedPayoutAccount: (bankName: string, last4: string) => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  resetDemo: () => void;
}

const DemoAppContext = createContext<DemoAppContextValue | null>(null);

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString("en-US")}`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function prependNotifications(
  existing: AppNotification[],
  added: AppNotification[]
): AppNotification[] {
  return [...added, ...existing].slice(0, 20);
}

export function DemoAppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedDemoState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const notifCounterRef = useRef(10);
  const payoutCounterRef = useRef(10);

  const nextNotifId = () => {
    notifCounterRef.current += 1;
    return `n-${notifCounterRef.current}`;
  };

  // Hydrate asynchronously after mount so initial SSR/client render match 100%
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
          setState((prev) => ({
            ...prev,
            ...parsed,
            viewMode:
              parsed.viewMode === "mobile-preview" ? "mobile-preview" : "desktop",
            homeownerProfile: {
              ...prev.homeownerProfile,
              ...(parsed.homeownerProfile || {}),
            },
            technicianProfile: {
              ...prev.technicianProfile,
              ...(parsed.technicianProfile || {}),
            },
            payoutAccounts:
              Array.isArray(parsed.payoutAccounts) &&
              parsed.payoutAccounts.length > 0
                ? parsed.payoutAccounts
                : prev.payoutAccounts,
            preferences: {
              ...prev.preferences,
              ...(parsed.preferences || {}),
            },
            userLocation: {
              ...prev.userLocation,
              ...(parsed.userLocation || {}),
            },
            triageInput: { ...prev.triageInput, ...(parsed.triageInput || {}) },
            triageResult: {
              ...prev.triageResult,
              ...(parsed.triageResult || {}),
            },
            inspectionReport: {
              ...prev.inspectionReport,
              ...(parsed.inspectionReport || {}),
            },
            notifications:
              Array.isArray(parsed.notifications) && parsed.notifications.length > 0
                ? parsed.notifications
                : prev.notifications,
            countdownSeconds: Math.max(0, parsed.countdownSeconds ?? prev.countdownSeconds),
            qrisSeconds: Math.max(0, parsed.qrisSeconds ?? prev.qrisSeconds),
          }));
        }
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  // Safe countdown ticker clamped at 00:00 + auto-fallback when 15m hits 0
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        let nextCountdown = prev.countdownSeconds;
        let nextStage = prev.bookingStage;
        let nextNotifications = prev.notifications;

        if (prev.bookingStage === "waiting_confirmation") {
          if (prev.countdownSeconds > 1) {
            nextCountdown = prev.countdownSeconds - 1;
          } else if (prev.countdownSeconds === 1) {
            nextCountdown = 0;
            nextStage = "fallback_rebook";
            nextNotifications = prependNotifications(prev.notifications, [
              {
                id: nextNotifId(),
                role: "homeowner",
                icon: "alert",
                title: "15-Min Window Expired",
                body: `${prev.selectedTechName} didn't respond in time. 1-Tap Rebook is ready with zero extra fee.`,
                timeLabel: "Just now",
                href: "/bookings/fallback",
                read: false,
              },
            ]);
          }
        }

        const nextQris = prev.qrisSeconds > 0 ? prev.qrisSeconds - 1 : 0;

        if (
          nextCountdown === prev.countdownSeconds &&
          nextStage === prev.bookingStage &&
          nextQris === prev.qrisSeconds
        ) {
          return prev;
        }

        return {
          ...prev,
          countdownSeconds: nextCountdown,
          bookingStage: nextStage,
          qrisSeconds: nextQris,
          notifications: nextNotifications,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const setActiveRole = useCallback((role: UserRole) => {
    setState((prev) => ({ ...prev, activeRole: role }));
  }, []);

  const setIsOnline = useCallback((online: boolean) => {
    setState((prev) => ({ ...prev, isOnline: online }));
  }, []);

  const setViewMode = useCallback((mode: ViewMode) => {
    setState((prev) => ({ ...prev, viewMode: mode }));
  }, []);

  const setUserLocation = useCallback((loc: UserLocationState) => {
    setState((prev) => ({ ...prev, userLocation: loc }));
  }, []);

  const setTriageInput = useCallback(
    (updater: (prev: TriageInputState) => TriageInputState) => {
      setState((prev) => ({ ...prev, triageInput: updater(prev.triageInput) }));
    },
    []
  );

  const setTriageResult = useCallback((result: HandyTriageResult) => {
    setState((prev) => ({ ...prev, triageResult: result }));
  }, []);

  const selectTechnician = useCallback((tech: TechnicianDirectoryItem) => {
    setState((prev) => ({
      ...prev,
      selectedTechId: tech.id,
      selectedTechName: tech.name,
      selectedTechInitials: tech.initials,
      selectedTechRating: tech.rating,
      selectedTechJobs: tech.jobs_count,
      selectedTechDistance: tech.distance_km,
      selectedTechSpecialty: tech.specialty,
    }));
  }, []);

  const setSelectedSlotLabel = useCallback((slotLabel: string) => {
    setState((prev) => ({ ...prev, selectedSlotLabel: slotLabel }));
  }, []);

  const setBookingStage = useCallback((stage: BookingStage) => {
    setState((prev) => ({
      ...prev,
      bookingStage: stage,
      countdownSeconds:
        stage === "waiting_confirmation" ? 872 : prev.countdownSeconds,
    }));
  }, []);

  const resetQrisTimer = useCallback(() => {
    setState((prev) => ({ ...prev, qrisSeconds: 585 }));
  }, []);

  const simulatePaymentSuccess = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "waiting_confirmation",
      completionStatus: "pending_confirm",
      issueReport: null,
      countdownSeconds: 872,
      escrowReleased: false,
      notifications: prependNotifications(prev.notifications, [
        {
          id: nextNotifId(),
          role: "homeowner",
          icon: "escrow",
          title: "QRIS Payment Secured",
          body: `Rp 35,000 held in Escrow. Waiting for ${prev.selectedTechName} to confirm.`,
          timeLabel: "Just now",
          href: "/bookings",
          read: false,
        },
        {
          id: nextNotifId(),
          role: "technician",
          icon: "job",
          title: "New Paid Booking Request",
          body: `${prev.homeownerProfile.fullName} (${prev.userLocation.area}) booked slot ${prev.selectedSlotLabel}.`,
          timeLabel: "Just now",
          href: "/tech/jobs",
          read: false,
        },
      ]),
    }));
  }, []);

  const acceptIncomingJob = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "waiting_confirmation",
      techSchedule: prev.techSchedule.map((b) =>
        b.id === "blk-11"
          ? {
              ...b,
              status: "booked",
              bookingLabel: `Booked • ${prev.homeownerProfile.fullName} (${prev.triageResult.trade_category.toUpperCase()})`,
            }
          : b
      ),
      notifications: prependNotifications(prev.notifications, [
        {
          id: nextNotifId(),
          role: "homeowner",
          icon: "check",
          title: `${prev.selectedTechName} Accepted Your Job`,
          body: `Slot ${prev.selectedSlotLabel} confirmed. Technician is preparing to head over.`,
          timeLabel: "Just now",
          href: "/bookings",
          read: false,
        },
      ]),
    }));
  }, []);

  const declineIncomingJob = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "fallback_rebook",
      techSchedule: prev.techSchedule.map((b) =>
        b.id === "blk-11"
          ? { ...b, status: "available", bookingLabel: undefined }
          : b
      ),
      notifications: prependNotifications(prev.notifications, [
        {
          id: nextNotifId(),
          role: "homeowner",
          icon: "alert",
          title: "1-Tap Rebook Ready",
          body: `${prev.selectedTechName} couldn't take this slot. Your Rp 35,000 carries over to Mas Andi.`,
          timeLabel: "Just now",
          href: "/bookings/fallback",
          read: false,
        },
      ]),
    }));
  }, []);

  const sendQuote = useCallback((items: QuoteLineItem[]) => {
    const cleanItems = items
      .filter((i) => i.label.trim() && Number.isFinite(i.amount) && i.amount > 0)
      .map((i) => ({ ...i, label: i.label.trim(), amount: Math.round(i.amount) }));
    const total = cleanItems.reduce((acc, i) => acc + i.amount, 0);
    setState((prev) => ({
      ...prev,
      quoteItems: cleanItems.length > 0 ? cleanItems : prev.quoteItems,
      bookingStage: "quote_sent",
      pendingPayout: total,
      notifications: prependNotifications(prev.notifications, [
        {
          id: nextNotifId(),
          role: "homeowner",
          icon: "quote",
          title: `Itemized Quote from ${prev.selectedTechName}`,
          body: `Total ${formatRupiah(total)} (${formatRupiah(Math.max(0, total - 35000))} remaining after inspection fee).`,
          timeLabel: "Just now",
          href: "/bookings/quote",
          read: false,
        },
      ]),
    }));
  }, []);

  const approveQuote = useCallback(() => {
    setState((prev) => {
      if (prev.bookingStage === "declined_report_required") return prev;
      return {
        ...prev,
        bookingStage: "completed",
        completionStatus: "pending_confirm",
        escrowReleased: false,
        issueReport: null,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "technician",
            icon: "check",
            title: "Repair Quote Approved",
            body: `${prev.homeownerProfile.fullName} approved your itemized quote. Complete the repair to release payout.`,
            timeLabel: "Just now",
            href: "/tech/jobs",
            read: false,
          },
        ]),
      };
    });
  }, []);

  const declineQuote = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "declined_report_required",
      inspectionReport: { ...prev.inspectionReport, submitted: false },
      notifications: prependNotifications(prev.notifications, [
        {
          id: nextNotifId(),
          role: "technician",
          icon: "alert",
          title: "Quote Declined — Report Required",
          body: "Submit your Verified Inspection Report to release the Rp 35,000 inspection fee.",
          timeLabel: "Just now",
          href: "/tech/inspection-report",
          read: false,
        },
      ]),
    }));
  }, []);

  const reopenQuoteDemo = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "quote_sent",
    }));
  }, []);

  const rebookWithTechnician = useCallback(
    (tech: {
      id: string;
      name: string;
      initials: string;
      rating: number;
      distanceKm: number;
      slotLabel: string;
    }) => {
      setState((prev) => ({
        ...prev,
        selectedTechId: tech.id,
        selectedTechName: tech.name,
        selectedTechInitials: tech.initials,
        selectedTechRating: tech.rating,
        selectedTechDistance: tech.distanceKm,
        selectedSlotLabel: tech.slotLabel,
        bookingStage: "waiting_confirmation",
        completionStatus: "pending_confirm",
        issueReport: null,
        countdownSeconds: 895,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "check",
            title: `Rebooked with ${tech.name}`,
            body: `Rp 35,000 inspection fee & job brief carried over to slot ${tech.slotLabel}.`,
            timeLabel: "Just now",
            href: "/bookings",
            read: false,
          },
        ]),
      }));
    },
    []
  );

  const confirmRepairComplete = useCallback(() => {
    setState((prev) => {
      if (prev.completionStatus !== "pending_confirm") return prev;
      return {
        ...prev,
        completionStatus: "completed",
        escrowReleased: true,
        issueReport: null,
        bookingStage: "completed",
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "both",
            icon: "escrow",
            title: `Payment Released to ${prev.selectedTechName}`,
            body: `Escrow funds for #TM-2026-084 have been released cleanly.`,
            timeLabel: "Just now",
            href: "/bookings/complete",
            read: false,
          },
        ]),
      };
    });
  }, []);

  const submitIssueReport = useCallback(
    (report: Omit<IssueReportRecord, "submittedAt">) => {
      setState((prev) => {
        if (prev.completionStatus !== "pending_confirm") return prev;
        return {
          ...prev,
          completionStatus: "disputed",
          escrowReleased: false,
          issueReport: {
            ...report,
            submittedAt: "Just now",
          },
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "both",
              icon: "alert",
              title: "Payout Paused — Issue Under Review",
              body: `Issue reported (${report.category}). Escrow payout is held safely during review.`,
              timeLabel: "Just now",
              href: "/bookings/complete",
              read: false,
            },
          ]),
        };
      });
    },
    []
  );

  const withdrawIssueReport = useCallback(() => {
    setState((prev) => {
      if (prev.completionStatus !== "disputed") return prev;
      return {
        ...prev,
        completionStatus: "pending_confirm",
        escrowReleased: false,
        issueReport: null,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "check",
            title: "Issue Report Withdrawn",
            body: "You can now confirm repair completion or report another issue.",
            timeLabel: "Just now",
            href: "/bookings/complete",
            read: false,
          },
        ]),
      };
    });
  }, []);

  const submitVerifiedReview = useCallback(
    (rating: number, tags: string[], comment: string) => {
      if (rating < 1 || !comment.trim()) return;
      setState((prev) => {
        if (prev.reviewSubmitted) return prev;
        return {
          ...prev,
          reviewSubmitted: true,
          reviewRating: rating,
          reviewTags: tags,
          reviewComment: comment.trim(),
        };
      });
    },
    []
  );

  const submitInspectionReport = useCallback(
    (report: Omit<InspectionReportState, "submitted">) => {
      setState((prev) => {
        if (prev.inspectionReport.submitted) return prev;
        return {
          ...prev,
          inspectionReport: { ...report, submitted: true },
          pendingPayout: 35000,
          escrowReleased: true,
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "technician",
              icon: "escrow",
              title: "Rp 35,000 Inspection Fee Released",
              body: "Verified Inspection Report attached to homeowner's Job Brief.",
              timeLabel: "Just now",
              href: "/tech/inspection-report",
              read: false,
            },
          ]),
        };
      });
    },
    []
  );

  const toggleScheduleBlock = useCallback((blockId: string) => {
    setState((prev) => ({
      ...prev,
      techSchedule: prev.techSchedule.map((b) => {
        if (b.id !== blockId || b.status === "booked") return b;
        const nextStatus = b.status === "available" ? "blocked" : "available";
        return {
          ...b,
          status: nextStatus,
          bookingLabel:
            nextStatus === "blocked" ? "Blocked (Offline Job)" : undefined,
        };
      }),
    }));
  }, []);

  const setWeeklyHours = useCallback((hours: string) => {
    setState((prev) => ({ ...prev, weeklyHours: hours }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.role === prev.activeRole || n.role === "both"
          ? { ...n, read: true }
          : n
      ),
    }));
  }, []);

  const updateHomeownerProfile = useCallback(
    (patch: Partial<HomeownerProfileState>) => {
      setState((prev) => {
        const nextName =
          patch.fullName !== undefined
            ? patch.fullName.trim() || prev.homeownerProfile.fullName
            : prev.homeownerProfile.fullName;
        return {
          ...prev,
          homeownerProfile: {
            ...prev.homeownerProfile,
            ...patch,
            fullName: nextName,
          },
          techSchedule: prev.techSchedule.map((b) =>
            b.id === "blk-11" && b.status === "booked"
              ? {
                  ...b,
                  bookingLabel: `Booked • ${nextName} (${prev.triageResult.trade_category.toUpperCase()})`,
                }
              : b
          ),
        };
      });
    },
    []
  );

  const updateTechnicianProfile = useCallback(
    (patch: Partial<TechnicianProfileState>) => {
      setState((prev) => {
        const nextName =
          patch.fullName !== undefined
            ? patch.fullName.trim() || prev.technicianProfile.fullName
            : prev.technicianProfile.fullName;
        const nextSpecialty =
          patch.specialty !== undefined
            ? patch.specialty.trim() || prev.technicianProfile.specialty
            : prev.technicianProfile.specialty;
        const isPrimaryDemoTech =
          prev.selectedTechId === FALLBACK_TECHNICIANS[0].id;
        return {
          ...prev,
          technicianProfile: {
            ...prev.technicianProfile,
            ...patch,
            fullName: nextName,
            specialty: nextSpecialty,
          },
          payoutAccounts: prev.payoutAccounts.map((acc) => ({
            ...acc,
            holderName: nextName,
          })),
          selectedTechName: isPrimaryDemoTech ? nextName : prev.selectedTechName,
          selectedTechInitials: isPrimaryDemoTech
            ? getInitials(nextName)
            : prev.selectedTechInitials,
          selectedTechSpecialty: isPrimaryDemoTech
            ? nextSpecialty
            : prev.selectedTechSpecialty,
        };
      });
    },
    []
  );

  const setPrivacyHideAddress = useCallback((hide: boolean) => {
    setState((prev) => ({ ...prev, privacyHideAddress: hide }));
  }, []);

  const setPaymentMethod = useCallback((method: "qris" | "ewallet_va") => {
    setState((prev) => ({ ...prev, paymentMethod: method }));
  }, []);

  const setPrimaryPayoutAccount = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      payoutAccounts: prev.payoutAccounts.map((acc) => ({
        ...acc,
        isPrimary: acc.id === id,
      })),
    }));
  }, []);

  const addSimulatedPayoutAccount = useCallback(
    (bankName: string, last4: string) => {
      const cleanBank = bankName.trim();
      const digits = last4.replace(/\D/g, "").slice(-4);
      if (!cleanBank || digits.length < 4) return;
      payoutCounterRef.current += 1;
      const nextId = `pa-custom-${payoutCounterRef.current}`;
      setState((prev) => ({
        ...prev,
        payoutAccounts: [
          ...prev.payoutAccounts.map((acc) => ({ ...acc, isPrimary: false })),
          {
            id: nextId,
            bankName: cleanBank,
            maskedNumber: `•••• ${digits}`,
            holderName: prev.technicianProfile.fullName,
            isPrimary: true,
          },
        ],
      }));
    },
    []
  );

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const resetDemo = useCallback(() => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<DemoAppContextValue>(
    () => ({
      ...state,
      hydrated,
      quickChatOpen,
      setQuickChatOpen,
      locationModalOpen,
      setLocationModalOpen,
      setActiveRole,
      setIsOnline,
      setViewMode,
      setUserLocation,
      setTriageInput,
      setTriageResult,
      selectTechnician,
      setSelectedSlotLabel,
      setBookingStage,
      resetQrisTimer,
      simulatePaymentSuccess,
      acceptIncomingJob,
      declineIncomingJob,
      sendQuote,
      approveQuote,
      declineQuote,
      reopenQuoteDemo,
      rebookWithTechnician,
      confirmRepairComplete,
      submitIssueReport,
      withdrawIssueReport,
      submitVerifiedReview,
      submitInspectionReport,
      toggleScheduleBlock,
      setWeeklyHours,
      markNotificationRead,
      markAllNotificationsRead,
      updateHomeownerProfile,
      updateTechnicianProfile,
      setPrivacyHideAddress,
      setPaymentMethod,
      setPrimaryPayoutAccount,
      addSimulatedPayoutAccount,
      updatePreferences,
      resetDemo,
    }),
    [
      state,
      hydrated,
      quickChatOpen,
      locationModalOpen,
      setActiveRole,
      setIsOnline,
      setViewMode,
      setUserLocation,
      setTriageInput,
      setTriageResult,
      selectTechnician,
      setSelectedSlotLabel,
      setBookingStage,
      resetQrisTimer,
      simulatePaymentSuccess,
      acceptIncomingJob,
      declineIncomingJob,
      sendQuote,
      approveQuote,
      declineQuote,
      reopenQuoteDemo,
      rebookWithTechnician,
      confirmRepairComplete,
      submitIssueReport,
      withdrawIssueReport,
      submitVerifiedReview,
      submitInspectionReport,
      toggleScheduleBlock,
      setWeeklyHours,
      markNotificationRead,
      markAllNotificationsRead,
      updateHomeownerProfile,
      updateTechnicianProfile,
      setPrivacyHideAddress,
      setPaymentMethod,
      setPrimaryPayoutAccount,
      addSimulatedPayoutAccount,
      updatePreferences,
      resetDemo,
    ]
  );

  return (
    <DemoAppContext.Provider value={value}>{children}</DemoAppContext.Provider>
  );
}

export function useDemoApp(): DemoAppContextValue {
  const ctx = useContext(DemoAppContext);
  if (!ctx) {
    throw new Error("useDemoApp must be used inside <DemoAppProvider>");
  }
  return ctx;
}
