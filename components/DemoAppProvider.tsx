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
import { usePathname } from "next/navigation";
import {
  DEFAULT_TRIAGE_RESULT,
  DEMO_USERS,
  FALLBACK_TECHNICIANS,
  type TechnicianDirectoryItem,
} from "@/lib/demoFallback";
import {
  DEPOK_PILOT_CENTER,
  DEPOK_PILOT_LOCATION,
  SERVICE_RADIUS_KM,
  findNearestServiceHub,
  haversineKm,
  haversineMeters,
  reverseGeocodeNominatim,
  type ServiceHubPreset,
} from "@/lib/geo";
import {
  DEMO_HOMEOWNER_AVATAR,
  DEMO_TECHNICIAN_AVATAR,
  resolveTechnicianAvatarUrl,
} from "@/lib/avatars";
import {
  computeTechnicianReviewSummary,
  loadLocalDynamicReviews,
  saveLocalDynamicReview,
} from "@/lib/technicianReviews";
import {
  DEFAULT_PILOT_TECH_RADIUS_KM,
  DEFAULT_TECH_RADIUS_KM,
  isWithinTechnicianRadius,
  loadTechBaseOverrides,
  normalizeServiceRadiusKm,
  parseTechnicianBaseLocation,
  saveTechBaseOverride,
  type TechnicianBaseLocation,
} from "@/lib/technicianLocation";
import {
  clearHomeLocationFromStorage,
  createSavedHomeLocation,
  loadSavedHomeLocation,
  parseSavedHomeLocation,
  resolveInitialUserLocation,
  saveHomeLocationToStorage,
  type SavedHomeLocation,
} from "@/lib/homeLocation";
import { supabase } from "@/lib/supabase";
import { resetAdminDemoStore } from "@/lib/adminDemoStore";
import {
  CHECKOUT_DRAFT_STORAGE_KEY,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import {
  clearPendingVerification,
  isEmailNotConfirmedError,
  isTechnicianPendingVerification,
  isValidEmail,
  isValidUserRole,
  mapAuthErrorMessage,
  normalizeEmail,
  readPendingVerification,
  savePendingVerification,
  validateOtpCode,
  validateSignInInput,
  validateSignUpInput,
  validateTechnicianSignupFields,
  type AuthUserView,
  type PendingVerificationPayload,
} from "@/lib/auth";
import type {
  AvailabilitySlot,
  Booking,
  BookingStatus,
  DynamicCustomerReview,
  EscrowStage,
  EscrowTransaction,
  HandyTriageResult,
  MidtransChargeApiResponse,
  MidtransChargePaymentView,
  MidtransStatusApiResponse,
  PaymentGatewayMethod,
  PaymentVaBank,
  ServiceRequest,
  TechnicianDirectoryRecord,
  TradeCategory,
  UserRole,
  VerificationProfile,
} from "@/types/database";

export type BookingStage =
  | "idle"
  | "waiting_confirmation"
  | "accepted"
  | "quote_sent"
  | "in_progress"
  | "declined_report_required"
  | "handover_review"
  | "handover_completed"
  | "fallback_rebook"
  | "pending_confirmation"
  | "disputed"
  | "under_cs_review"
  | "refunded"
  | "completed";

export type DemoTargetStage =
  | "waiting_tech"
  | "timeout_fallback"
  | "accepted"
  | "quote_sent"
  | "declined_report"
  | "handover_review"
  | "in_progress"
  | "pending_confirmation"
  | "online_consult"
  | "disputed";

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
  checkedComponents?: string[];
  safetyNotes?: string;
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
  avatarUrl?: string;
}

export interface TechnicianProfileState {
  fullName: string;
  email: string;
  phone: string;
  specialty: string;
  baseInspectionFee: number;
  bio: string;
  avatarUrl?: string;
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

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  code?: string;
  data?: T;
}

export interface EnrichedBooking extends Booking {
  service_request: ServiceRequest | null;
  technician: {
    id: string;
    user_id: string;
    full_name: string;
    email: string;
    phone: string | null;
    trade_category: TradeCategory;
    is_verified: boolean;
    verification_tier?: number;
    verification_profile?: VerificationProfile;
    rating: number;
    base_inspection_fee: number;
    specialty?: string | null;
    area?: string | null;
  } | null;
  slot: (AvailabilitySlot & { label?: string }) | null;
  escrow_transactions: EscrowTransaction[];
  latest_escrow: EscrowTransaction | null;
}

interface PersistedDemoState {
  activeRole: UserRole;
  isOnline: boolean;
  homeownerProfile: HomeownerProfileState;
  technicianProfile: TechnicianProfileState;
  privacyHideAddress: boolean;
  paymentMethod: "qris" | "ewallet_va";
  selectedVaBank: PaymentVaBank;
  payoutAccounts: PayoutAccount[];
  preferences: AppPreferences;
  userLocation: UserLocationState;
  triageInput: TriageInputState;
  triageResult: HandyTriageResult;
  hasActiveScan: boolean;
  preferredTechId: string | null;
  serviceRequestId: string | null;
  activeBookingId: string | null;
  dismissedBookingId: string | null;
  selectedTechId: string;
  selectedTechName: string;
  selectedTechInitials: string;
  selectedTechAvatarUrl?: string | null;
  selectedTechRating: number;
  selectedTechJobs: number;
  selectedTechDistance: number;
  selectedTechSpecialty: string;
  selectedSlotId: string;
  selectedSlotLabel: string;
  bookingStage: BookingStage;
  completionStatus: CompletionStatus;
  completionPhotoUrl: string;
  serverTotalQuote: number | null;
  serverRemainingAmount: number | null;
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
  reviewQuickCheckIn: string | null;
  reviewComment: string;
  reviewTags: string[];
  notifications: AppNotification[];
  consentAt: string | null;
}

const STORAGE_KEY = "toolmate_demo_state_v4";
const PRIMARY_SLOT_UUID = "33333333-3333-4333-8333-333333333301";

const DEFAULT_SCHEDULE: ScheduleBlock[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    timeRange: "11:00 – 13:00",
    status: "available",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    timeRange: "13:00 – 15:00",
    status: "available",
  },
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: "n-1",
    role: "homeowner",
    icon: "escrow",
    title: "ToolMate Pilot Ready",
    body: "Scan an issue or choose a multi-tier verified on-site pro near you. Your Rp 35,000 inspection fee stays protected.",
    timeLabel: "Just now",
    href: "/home",
    read: false,
  },
  {
    id: "n-2",
    role: "technician",
    icon: "job",
    title: "Ready for Nearby Requests",
    body: "Stay online to receive live homeowner bookings and quote approvals.",
    timeLabel: "Just now",
    href: "/tech/jobs",
    read: false,
  },
];

const DEFAULT_STATE: PersistedDemoState = {
  activeRole: "homeowner",
  isOnline: true,
  homeownerProfile: {
    fullName: DEMO_USERS.homeowner.name,
    email: DEMO_USERS.homeowner.email,
    phone: "+6281210000001",
    avatarUrl: DEMO_HOMEOWNER_AVATAR,
  },
  technicianProfile: {
    fullName: DEMO_USERS.technician.name,
    email: DEMO_USERS.technician.email,
    phone: "+6281210000002",
    specialty: "AC Specialist",
    baseInspectionFee: 35000,
    bio: "Certified AC & cooling specialist serving Kukusan, Margonda & Beji with upfront pricing.",
    avatarUrl: DEMO_TECHNICIAN_AVATAR,
  },
  privacyHideAddress: true,
  paymentMethod: "qris",
  selectedVaBank: "BCA",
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
    coords: { lat: -6.3658, lng: 106.8178 },
  },
  triageInput: {
    photoUrl: "",
    photoFileName: "",
    description: "",
    symptoms: [
      "Water dripping from indoor unit",
      "Near electrical outlet / socket",
    ],
    category: "ac",
  },
  triageResult: DEFAULT_TRIAGE_RESULT,
  hasActiveScan: false,
  preferredTechId: null,
  serviceRequestId: null,
  activeBookingId: null,
  dismissedBookingId: null,
  selectedTechId: FALLBACK_TECHNICIANS[0].id,
  selectedTechName: "Pak Budi",
  selectedTechInitials: "PB",
  selectedTechAvatarUrl: DEMO_TECHNICIAN_AVATAR,
  selectedTechRating: 4.9,
  selectedTechJobs: 42,
  selectedTechDistance: 0.8,
  selectedTechSpecialty: "AC Specialist",
  selectedSlotId: PRIMARY_SLOT_UUID,
  selectedSlotLabel: "11:00 – 13:00",
  bookingStage: "idle",
  completionStatus: "pending_confirm",
  completionPhotoUrl: "/demo/ac-fixed.jpg",
  serverTotalQuote: null,
  serverRemainingAmount: null,
  issueReport: null,
  countdownSeconds: 900,
  qrisSeconds: 899,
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
    photoUrl: "/demo/ac-component.jpg",
    rootCause:
      "Drain pipe severely clogged with sludge and elbow joint cracked, causing water overflow.",
    partsSummary:
      "Drain Hose Elbow (Rp 65,000) + Flush Service (Rp 120,000)",
    submitted: false,
  },
  techSchedule: DEFAULT_SCHEDULE,
  weeklyHours: "Mon–Sat · 08:00 – 18:00",
  pendingPayout: 0,
  escrowReleased: false,
  reviewSubmitted: false,
  reviewRating: 5,
  reviewQuickCheckIn: null,
  reviewComment: "",
  reviewTags: [],
  notifications: INITIAL_NOTIFICATIONS,
  consentAt: null,
};

interface DemoAppContextValue extends PersistedDemoState {
  hydrated: boolean;
  authUser: AuthUserView | null;
  authLoading: boolean;
  signInWithPassword: (params: {
    email: string;
    password: string;
  }) => Promise<ActionResult<AuthUserView>>;
  signUpWithPassword: (params: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
    specialty?: string;
    tradeCategory?: TradeCategory;
    serviceArea?: string;
    privateBaseAddress?: string;
    baseCoords?: { lat: number; lng: number };
    serviceRadiusKm?: number;
    experienceYears?: string;
    certification?: string;
    ktpPhotoUrl?: string;
    selfieKtpUrl?: string;
    domicileDocUrl?: string;
    skckDocUrl?: string;
    kkDocUrl?: string;
    workToolsUrl?: string;
    portfolioRatingUrl?: string;
    certificationPhotoUrl?: string;
    openToPartnerTraining?: boolean;
    payoutBankName?: string;
    payoutAccountNumber?: string;
    payoutAccountHolder?: string;
    bankBookUrl?: string;
    recommenderName?: string;
    recommenderPhone?: string;
    agreedTerms: boolean;
    consentAt?: string;
  }) => Promise<
    ActionResult<{
      user?: AuthUserView;
      needsEmailConfirmation?: boolean;
    }>
  >;
  verifySignupOtp: (params: {
    email: string;
    token: string;
  }) => Promise<ActionResult<AuthUserView>>;
  resendSignupOtp: (email: string) => Promise<ActionResult>;
  refreshVerificationStatus: () => Promise<ActionResult<AuthUserView>>;
  signOut: () => Promise<void>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  startNewRepair: () => void;
  prepareDemoStage: (
    target: DemoTargetStage,
    roleHint?: UserRole
  ) => Promise<ActionResult>;
  advanceDemoBookingToCompletion: () => Promise<ActionResult>;
  quickChatOpen: boolean;
  setQuickChatOpen: (open: boolean) => void;
  onlineConsultOpen: boolean;
  setOnlineConsultOpen: (open: boolean) => void;
  blockingOverlayCount: number;
  registerBlockingOverlay: () => () => void;
  locationModalOpen: boolean;
  locationModalMode: "order" | "home";
  setLocationModalOpen: (open: boolean) => void;
  openLocationModal: (mode?: "order" | "home") => void;
  savedHomeLocation: SavedHomeLocation | null;
  saveHomeLocation: (
    loc: UserLocationState,
    options?: { applyToCurrentOrder?: boolean }
  ) => Promise<SavedHomeLocation>;
  clearSavedHomeLocation: () => Promise<void>;
  dynamicReviews: DynamicCustomerReview[];
  techBaseOverrides: Record<string, TechnicianBaseLocation>;
  technicianBaseLocation: TechnicianBaseLocation;
  updateTechnicianBaseLocation: (
    base: TechnicianBaseLocation
  ) => Promise<ActionResult>;
  updateProfileAvatar: (avatarUrl: string) => Promise<ActionResult>;
  submitDisputeClarification: (clarification: string) => Promise<ActionResult>;
  liveTechnicians: (TechnicianDirectoryRecord & {
    accepts_online_consult?: boolean;
  })[];
  liveBookings: EnrichedBooking[];
  liveBookingsRole: UserRole | null;
  liveBooking: EnrichedBooking | null;
  loadingTechnicians: boolean;
  loadingBookings: boolean;
  isMutating: boolean;
  syncNotice: string | null;
  clearSyncNotice: () => void;
  liveGpsActive: boolean;
  liveGpsLoading: boolean;
  liveGpsError: string | null;
  isOutsideDepokPilot: boolean;
  nearestServiceHub: ServiceHubPreset;
  startLiveGps: () => void;
  stopLiveGps: (switchToDepokPilot?: boolean) => void;
  recordConsent: (iso?: string) => void;
  refreshTechnicians: (
    category?: TradeCategory | "all",
    coordsOverride?: { lat: number; lng: number },
    options?: { scope?: "nearby" | "all" }
  ) => Promise<TechnicianDirectoryRecord[]>;
  refreshBookings: (
    roleOverride?: UserRole,
    options?: { silent?: boolean; throwOnError?: boolean }
  ) => Promise<EnrichedBooking[]>;
  setActiveRole: (role: UserRole) => void;
  setIsOnline: (online: boolean) => void;
  setUserLocation: (loc: UserLocationState) => void;
  setTriageInput: (updater: (prev: TriageInputState) => TriageInputState) => void;
  setTriageResult: (result: HandyTriageResult) => void;
  /** Drops the current AI result so /diagnosis requires a fresh /api/triage scan. */
  invalidateTriage: () => void;
  setPreferredTechId: (techId: string | null) => void;
  setServiceRequestId: (id: string | null) => void;
  selectTechnician: (tech: TechnicianDirectoryItem) => void;
  setSelectedSlotId: (slotId: string) => void;
  setSelectedSlotLabel: (slotLabel: string) => void;
  setBookingStage: (stage: BookingStage) => void;
  resetQrisTimer: () => void;
  ensureBookingForCheckout: (params: {
    idempotencyKey: string;
    consultCreditIdr?: number;
    forceNewRequest?: boolean;
    requestIdOverride?: string | null;
  }) => Promise<ActionResult<Booking>>;
  initiateMidtransCharge: (params: {
    bookingId: string;
    stage: EscrowStage;
    method: PaymentGatewayMethod;
    bank?: PaymentVaBank;
    consultCreditIdr?: number;
  }) => Promise<
    ActionResult<{
      mode: "midtrans_sandbox" | "local_fallback";
      reason?: string;
      payment: MidtransChargePaymentView;
    }>
  >;
  checkMidtransPaymentStatus: (params: {
    orderId: string;
    stage: EscrowStage;
    bookingId?: string;
  }) => Promise<ActionResult<MidtransStatusApiResponse>>;
  confirmInstantEscrowBackup: (params: {
    bookingId: string;
    stage: EscrowStage;
    method: PaymentGatewayMethod;
    bank?: PaymentVaBank;
    consultCreditIdr?: number;
  }) => Promise<ActionResult>;
  createBookingAndPayInspection: (params: {
    idempotencyKey: string;
  }) => Promise<ActionResult<EnrichedBooking | Booking>>;
  simulatePaymentSuccess: () => void;
  acceptIncomingJob: () => Promise<ActionResult>;
  declineIncomingJob: () => Promise<ActionResult>;
  expireBookingSla: () => Promise<ActionResult>;
  sendQuote: (
    items: QuoteLineItem[]
  ) => Promise<ActionResult<{ total_quote: number; remaining_amount: number }>>;
  approveQuote: () => Promise<ActionResult>;
  declineQuote: () => Promise<ActionResult>;
  markRepairComplete: (completionPhotoUrl: string) => Promise<ActionResult>;
  reopenQuoteDemo: () => void;
  rebookWithTechnician: (tech: {
    id: string;
    name: string;
    initials: string;
    rating: number;
    distanceKm: number;
    slotId: string;
    slotLabel: string;
  }) => Promise<ActionResult>;
  confirmRepairComplete: () => Promise<ActionResult>;
  confirmHandoverReport: () => Promise<ActionResult>;
  submitIssueReport: (
    report: Omit<IssueReportRecord, "submittedAt">
  ) => Promise<ActionResult>;
  withdrawIssueReport: () => Promise<ActionResult>;
  acceptDisputeRefund: () => Promise<ActionResult>;
  escalateDisputeToCs: (note?: string) => Promise<ActionResult>;
  cancelAndRefundBooking: () => Promise<ActionResult>;
  cancelUnpaidBooking: (bookingIdOverride?: string) => Promise<ActionResult>;
  submitVerifiedReview: (
    rating: number,
    tags: string[],
    comment: string,
    quickCheckIn?: string | null
  ) => Promise<ActionResult>;
  submitInspectionReport: (
    report: Omit<InspectionReportState, "submitted">
  ) => Promise<ActionResult>;
  toggleScheduleSlot: (
    slotId: string,
    nextIsLocked: boolean,
    technicianId?: string
  ) => Promise<ActionResult>;
  toggleScheduleBlock: (blockId: string) => void;
  setWeeklyHours: (hours: string, technicianId?: string) => Promise<ActionResult>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateHomeownerProfile: (patch: Partial<HomeownerProfileState>) => void;
  updateTechnicianProfile: (patch: Partial<TechnicianProfileState>) => void;
  setPrivacyHideAddress: (hide: boolean) => void;
  setPaymentMethod: (method: "qris" | "ewallet_va") => void;
  setSelectedVaBank: (bank: PaymentVaBank) => void;
  setPrimaryPayoutAccount: (id: string) => void;
  addSimulatedPayoutAccount: (bankName: string, last4: string) => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  resetDemo: () => Promise<ActionResult>;
}

const DemoAppContext = createContext<DemoAppContextValue | null>(null);

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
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
  const seen = new Set<string>();
  const merged: AppNotification[] = [];
  for (const item of [...added, ...existing]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
    if (merged.length >= 20) break;
  }
  return merged;
}

function mapDbStatusToStage(status: BookingStatus): BookingStage {
  switch (status) {
    case "WAITING_TECH":
      return "waiting_confirmation";
    case "ACCEPTED":
      return "accepted";
    case "REBOOK_REQUIRED":
      return "fallback_rebook";
    case "QUOTE_SENT":
      return "quote_sent";
    case "IN_PROGRESS":
      return "in_progress";
    case "DECLINED_PENDING_REPORT":
      return "declined_report_required";
    case "HANDOVER_REVIEW":
      return "handover_review";
    case "HANDOVER_COMPLETED":
      return "handover_completed";
    case "PENDING_CONFIRMATION":
      return "pending_confirmation";
    case "DISPUTED":
      return "disputed";
    case "UNDER_CS_REVIEW":
      return "under_cs_review";
    case "REFUNDED":
      return "refunded";
    case "COMPLETED":
      return "completed";
    case "CANCELLED":
    default:
      return "idle";
  }
}

function mapDbStatusToCompletion(status: BookingStatus): CompletionStatus {
  if (status === "COMPLETED") return "completed";
  if (status === "DISPUTED" || status === "UNDER_CS_REVIEW") return "disputed";
  return "pending_confirm";
}

async function parseApiJson<T>(
  res: Response
): Promise<{
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  technicians?: TechnicianDirectoryRecord[];
}> {
  try {
    return (await res.json()) as {
      ok: boolean;
      data?: T;
      error?: string;
      code?: string;
      technicians?: TechnicianDirectoryRecord[];
    };
  } catch {
    return {
      ok: false,
      error: `Unexpected server response (${res.status}).`,
      code: "INVALID_RESPONSE",
    };
  }
}

function normalizeQuoteItems(
  raw: unknown,
  fallback: QuoteLineItem[]
): QuoteLineItem[] {
  let source = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  if (!Array.isArray(source) || source.length === 0) {
    return fallback;
  }
  const parsed: QuoteLineItem[] = [];
  for (let idx = 0; idx < source.length; idx += 1) {
    const entry = source[idx] as Record<string, unknown> | null;
    if (!entry || typeof entry !== "object") continue;
    const label = typeof entry.label === "string" ? entry.label.trim() : "";
    const amount = Number(entry.amount);
    if (!label || !Number.isFinite(amount) || amount <= 0) continue;
    parsed.push({
      id: typeof entry.id === "string" && entry.id.trim() ? entry.id.trim() : `q-${idx + 1}`,
      section: entry.section === "labor" ? "labor" : "parts",
      label,
      amount: Math.round(amount),
    });
  }
  return parsed.length > 0 ? parsed : fallback;
}

function applyBookingToState(
  prev: PersistedDemoState,
  booking: EnrichedBooking
): PersistedDemoState {
  const nextStage = mapDbStatusToStage(booking.status);
  const nextCompletion = mapDbStatusToCompletion(booking.status);
  const txs = booking.escrow_transactions || [];
  const paidOutTotal = txs
    .filter((tx) => tx.status === "PAID_OUT")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const heldTotal = txs
    .filter((tx) => tx.status === "HELD_IN_ESCROW" || tx.status === "DISPUTED")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const handoverTx = txs.find((tx) =>
    hasRealHandoverReport(tx.diagnostic_handover_report)
  );
  const quoteItems: QuoteLineItem[] = normalizeQuoteItems(
    booking.quote_items,
    prev.quoteItems
  );

  const expiresMs = booking.expires_at
    ? new Date(booking.expires_at).getTime()
    : null;
  const remainingSecs =
    expiresMs && Number.isFinite(expiresMs)
      ? Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
      : prev.countdownSeconds;

  const triageFromReq = booking.service_request?.ai_triage_json;
  const reqPhoto = booking.service_request?.photo_url;

  const reviewEvents = txs
    .flatMap((tx) =>
      Array.isArray(tx.webhook_event_log) ? tx.webhook_event_log : []
    )
    .filter((ev) => ev && ev.event === "submit_review");
  const latestReviewEv =
    reviewEvents.length > 0 ? reviewEvents[reviewEvents.length - 1] : null;
  const isDifferentBooking =
    Boolean(prev.activeBookingId) && prev.activeBookingId !== booking.id;

  let nextReviewSubmitted = prev.reviewSubmitted;
  let nextReviewRating = prev.reviewRating;
  let nextReviewQuickCheckIn = prev.reviewQuickCheckIn;
  let nextReviewTags = prev.reviewTags;
  let nextReviewComment = prev.reviewComment;

  if (latestReviewEv) {
    nextReviewSubmitted = true;
    const parsedRatingMatch =
      typeof latestReviewEv.note === "string"
        ? latestReviewEv.note.match(/rating:(\d)/)
        : null;
    nextReviewRating =
      typeof latestReviewEv.review_rating === "number"
        ? latestReviewEv.review_rating
        : parsedRatingMatch
          ? Number(parsedRatingMatch[1])
          : prev.reviewRating || 5;
    const parsedCheckInMatch =
      typeof latestReviewEv.note === "string"
        ? latestReviewEv.note.match(/checkin:([^|]+)/)
        : null;
    nextReviewQuickCheckIn =
      typeof latestReviewEv.review_quick_checkin === "string"
        ? latestReviewEv.review_quick_checkin
        : parsedCheckInMatch
          ? parsedCheckInMatch[1].trim()
          : prev.reviewQuickCheckIn;
    if (Array.isArray(latestReviewEv.review_tags)) {
      nextReviewTags = latestReviewEv.review_tags;
    }
    if (typeof latestReviewEv.review_comment === "string") {
      nextReviewComment = latestReviewEv.review_comment;
    }
  } else if (isDifferentBooking || booking.status !== "COMPLETED") {
    nextReviewSubmitted = false;
    nextReviewRating = 0;
    nextReviewQuickCheckIn = null;
    nextReviewTags = [];
    nextReviewComment = "";
  }

  const isFinishedBooking =
    booking.status === "COMPLETED" || booking.status === "HANDOVER_COMPLETED";

  return {
    ...prev,
    activeBookingId: booking.id,
    serviceRequestId: isFinishedBooking
      ? null
      : booking.request_id || prev.serviceRequestId,
    hasActiveScan: isFinishedBooking ? false : prev.hasActiveScan,
    preferredTechId: isFinishedBooking ? null : prev.preferredTechId,
    selectedTechId: booking.technician_id,
    selectedTechName: booking.technician?.full_name || prev.selectedTechName,
    selectedTechInitials: booking.technician?.full_name
      ? getInitials(booking.technician.full_name)
      : prev.selectedTechInitials,
    selectedTechRating: booking.technician?.rating ?? prev.selectedTechRating,
    selectedTechSpecialty:
      booking.technician?.specialty || prev.selectedTechSpecialty,
    selectedSlotId: booking.slot_id,
    selectedSlotLabel: booking.slot?.label || prev.selectedSlotLabel,
    bookingStage: nextStage,
    completionStatus: nextCompletion,
    completionPhotoUrl: booking.completion_photo_url || prev.completionPhotoUrl,
    quoteItems,
    serverTotalQuote:
      typeof booking.total_quote === "number" ? booking.total_quote : null,
    serverRemainingAmount:
      typeof booking.remaining_amount === "number"
        ? booking.remaining_amount
        : null,
    countdownSeconds: remainingSecs,
    triageResult: triageFromReq || prev.triageResult,
    triageInput: isFinishedBooking
      ? {
          ...prev.triageInput,
          photoUrl: "",
          photoFileName: "",
          description: "",
        }
      : {
          ...prev.triageInput,
          ...(reqPhoto ? { photoUrl: reqPhoto } : {}),
          ...(booking.service_request?.description
            ? { description: booking.service_request.description }
            : {}),
        },
    inspectionReport: handoverTx?.diagnostic_handover_report?.root_cause
      ? {
          photoUrl: handoverTx.diagnostic_handover_report.photo_url || "",
          rootCause: handoverTx.diagnostic_handover_report.root_cause || "",
          partsSummary:
            handoverTx.diagnostic_handover_report.recommended_parts || "",
          checkedComponents:
            handoverTx.diagnostic_handover_report.checked_components ?? [],
          safetyNotes: handoverTx.diagnostic_handover_report.safety_notes ?? "",
          submitted: true,
        }
      : {
          ...prev.inspectionReport,
          submitted:
            booking.status === "HANDOVER_REVIEW" ||
            booking.status === "HANDOVER_COMPLETED",
        },
    issueReport: booking.issue_report?.reason
      ? {
          category: booking.issue_report.category || "Issue",
          description: booking.issue_report.reason,
          photoUrl: booking.issue_report.photo_url ?? null,
          submittedAt: booking.issue_report.reported_at,
        }
      : null,
    escrowReleased:
      booking.status === "COMPLETED" ||
      booking.status === "HANDOVER_COMPLETED" ||
      paidOutTotal > 0,
    pendingPayout:
      paidOutTotal > 0
        ? paidOutTotal
        : heldTotal > 0
          ? heldTotal
          : prev.pendingPayout,
    reviewSubmitted: nextReviewSubmitted,
    reviewRating: nextReviewRating,
    reviewQuickCheckIn: nextReviewQuickCheckIn,
    reviewTags: nextReviewTags,
    reviewComment: nextReviewComment,
  };
}

export function DemoAppProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<PersistedDemoState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserView | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const authUserRef = useRef<AuthUserView | null>(null);
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const [onlineConsultOpen, setOnlineConsultOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpenState] = useState(false);
  const [locationModalMode, setLocationModalMode] = useState<"order" | "home">(
    "order"
  );
  const [savedHomeLocation, setSavedHomeLocation] =
    useState<SavedHomeLocation | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const setLocationModalOpen = useCallback((open: boolean) => {
    if (open) {
      setLocationModalMode("order");
    }
    setLocationModalOpenState(open);
  }, []);

  const openLocationModal = useCallback((mode: "order" | "home" = "order") => {
    setLocationModalMode(mode);
    setLocationModalOpenState(true);
  }, []);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const mutationLockRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);

  const clearSyncNotice = useCallback(() => {
    setSyncNotice(null);
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
  }, []);

  const showSyncNotice = useCallback((message: string) => {
    setSyncNotice(message);
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      setSyncNotice(null);
      syncTimerRef.current = null;
    }, 3600);
  }, []);

  // Clean teardown of global modals/overlays on route or role switch
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setQuickChatOpen(false);
      setOnlineConsultOpen(false);
      setLocationModalOpenState(false);
      setLocationModalMode("order");
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, state.activeRole]);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      let initialToken: string | null = null;
      try {
        const { data } = await supabase.auth.getSession();
        const token = data?.session?.access_token ?? null;
        initialToken = token;
        if (token && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${token}`);
        }
      } catch {
        // Safe no-op in demo mode
      }

      const res = await fetch(input, { ...init, headers });

      if (res.status === 401 && authUserRef.current) {
        try {
          const { data: refreshed } = await supabase.auth.refreshSession();
          const nextToken = refreshed?.session?.access_token ?? null;
          if (nextToken && nextToken !== initialToken) {
            const retryHeaders = new Headers(init.headers);
            retryHeaders.set("Authorization", `Bearer ${nextToken}`);
            return fetch(input, { ...init, headers: retryHeaders });
          }
        } catch {
          // Return original 401 response if refresh fails
        }
      }

      return res;
    },
    []
  );
  const [liveTechnicians, setLiveTechnicians] = useState<
    (TechnicianDirectoryRecord & { accepts_online_consult?: boolean })[]
  >([]);
  const [dynamicReviews, setDynamicReviews] = useState<DynamicCustomerReview[]>(
    []
  );
  const dynamicReviewsRef = useRef<DynamicCustomerReview[]>([]);
  useEffect(() => {
    dynamicReviewsRef.current = dynamicReviews;
  }, [dynamicReviews]);

  const [techBaseOverrides, setTechBaseOverrides] = useState<
    Record<string, TechnicianBaseLocation>
  >({});
  const techBaseOverridesRef = useRef<Record<string, TechnicianBaseLocation>>(
    {}
  );
  useEffect(() => {
    techBaseOverridesRef.current = techBaseOverrides;
  }, [techBaseOverrides]);

  const [liveBookings, setLiveBookings] = useState<EnrichedBooking[]>([]);
  const [liveBookingsRole, setLiveBookingsRole] = useState<UserRole | null>(null);
  const [blockingOverlayCount, setBlockingOverlayCount] = useState(0);
  const registerBlockingOverlay = useCallback(() => {
    setBlockingOverlayCount((c) => c + 1);
    return () => {
      setBlockingOverlayCount((c) => Math.max(0, c - 1));
    };
  }, []);
  const [loadingTechnicians, setLoadingTechnicians] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [liveGpsActive, setLiveGpsActive] = useState(false);
  const [liveGpsLoading, setLiveGpsLoading] = useState(false);
  const [liveGpsError, setLiveGpsError] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastGpsFixRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastGeocodeFixRef = useRef<{ lat: number; lng: number } | null>(null);
  const liveGpsActiveRef = useRef(false);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const lastAuthUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  const applyAuthenticatedUser = useCallback((user: AuthUserView) => {
    const isNewAuthenticatedSession = lastAuthUserIdRef.current !== user.id;
    lastAuthUserIdRef.current = user.id;
    authUserRef.current = user;
    setAuthUser(user);
    setState((prev) => ({
      ...prev,
      activeRole: user.role,
      consentAt: user.consentAt ?? prev.consentAt,
      ...(isNewAuthenticatedSession
        ? {
            requestId: null,
            activeBookingId: null,
          }
        : {}),
      ...(user.role === "technician"
        ? {
            ...(user.technicianId ? { selectedTechId: user.technicianId } : {}),
            selectedTechName: user.fullName,
            selectedTechInitials: getInitials(user.fullName),
            ...(user.specialty ? { selectedTechSpecialty: user.specialty } : {}),
            ...(user.avatarUrl ? { selectedTechAvatarUrl: user.avatarUrl } : {}),
            technicianProfile: {
              ...prev.technicianProfile,
              fullName: user.fullName,
              email: user.email,
              ...(user.phone ? { phone: user.phone } : {}),
              ...(user.specialty ? { specialty: user.specialty } : {}),
              ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
            },
          }
        : {
            homeownerProfile: {
              ...prev.homeownerProfile,
              fullName: user.fullName,
              email: user.email,
              ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
            },
          }),
    }));
  }, []);

  const buildAuthUserView = useCallback(
    (
      sessionUser: {
        id: string;
        email?: string;
        user_metadata?: Record<string, unknown>;
      },
      options?: {
        syncedTech?: {
          id?: string;
          is_verified?: boolean;
          trade_category?: TradeCategory;
          specialty?: string;
          area?: string;
          verification_status?: string;
          rejection_reason?: string | null;
        } | null;
        pending?: PendingVerificationPayload | null;
      }
    ): AuthUserView => {
      const meta = sessionUser.user_metadata ?? {};
      const pending = options?.pending ?? null;
      const syncedTech = options?.syncedTech ?? null;
      const syncedHome = parseSavedHomeLocation(meta.saved_home_location);
      if (syncedHome) {
        saveHomeLocationToStorage(syncedHome);
        setSavedHomeLocation(syncedHome);
      }

      const roleCandidate = meta.role ?? pending?.role;
      const role: UserRole = isValidUserRole(roleCandidate)
        ? roleCandidate
        : "homeowner";
      const email = (sessionUser.email || pending?.email || "")
        .trim()
        .toLowerCase();
      const fullName =
        typeof meta.full_name === "string" && meta.full_name.trim()
          ? meta.full_name.trim()
          : pending?.fullName || email.split("@")[0] || "ToolMate User";
      const consentAt =
        typeof meta.consent_at === "string" && meta.consent_at.trim()
          ? meta.consent_at.trim()
          : pending?.consentAt || null;
      const phone =
        typeof meta.phone === "string" && meta.phone.trim()
          ? meta.phone.trim()
          : pending?.phone || null;
      const avatarUrl =
        typeof meta.avatar_url === "string" && meta.avatar_url.trim()
          ? meta.avatar_url.trim()
          : null;

      if (role !== "technician") {
        return {
          id: sessionUser.id,
          email,
          fullName,
          role,
          consentAt,
          avatarUrl,
          phone,
        };
      }

      const rawTrade =
        syncedTech?.trade_category ??
        meta.trade_category ??
        pending?.tradeCategory;
      const tradeCategory: TradeCategory =
        rawTrade === "ac" || rawTrade === "plumbing" || rawTrade === "electrical"
          ? rawTrade
          : "ac";
      const specialty =
        syncedTech?.specialty ||
        (typeof meta.specialty === "string" && meta.specialty.trim()
          ? meta.specialty.trim()
          : pending?.specialty || "AC Specialist");
      const serviceArea =
        syncedTech?.area ||
        (typeof meta.area_label === "string" && meta.area_label.trim()
          ? meta.area_label.trim()
          : typeof meta.service_area === "string" && meta.service_area.trim()
            ? meta.service_area.trim()
            : pending?.serviceArea || "Service Area");
      const privateBaseAddress =
        typeof meta.private_base_address === "string" &&
        meta.private_base_address.trim()
          ? meta.private_base_address.trim()
          : pending?.privateBaseAddress || null;
      const metaBaseCoords = parseTechnicianBaseLocation({
        areaLabel: serviceArea,
        privateBaseAddress: privateBaseAddress || "",
        coords: meta.base_coords ?? pending?.baseCoords,
        serviceRadiusKm: meta.service_radius_km ?? pending?.serviceRadiusKm,
      });
      const baseCoords = metaBaseCoords?.coords ?? pending?.baseCoords ?? null;
      const serviceRadiusKm = normalizeServiceRadiusKm(
        meta.service_radius_km ?? pending?.serviceRadiusKm,
        DEFAULT_TECH_RADIUS_KM
      );
      const experienceYears =
        typeof meta.experience_years === "string" && meta.experience_years.trim()
          ? meta.experience_years.trim()
          : pending?.experienceYears || null;
      const certification =
        typeof meta.certification === "string" && meta.certification.trim()
          ? meta.certification.trim()
          : pending?.certification || null;
      const ktpPhotoUrl =
        typeof meta.ktp_photo_url === "string" && meta.ktp_photo_url.trim()
          ? meta.ktp_photo_url.trim()
          : pending?.ktpPhotoUrl || null;
      const recommenderName =
        typeof meta.recommender_name === "string" && meta.recommender_name.trim()
          ? meta.recommender_name.trim()
          : pending?.recommenderName || null;
      const recommenderPhone =
        typeof meta.recommender_phone === "string" &&
        meta.recommender_phone.trim()
          ? meta.recommender_phone.trim()
          : pending?.recommenderPhone || null;

      const isVerified =
        typeof syncedTech?.is_verified === "boolean"
          ? syncedTech.is_verified
          : meta.verification_status === "VERIFIED" ||
              meta.verification_status === "APPROVED"
            ? true
            : false;

      const rawVerificationStatus =
        syncedTech?.verification_status ||
        (typeof meta.verification_status === "string"
          ? meta.verification_status
          : null);
      const verificationStatus: AuthUserView["verificationStatus"] = isVerified
        ? "APPROVED"
        : rawVerificationStatus === "REJECTED"
          ? "REJECTED"
          : "PENDING_REVIEW";
      const rejectionReason =
        typeof syncedTech?.rejection_reason === "string" &&
        syncedTech.rejection_reason.trim()
          ? syncedTech.rejection_reason.trim()
          : typeof meta.rejection_reason === "string" &&
              meta.rejection_reason.trim()
            ? meta.rejection_reason.trim()
            : null;

      return {
        id: sessionUser.id,
        email,
        fullName,
        role,
        consentAt,
        avatarUrl,
        phone,
        tradeCategory,
        specialty,
        serviceArea,
        privateBaseAddress,
        baseCoords,
        serviceRadiusKm,
        experienceYears,
        certification,
        ktpPhotoUrl,
        recommenderName,
        recommenderPhone,
        isVerified,
        technicianId:
          typeof syncedTech?.id === "string" && syncedTech.id.trim()
            ? syncedTech.id.trim()
            : authUserRef.current?.id === sessionUser.id
              ? authUserRef.current.technicianId ?? null
              : null,
        verificationStatus,
        rejectionReason,
      };
    },
    []
  );

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active || !data.session?.user) return;
        const baseUser = buildAuthUserView(data.session.user);
        applyAuthenticatedUser(baseUser);
        if (baseUser.role === "technician" && data.session.access_token) {
          const syncRes = await fetch("/api/auth/sync-profile", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.session.access_token}`,
            },
            body: JSON.stringify({ role: "technician" }),
          }).catch(() => null);
          const syncJson = syncRes
            ? ((await syncRes.json().catch(() => null)) as {
                ok?: boolean;
                data?: {
                  technician_id?: string;
                  technician?: {
                    id?: string;
                    is_verified?: boolean;
                    trade_category?: TradeCategory;
                    specialty?: string;
                    area?: string;
                    verification_status?: string;
                    rejection_reason?: string | null;
                  };
                };
              } | null)
            : null;
          if (active && syncJson?.ok && syncJson.data?.technician) {
            const techSynced = {
              ...syncJson.data.technician,
              id: syncJson.data.technician.id || syncJson.data.technician_id,
            };
            applyAuthenticatedUser(
              buildAuthUserView(data.session.user, {
                syncedTech: techSynced,
              })
            );
          }
        }
      })
      .catch(() => {
        // Ignore offline/unconfigured auth session check
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        if (session?.user) {
          applyAuthenticatedUser(buildAuthUserView(session.user));
        } else {
          authUserRef.current = null;
          setAuthUser(null);
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [applyAuthenticatedUser, buildAuthUserView]);

  useEffect(() => {
    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== "undefined" &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      liveGpsActiveRef.current = false;
    };
  }, []);

  const notifCounterRef = useRef(10);
  const payoutCounterRef = useRef(10);

  const nextNotifId = () => {
    notifCounterRef.current += 1;
    return `n-${Date.now()}-${notifCounterRef.current}`;
  };

  // Hydrate client preferences after mount without SSR mismatch
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const storedHome = loadSavedHomeLocation();
        if (storedHome) {
          setSavedHomeLocation(storedHome);
        }
        const storedReviews = loadLocalDynamicReviews();
        if (storedReviews.length > 0) {
          dynamicReviewsRef.current = storedReviews;
          setDynamicReviews(storedReviews);
        }
        const storedTechBases = loadTechBaseOverrides();
        if (Object.keys(storedTechBases).length > 0) {
          techBaseOverridesRef.current = storedTechBases;
          setTechBaseOverrides(storedTechBases);
        }
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
          setState((prev) => ({
            ...prev,
            ...parsed,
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
            userLocation: resolveInitialUserLocation({
              persistedOrderLocation:
                parsed.userLocation?.area && parsed.userLocation?.address
                  ? {
                      ...prev.userLocation,
                      ...parsed.userLocation,
                    }
                  : null,
              savedHomeLocation: storedHome,
              fallbackLocation: prev.userLocation,
            }),
            triageInput: (() => {
              const merged = {
                ...prev.triageInput,
                ...(parsed.triageInput || {}),
              };
              if (
                merged.photoFileName === "AC Leaking Demo.jpg" &&
                merged.photoUrl === "/demo/ac-leaking.jpg"
              ) {
                return { ...merged, photoUrl: "", photoFileName: "" };
              }
              return merged;
            })(),
            triageResult: parsed.triageResult
              ? {
                  trade_category:
                    parsed.triageResult.trade_category ??
                    prev.triageResult.trade_category,
                  issue_summary:
                    parsed.triageResult.issue_summary ??
                    prev.triageResult.issue_summary,
                  safety_alert:
                    parsed.triageResult.safety_alert !== undefined
                      ? parsed.triageResult.safety_alert
                      : prev.triageResult.safety_alert,
                  symptom_checklist:
                    parsed.triageResult.symptom_checklist ??
                    prev.triageResult.symptom_checklist,
                  estimated_price_min:
                    parsed.triageResult.estimated_price_min ??
                    prev.triageResult.estimated_price_min,
                  estimated_price_max:
                    parsed.triageResult.estimated_price_max ??
                    prev.triageResult.estimated_price_max,
                  job_brief:
                    parsed.triageResult.job_brief ?? prev.triageResult.job_brief,
                  is_hazard:
                    typeof parsed.triageResult.is_hazard === "boolean"
                      ? parsed.triageResult.is_hazard
                      : Boolean(parsed.triageResult.safety_alert),
                  ...(typeof parsed.triageResult.hazard_score === "number"
                    ? { hazard_score: parsed.triageResult.hazard_score }
                    : {}),
                  ...(Array.isArray(parsed.triageResult.hazard_reasons)
                    ? { hazard_reasons: parsed.triageResult.hazard_reasons }
                    : {}),
                  ...(parsed.triageResult.decision_source
                    ? { decision_source: parsed.triageResult.decision_source }
                    : {}),
                  ...(typeof parsed.triageResult.threshold_used === "number"
                    ? { threshold_used: parsed.triageResult.threshold_used }
                    : {}),
                  ...(Array.isArray(parsed.triageResult.matched_safety_rules)
                    ? {
                        matched_safety_rules:
                          parsed.triageResult.matched_safety_rules,
                      }
                    : {}),
                }
              : prev.triageResult,
            inspectionReport: {
              ...prev.inspectionReport,
              ...(parsed.inspectionReport || {}),
            },
            notifications:
              Array.isArray(parsed.notifications) &&
              parsed.notifications.length > 0
                ? prependNotifications([], parsed.notifications)
                : prev.notifications,
            countdownSeconds: Math.max(
              0,
              parsed.countdownSeconds ?? prev.countdownSeconds
            ),
            qrisSeconds: Math.max(0, parsed.qrisSeconds ?? prev.qrisSeconds),
          }));
        } else if (storedHome) {
          const initialLoc: UserLocationState = {
            area: storedHome.area,
            address: storedHome.address,
            coords: { ...storedHome.coords },
          };
          stateRef.current = { ...stateRef.current, userLocation: initialLoc };
          setState((prev) => ({
            ...prev,
            userLocation: initialLoc,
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

  // Live countdown ticker clamped at 00:00 (only transitions locally after active wait)
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        const nextCountdown =
          prev.bookingStage === "waiting_confirmation" && prev.countdownSeconds > 0
            ? prev.countdownSeconds - 1
            : prev.countdownSeconds;
        const nextQris = prev.qrisSeconds > 0 ? prev.qrisSeconds - 1 : 0;

        if (
          nextCountdown === prev.countdownSeconds &&
          nextQris === prev.qrisSeconds
        ) {
          return prev;
        }

        return {
          ...prev,
          countdownSeconds: nextCountdown,
          qrisSeconds: nextQris,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const refreshTechnicians = useCallback(
    async (
      category?: TradeCategory | "all",
      coordsOverride?: { lat: number; lng: number },
      options?: { scope?: "nearby" | "all" }
    ) => {
      setLoadingTechnicians(true);
      try {
        const coords = coordsOverride ?? stateRef.current.userLocation.coords;
        const params = new URLSearchParams();
        if (category && category !== "all") {
          params.set("category", category);
        }
        if (coords) {
          params.set("lat", String(coords.lat));
          params.set("lng", String(coords.lng));
        }
        if (options?.scope === "all") {
          params.set("scope", "all");
        }
        const qs = params.toString();
        const res = await authFetch(`/api/technicians${qs ? `?${qs}` : ""}`, {
          cache: "no-store",
        });
        const json = await parseApiJson<TechnicianDirectoryRecord[]>(res);
        if (json.ok) {
          const rawList = Array.isArray(json.data)
            ? json.data
            : Array.isArray(json.technicians)
              ? json.technicians
              : [];

          const origin = coords ?? DEPOK_PILOT_CENTER;
          const overrides = techBaseOverridesRef.current;
          const localReviews = dynamicReviewsRef.current;

          const enriched = rawList.map((tech) => {
            const override = overrides[tech.id];
            const effectiveLocation = override?.coords ?? tech.location;
            const effectiveRadius =
              override?.serviceRadiusKm ??
              tech.service_radius_km ??
              DEFAULT_PILOT_TECH_RADIUS_KM;
            const effectiveArea = override?.areaLabel || tech.area;
            const effectiveDist =
              override?.coords && origin
                ? Math.round(
                    haversineKm(
                      origin.lat,
                      origin.lng,
                      override.coords.lat,
                      override.coords.lng
                    ) * 100
                  ) / 100
                : tech.distance_km;

            const combinedSubmitted = [
              ...localReviews.filter((r) => r.technician_id === tech.id),
              ...(tech.recent_reviews ?? []),
            ];
            const reviewSummary = computeTechnicianReviewSummary({
              techId: tech.id,
              baselineRating: tech.rating,
              baselineCount: tech.jobs_count,
              submittedReviews: combinedSubmitted,
              tradeCategory: tech.trade_category,
            });

            return {
              ...tech,
              avatar_url:
                resolveTechnicianAvatarUrl(tech.id, tech.avatar_url) ?? null,
              area: effectiveArea,
              location: effectiveLocation,
              distance_km: effectiveDist,
              service_radius_km: effectiveRadius,
              rating:
                combinedSubmitted.length > 0
                  ? reviewSummary.averageRating
                  : tech.rating,
              review_count: reviewSummary.totalReviews,
              rating_distribution: reviewSummary.distribution,
              recent_reviews: combinedSubmitted,
            };
          });

          const list =
            options?.scope === "all"
              ? enriched
              : enriched.filter((t) => {
                  const isWithinHub = t.distance_km <= SERVICE_RADIUS_KM;
                  if (!isWithinHub) return true;
                  return isWithinTechnicianRadius(
                    t.distance_km,
                    t.service_radius_km
                  );
                });

          if (!category || category === "all") {
            setLiveTechnicians(list);
          }
          // Sync active technician profile / schedule blocks if loaded
          const activeTechId = stateRef.current.selectedTechId;
          const matchedTech =
            list.find((t) => t.id === activeTechId) ||
            list.find((t) => t.id === FALLBACK_TECHNICIANS[0].id);
          if (matchedTech) {
            setState((prev) => ({
              ...prev,
              selectedTechDistance:
                matchedTech.id === prev.selectedTechId
                  ? matchedTech.distance_km
                  : prev.selectedTechDistance,
              weeklyHours: matchedTech.weekly_hours || prev.weeklyHours,
              techSchedule: matchedTech.slots.map((s) => ({
                id: s.id,
                timeRange: s.label,
                status: s.has_active_booking
                  ? "booked"
                  : s.is_locked
                    ? "blocked"
                    : "available",
                bookingLabel: s.has_active_booking
                  ? `Booked • ${prev.homeownerProfile.fullName}`
                  : s.is_locked
                    ? "Blocked (Offline Job)"
                    : undefined,
              })),
            }));
          }
          return list;
        }
        return [];
      } catch {
        return [];
      } finally {
        setLoadingTechnicians(false);
      }
    },
    [authFetch]
  );

  const refreshBookings = useCallback(
    async (
      roleOverride?: UserRole,
      options?: { silent?: boolean; throwOnError?: boolean }
    ): Promise<EnrichedBooking[]> => {
      if (!options?.silent) {
        setLoadingBookings(true);
      }
      try {
        const role = roleOverride || stateRef.current.activeRole;
        const currentAuth = authUserRef.current;
        const isSignedInHomeowner =
          Boolean(currentAuth) && currentAuth?.role === "homeowner";
        const isSignedInTechnician =
          Boolean(currentAuth) && currentAuth?.role === "technician";

        const activeHomeownerId = isSignedInHomeowner
          ? currentAuth!.id
          : DEMO_USERS.homeowner.id;

        let userId: string | null = null;
        if (role === "homeowner") {
          userId = activeHomeownerId;
        } else if (isSignedInTechnician) {
          userId = currentAuth?.technicianId || null;
        } else {
          userId = stateRef.current.selectedTechId || FALLBACK_TECHNICIANS[0].id;
        }

        // Real signed-in technician whose technicians.id is not synced yet: return clean empty list (never Pak Budi)
        if (!userId) {
          setLiveBookings([]);
          setLiveBookingsRole(role);
          return [];
        }

        const res = await authFetch(
          `/api/bookings?role=${role}&userId=${encodeURIComponent(userId)}`,
          { cache: "no-store" }
        );
        if (!res.ok && options?.throwOnError) {
          throw new Error(
            "Could not refresh your bookings right now. Please try again."
          );
        }
        const json = await parseApiJson<EnrichedBooking[]>(res);
        if (!json.ok && options?.throwOnError) {
          throw new Error(json.error || "Bookings sync failed");
        }
        let list = json.ok && Array.isArray(json.data) ? json.data : [];

        // Demo Mode ONLY: if switching to technician view after rebooking or with default selectedTechId,
        // inspect Demo homeowner's active booking so the current demo booking stays synced.
        if (role === "technician" && list.length === 0 && !currentAuth) {
          const hoRes = await authFetch(
            `/api/bookings?role=homeowner&userId=${encodeURIComponent(
              DEMO_USERS.homeowner.id
            )}`,
            { cache: "no-store" }
          );
          const hoJson = await parseApiJson<EnrichedBooking[]>(hoRes);
          if (hoJson.ok && Array.isArray(hoJson.data) && hoJson.data.length > 0) {
            const latestOwnerBooking = hoJson.data[0];
            const techRes = await authFetch(
              `/api/bookings?role=technician&userId=${encodeURIComponent(
                latestOwnerBooking.technician_id
              )}`,
              { cache: "no-store" }
            );
            const techJson = await parseApiJson<EnrichedBooking[]>(techRes);
            if (techJson.ok && Array.isArray(techJson.data)) {
              list = techJson.data;
            }
          }
        }

        setLiveBookings(list);
        setLiveBookingsRole(role);

        if (list.length > 0) {
          const isDismissedTop =
            !stateRef.current.activeBookingId &&
            Boolean(stateRef.current.dismissedBookingId) &&
            list[0].id === stateRef.current.dismissedBookingId;
          if (!isDismissedTop) {
            const TERMINAL = new Set<BookingStatus>([
              "COMPLETED",
              "HANDOVER_COMPLETED",
              "REFUNDED",
              "CANCELLED",
            ]);
            const matched = list.find(
              (b) => b.id === stateRef.current.activeBookingId
            );
            const newestActive = list.find((b) => !TERMINAL.has(b.status));
            const current =
              matched && (!TERMINAL.has(matched.status) || !newestActive)
                ? matched
                : newestActive || list[0];
            setState((prev) => applyBookingToState(prev, current));
          }
        } else {
          setState((prev) => ({
            ...prev,
            activeBookingId: null,
            bookingStage: "idle",
            completionStatus: "pending_confirm",
            serverTotalQuote: null,
            serverRemainingAmount: null,
            issueReport: null,
            escrowReleased: false,
            pendingPayout: 0,
            inspectionReport: { ...DEFAULT_STATE.inspectionReport },
          }));
        }

        return list;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        return [];
      } finally {
        if (!options?.silent) {
          setLoadingBookings(false);
        }
      }
    },
    [authFetch]
  );

  const runSingleFlight = useCallback(
    async <T,>(
      fn: () => Promise<ActionResult<T>>
    ): Promise<ActionResult<T>> => {
      if (mutationLockRef.current) {
        return {
          ok: false,
          error: "Please wait while we finish your previous action.",
          code: "IN_FLIGHT",
        };
      }
      mutationLockRef.current = true;
      setIsMutating(true);
      try {
        return await fn();
      } finally {
        mutationLockRef.current = false;
        setIsMutating(false);
      }
    },
    []
  );

  const handleMutationFailure = useCallback(
    async (
      res: Response,
      json: { error?: string; code?: string },
      roleToSync?: UserRole
    ): Promise<ActionResult> => {
      if (res.status === 401) {
        const sessionMsg = "Your session ended. Please sign in again to continue.";
        showSyncNotice(sessionMsg);
        return {
          ok: false,
          error: sessionMsg,
          code: json.code || "AUTH_REQUIRED",
        };
      }
      if (res.status === 409) {
        showSyncNotice("Booking status updated — syncing latest view");
        await refreshBookings(roleToSync);
        return {
          ok: false,
          error: "Booking status updated — syncing latest view",
          code: json.code || "CONFLICT_SYNCED",
        };
      }
      return {
        ok: false,
        error: json.error || "Something went wrong. Please try again.",
        code: json.code,
      };
    },
    [refreshBookings, showSyncNotice]
  );

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      void refreshTechnicians("all");
      void refreshBookings();
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, refreshTechnicians, refreshBookings]);

  const setActiveRole = useCallback((role: UserRole) => {
    setState((prev) => ({ ...prev, activeRole: role }));
  }, []);

  const setIsOnline = useCallback((online: boolean) => {
    setState((prev) => {
      const next = { ...prev, isOnline: online };
      stateRef.current = next;
      try {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const clearGpsWatcher = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastGpsFixRef.current = null;
    lastGeocodeFixRef.current = null;
    liveGpsActiveRef.current = false;
    setLiveGpsActive(false);
    setLiveGpsLoading(false);
  }, []);

  const setUserLocation = useCallback(
    (loc: UserLocationState) => {
      clearGpsWatcher();
      setLiveGpsError(null);
      stateRef.current = { ...stateRef.current, userLocation: loc };
      setState((prev) => ({ ...prev, userLocation: loc }));
      if (loc.coords) {
        void refreshTechnicians("all", loc.coords);
      }
    },
    [clearGpsWatcher, refreshTechnicians]
  );

  const saveHomeLocation = useCallback(
    async (
      loc: UserLocationState,
      options?: { applyToCurrentOrder?: boolean }
    ): Promise<SavedHomeLocation> => {
      const saved = createSavedHomeLocation(
        {
          area: loc.area || DEPOK_PILOT_LOCATION.area,
          address: loc.address || DEPOK_PILOT_LOCATION.address,
          coords: loc.coords ?? DEPOK_PILOT_CENTER,
        },
        DEPOK_PILOT_CENTER
      );
      saveHomeLocationToStorage(saved);
      setSavedHomeLocation(saved);

      if (options?.applyToCurrentOrder !== false) {
        setUserLocation({
          area: saved.area,
          address: saved.address,
          coords: { ...saved.coords },
        });
      }

      if (authUserRef.current) {
        void supabase.auth
          .updateUser({
            data: { saved_home_location: saved },
          })
          .catch(() => null);
      }

      return saved;
    },
    [setUserLocation]
  );

  const clearSavedHomeLocation = useCallback(async (): Promise<void> => {
    clearHomeLocationFromStorage();
    setSavedHomeLocation(null);
    if (authUserRef.current) {
      void supabase.auth
        .updateUser({
          data: { saved_home_location: null },
        })
        .catch(() => null);
    }
  }, []);

  const stopLiveGps = useCallback(
    (switchToDepokPilot = false) => {
      clearGpsWatcher();
      setLiveGpsError(null);
      if (switchToDepokPilot) {
        stateRef.current = {
          ...stateRef.current,
          userLocation: DEPOK_PILOT_LOCATION,
        };
        setState((prev) => ({ ...prev, userLocation: DEPOK_PILOT_LOCATION }));
        void refreshTechnicians("all", DEPOK_PILOT_LOCATION.coords);
      }
    },
    [clearGpsWatcher, refreshTechnicians]
  );

  const startLiveGps = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLiveGpsError(
        "GPS is unavailable in this browser. Using your selected city preset."
      );
      return;
    }

    clearGpsWatcher();
    setLiveGpsLoading(true);
    setLiveGpsError(null);
    liveGpsActiveRef.current = true;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (!liveGpsActiveRef.current) return;
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const nextCoords = { lat, lng };

        setLiveGpsActive(true);
        setLiveGpsLoading(false);
        setLiveGpsError(null);

        const prevFix = lastGpsFixRef.current;
        const movedEnough =
          !prevFix ||
          haversineMeters(prevFix.lat, prevFix.lng, lat, lng) > 50;

        if (movedEnough) {
          lastGpsFixRef.current = nextCoords;
          const nextLoc: UserLocationState = {
            ...stateRef.current.userLocation,
            coords: nextCoords,
          };
          stateRef.current = { ...stateRef.current, userLocation: nextLoc };
          setState((prev) => ({
            ...prev,
            userLocation: { ...prev.userLocation, coords: nextCoords },
          }));
          void refreshTechnicians("all", nextCoords);

          const prevGeocode = lastGeocodeFixRef.current;
          const shouldGeocode =
            !prevGeocode ||
            haversineMeters(prevGeocode.lat, prevGeocode.lng, lat, lng) > 150;

          if (shouldGeocode) {
            lastGeocodeFixRef.current = nextCoords;
            void reverseGeocodeNominatim(lat, lng).then(({ area, address }) => {
              if (!liveGpsActiveRef.current) return;
              const syncedCoords = lastGpsFixRef.current ?? nextCoords;
              const geocodedLoc: UserLocationState = {
                area,
                address,
                coords: syncedCoords,
              };
              stateRef.current = {
                ...stateRef.current,
                userLocation: geocodedLoc,
              };
              setState((prev) => ({ ...prev, userLocation: geocodedLoc }));
            });
          }
        }
      },
      () => {
        clearGpsWatcher();
        setLiveGpsError(
          "Location permission denied or unavailable. Using your selected city preset."
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  }, [clearGpsWatcher, refreshTechnicians]);

  const recordConsent = useCallback((iso?: string) => {
    const timestamp = iso ?? new Date().toISOString();
    setState((prev) => ({ ...prev, consentAt: timestamp }));
  }, []);

  const setTriageInput = useCallback(
    (updater: (prev: TriageInputState) => TriageInputState) => {
      setState((prev) => ({ ...prev, triageInput: updater(prev.triageInput) }));
    },
    []
  );

  const setTriageResult = useCallback((result: HandyTriageResult) => {
    setState((prev) => ({
      ...prev,
      triageResult: result,
      hasActiveScan: true,
    }));
  }, []);

  const invalidateTriage = useCallback(() => {
    setState((prev) => ({
      ...prev,
      triageResult: DEFAULT_TRIAGE_RESULT,
      hasActiveScan: false,
      serviceRequestId: null,
    }));
  }, []);

  const setPreferredTechId = useCallback((techId: string | null) => {
    setState((prev) => ({ ...prev, preferredTechId: techId }));
  }, []);

  const setServiceRequestId = useCallback((id: string | null) => {
    setState((prev) => ({ ...prev, serviceRequestId: id }));
  }, []);

  const selectTechnician = useCallback((tech: TechnicianDirectoryItem) => {
    setState((prev) => ({
      ...prev,
      selectedTechId: tech.id,
      selectedTechName: tech.full_name || tech.name,
      selectedTechInitials: tech.initials || getInitials(tech.name),
      selectedTechAvatarUrl:
        resolveTechnicianAvatarUrl(tech.id, tech.avatar_url) ?? null,
      selectedTechRating: tech.rating,
      selectedTechJobs: tech.jobs_count,
      selectedTechDistance: tech.distance_km,
      selectedTechSpecialty: tech.specialty,
    }));
  }, []);

  const setSelectedSlotId = useCallback((slotId: string) => {
    setState((prev) => ({ ...prev, selectedSlotId: slotId }));
  }, []);

  const setSelectedSlotLabel = useCallback((slotLabel: string) => {
    setState((prev) => ({ ...prev, selectedSlotLabel: slotLabel }));
  }, []);

  const setBookingStage = useCallback((stage: BookingStage) => {
    setState((prev) => ({
      ...prev,
      bookingStage: stage,
      countdownSeconds:
        stage === "waiting_confirmation" ? 900 : prev.countdownSeconds,
    }));
  }, []);

  const resetQrisTimer = useCallback(() => {
    setState((prev) => ({ ...prev, qrisSeconds: 899 }));
  }, []);

  const ensureBookingForCheckout = useCallback(
    async ({
      idempotencyKey,
      consultCreditIdr,
      forceNewRequest,
      requestIdOverride,
    }: {
      idempotencyKey: string;
      consultCreditIdr?: number;
      forceNewRequest?: boolean;
      requestIdOverride?: string | null;
    }): Promise<ActionResult<Booking>> => {
      const snap = stateRef.current;
      const effectiveRequestId = requestIdOverride || snap.serviceRequestId;

      const buildPayload = (includeRequestId: boolean) => ({
        idempotency_key: idempotencyKey,
        technician_id: snap.selectedTechId,
        slot_id: snap.selectedSlotId,
        address: snap.userLocation.address,
        full_address: snap.userLocation.address,
        masked_area: snap.userLocation.area,
        ...(consultCreditIdr === 15000 ? { consult_credit_idr: 15000 } : {}),
        ...(includeRequestId && !forceNewRequest && effectiveRequestId
          ? { request_id: effectiveRequestId }
          : {
              homeowner_id:
                authUserRef.current && authUserRef.current.role === "homeowner"
                  ? authUserRef.current.id
                  : DEMO_USERS.homeowner.id,
              description:
                snap.triageInput.description.trim() ||
                snap.triageResult.issue_summary,
              photo_url: snap.triageInput.photoUrl || "/demo/ac-leaking.jpg",
              ai_triage_json: snap.triageResult,
            }),
      });

      let bookingRes = await authFetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(true)),
      });
      let bookingJson = await parseApiJson<Booking>(bookingRes);

      if (!bookingJson.ok && bookingJson.code === "SERVICE_REQUEST_NOT_FOUND") {
        bookingRes = await authFetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(false)),
        });
        bookingJson = await parseApiJson<Booking>(bookingRes);
      }

      if (!bookingJson.ok || !bookingJson.data) {
        return {
          ok: false,
          error:
            bookingJson.error || "Unable to create booking for this time slot.",
          code: bookingJson.code,
        };
      }

      const createdBooking = bookingJson.data;
      setState((prev) => ({
        ...prev,
        activeBookingId: createdBooking.id,
        dismissedBookingId: null,
        serviceRequestId: createdBooking.request_id,
        reviewSubmitted: false,
        reviewRating: 5,
        reviewComment: "",
      }));

      return { ok: true, data: createdBooking };
    },
    [authFetch]
  );

  const initiateMidtransCharge = useCallback(
    async ({
      bookingId,
      stage,
      method,
      bank,
      consultCreditIdr,
    }: {
      bookingId: string;
      stage: EscrowStage;
      method: PaymentGatewayMethod;
      bank?: PaymentVaBank;
      consultCreditIdr?: number;
    }): Promise<
      ActionResult<{
        mode: "midtrans_sandbox" | "local_fallback";
        reason?: string;
        payment: MidtransChargePaymentView;
      }>
    > => {
      try {
        const res = await authFetch("/api/payments/midtrans/charge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId,
            stage,
            method,
            ...(method === "VA" ? { bank: bank ?? "BCA" } : {}),
            ...(consultCreditIdr === 15000
              ? { consultCredit: 15000 }
              : {}),
          }),
        });
        const json = (await res
          .json()
          .catch(() => null)) as MidtransChargeApiResponse | null;

        if (!res.ok || !json?.ok || !json.payment) {
          return {
            ok: false,
            error: json?.error || "Unable to initiate payment charge.",
            code: json?.code || "MIDTRANS_CHARGE_FAILED",
          };
        }

        return {
          ok: true,
          data: {
            mode: json.mode ?? "local_fallback",
            ...(json.reason ? { reason: json.reason } : {}),
            payment: json.payment,
          },
        };
      } catch {
        return {
          ok: false,
          error: "Network error while creating payment charge.",
          code: "MIDTRANS_NETWORK_ERROR",
        };
      }
    },
    [authFetch]
  );

  const checkMidtransPaymentStatus = useCallback(
    async ({
      orderId,
      stage,
      bookingId,
    }: {
      orderId: string;
      stage: EscrowStage;
      bookingId?: string;
    }): Promise<ActionResult<MidtransStatusApiResponse>> => {
      try {
        const params = new URLSearchParams({
          orderId,
          stage,
        });
        if (bookingId) {
          params.set("bookingId", bookingId);
        }
        const res = await authFetch(
          `/api/payments/midtrans/status?${params.toString()}`,
          { cache: "no-store" }
        );
        const json = (await res
          .json()
          .catch(() => null)) as MidtransStatusApiResponse | null;

        if (!res.ok || !json?.ok) {
          return {
            ok: false,
            error: json?.error || "Unable to check payment status.",
            code: json?.code || "MIDTRANS_STATUS_FAILED",
          };
        }

        if (json.settled) {
          if (stage === "INSPECTION_FEE") {
            setState((prev) => ({
              ...prev,
              bookingStage: "waiting_confirmation",
              completionStatus: "pending_confirm",
              countdownSeconds: 900,
              issueReport: null,
              escrowReleased: false,
              reviewSubmitted: false,
              reviewRating: 5,
              reviewComment: "",
              notifications: prependNotifications(prev.notifications, [
                {
                  id: nextNotifId(),
                  role: "homeowner",
                  icon: "escrow",
                  title: "Inspection Payment Protected",
                  body: `Inspection fee held safely. Waiting for ${prev.selectedTechName} to confirm.`,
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
            await Promise.all([
              refreshBookings("homeowner"),
              refreshTechnicians("all"),
            ]);
          } else {
            setState((prev) => ({
              ...prev,
              bookingStage: "in_progress",
              completionStatus: "pending_confirm",
              escrowReleased: false,
              issueReport: null,
              notifications: prependNotifications(prev.notifications, [
                {
                  id: nextNotifId(),
                  role: "technician",
                  icon: "check",
                  title: "Repair Quote Approved",
                  body: `${prev.homeownerProfile.fullName} settled the protected repair balance. Upload proof once repair is done.`,
                  timeLabel: "Just now",
                  href: "/tech/active-job",
                  read: false,
                },
              ]),
            }));
            await refreshBookings("homeowner");
          }
        }

        return { ok: true, data: json };
      } catch {
        return {
          ok: false,
          error: "Network error while checking payment status.",
          code: "MIDTRANS_STATUS_NETWORK_ERROR",
        };
      }
    },
    [authFetch, refreshBookings, refreshTechnicians]
  );

  const confirmInstantEscrowBackup = useCallback(
    async ({
      bookingId,
      stage,
      method,
      bank,
      consultCreditIdr,
    }: {
      bookingId: string;
      stage: EscrowStage;
      method: PaymentGatewayMethod;
      bank?: PaymentVaBank;
      consultCreditIdr?: number;
    }): Promise<ActionResult> => {
      const paymentMethodCode =
        method === "QRIS" ? "MIDTRANS_QRIS" : `MIDTRANS_VA_${bank ?? "BCA"}`;
      const action =
        stage === "INSPECTION_FEE" ? "pay_inspection" : "approve_quote";

      const escrowRes = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action,
          payment_method: paymentMethodCode,
          ...(consultCreditIdr === 15000
            ? { consult_credit_idr: 15000 }
            : {}),
        }),
      });
      const escrowJson = await parseApiJson(escrowRes);

      if (
        !escrowJson.ok &&
        escrowJson.code !== "INSPECTION_ALREADY_PAID" &&
        escrowJson.code !== "REPAIR_BALANCE_ALREADY_PAID"
      ) {
        return {
          ok: false,
          error: escrowJson.error || "Unable to confirm protected payment.",
          code: escrowJson.code,
        };
      }

      if (stage === "INSPECTION_FEE") {
        setState((prev) => ({
          ...prev,
          activeBookingId: bookingId,
          bookingStage: "waiting_confirmation",
          completionStatus: "pending_confirm",
          countdownSeconds: 900,
          issueReport: null,
          escrowReleased: false,
          reviewSubmitted: false,
          reviewRating: 5,
          reviewComment: "",
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "homeowner",
              icon: "escrow",
              title: "Inspection Payment Secured",
              body: `Rp 35,000 held safely via ${
                method === "QRIS" ? "QRIS Instant" : `${bank ?? "BCA"} Virtual Account`
              }. Waiting for ${prev.selectedTechName}.`,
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
        await Promise.all([
          refreshBookings("homeowner"),
          refreshTechnicians("all"),
        ]);
      } else {
        setState((prev) => ({
          ...prev,
          bookingStage: "in_progress",
          completionStatus: "pending_confirm",
          escrowReleased: false,
          issueReport: null,
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "technician",
              icon: "check",
              title: "Repair Quote Approved",
              body: `${prev.homeownerProfile.fullName} approved the quote. Upload proof once repair is done.`,
              timeLabel: "Just now",
              href: "/tech/active-job",
              read: false,
            },
          ]),
        }));
        await refreshBookings("homeowner");
      }

      return { ok: true, data: escrowJson.data };
    },
    [authFetch, refreshBookings, refreshTechnicians]
  );

  const createBookingAndPayInspection = useCallback(
    async ({
      idempotencyKey,
    }: {
      idempotencyKey: string;
    }): Promise<ActionResult<EnrichedBooking | Booking>> => {
      const snap = stateRef.current;

      const buildPayload = (includeRequestId: boolean) => ({
        idempotency_key: idempotencyKey,
        technician_id: snap.selectedTechId,
        slot_id: snap.selectedSlotId,
        address: snap.userLocation.address,
        full_address: snap.userLocation.address,
        masked_area: snap.userLocation.area,
        ...(includeRequestId && snap.serviceRequestId
          ? { request_id: snap.serviceRequestId }
          : {
              homeowner_id:
                authUserRef.current && authUserRef.current.role === "homeowner"
                  ? authUserRef.current.id
                  : DEMO_USERS.homeowner.id,
              description:
                snap.triageInput.description.trim() ||
                snap.triageResult.issue_summary,
              photo_url: snap.triageInput.photoUrl || "/demo/ac-leaking.jpg",
              ai_triage_json: snap.triageResult,
            }),
      });

      let bookingRes = await authFetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(true)),
      });
      let bookingJson = await parseApiJson<Booking>(bookingRes);

      if (!bookingJson.ok && bookingJson.code === "SERVICE_REQUEST_NOT_FOUND") {
        bookingRes = await authFetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(false)),
        });
        bookingJson = await parseApiJson<Booking>(bookingRes);
      }

      if (!bookingJson.ok || !bookingJson.data) {
        return {
          ok: false,
          error:
            bookingJson.error || "Unable to create booking for this time slot.",
          code: bookingJson.code,
        };
      }

      const createdBooking = bookingJson.data;
      const paymentMethodCode =
        snap.paymentMethod === "qris" ? "SANDBOX_QRIS" : "SANDBOX_VA";

      const escrowRes = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: createdBooking.id,
          action: "pay_inspection",
          payment_method: paymentMethodCode,
        }),
      });
      const escrowJson = await parseApiJson(escrowRes);

      if (!escrowJson.ok && escrowJson.code !== "INSPECTION_ALREADY_PAID") {
        return {
          ok: false,
          error:
            escrowJson.error ||
            "Booking created, but inspection payment failed.",
          code: escrowJson.code,
        };
      }

      setState((prev) => ({
        ...prev,
        activeBookingId: createdBooking.id,
        serviceRequestId: createdBooking.request_id,
        bookingStage: "waiting_confirmation",
        completionStatus: "pending_confirm",
        countdownSeconds: 900,
        issueReport: null,
        escrowReleased: false,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "escrow",
            title: "Inspection Payment Secured",
            body: `Rp 35,000 held safely via ${
              snap.paymentMethod === "qris" ? "QRIS Instant" : "Virtual Account"
            }. Waiting for ${prev.selectedTechName}.`,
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

      await Promise.all([
        refreshBookings("homeowner"),
        refreshTechnicians("all"),
      ]);

      return { ok: true, data: createdBooking };
    },
    [authFetch, refreshBookings, refreshTechnicians]
  );

  const simulatePaymentSuccess = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "waiting_confirmation",
      completionStatus: "pending_confirm",
      issueReport: null,
      countdownSeconds: 900,
      escrowReleased: false,
    }));
  }, []);

  const acceptIncomingJob = useCallback(async (): Promise<ActionResult> => {
    if (isTechnicianPendingVerification(authUserRef.current)) {
      return {
        ok: false,
        error:
          "Your technician account is still under verification review and cannot accept bookings yet.",
        code: "TECHNICIAN_NOT_VERIFIED",
      };
    }
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, action: "accept" }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "technician");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "accepted",
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "check",
            title: `${prev.selectedTechName} Accepted Your Job`,
            body: `Slot ${prev.selectedSlotLabel} confirmed.`,
            timeLabel: "Just now",
            href: "/bookings",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("technician"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const declineIncomingJob = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, action: "decline" }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "technician");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "fallback_rebook",
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "alert",
            title: "1-Tap Rebook Ready",
            body: `${prev.selectedTechName} declined. Your Rp 35,000 carries over with zero extra fee.`,
            timeLabel: "Just now",
            href: "/bookings/fallback",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("homeowner"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const expireBookingSla = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, action: "expire" }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "fallback_rebook",
        countdownSeconds: 0,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "alert",
            title: "15-Min Window Expired",
            body: `${prev.selectedTechName} didn't respond in time. 1-Tap Rebook is ready.`,
            timeLabel: "Just now",
            href: "/bookings/fallback",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("homeowner"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const sendQuote = useCallback(
    async (
      items: QuoteLineItem[]
    ): Promise<
      ActionResult<{ total_quote: number; remaining_amount: number }>
    > => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return {
          ok: false,
          error: "No active booking found. Ask Homeowner to complete checkout first.",
          code: "NO_BOOKING",
        };
      }
      const cleanItems = items
        .filter(
          (i) => i.label.trim() && Number.isFinite(i.amount) && i.amount > 0
        )
        .map((i) => ({
          id: i.id,
          section: i.section,
          label: i.label.trim(),
          amount: Math.round(i.amount),
        }));

      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "submit_quote",
          items: cleanItems,
        }),
      });
      const json = await parseApiJson<{
        total_quote: number;
        remaining_amount: number;
      }>(res);
      if (!json.ok || !json.data) {
        return handleMutationFailure(res, json, "technician") as Promise<
          ActionResult<{ total_quote: number; remaining_amount: number }>
        >;
      }

      const { total_quote, remaining_amount } = json.data;
      setState((prev) => ({
        ...prev,
        quoteItems: cleanItems,
        bookingStage: "quote_sent",
        serverTotalQuote: total_quote,
        serverRemainingAmount: remaining_amount,
        pendingPayout: total_quote,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "quote",
            title: `Itemized Quote from ${prev.selectedTechName}`,
            body: `Total ${formatRupiah(total_quote)} (${formatRupiah(remaining_amount)} remaining after inspection fee).`,
            timeLabel: "Just now",
            href: "/bookings/quote",
            read: false,
          },
        ]),
      }));
      await refreshBookings("technician");
      return { ok: true, data: { total_quote, remaining_amount } };
    },
    [authFetch, handleMutationFailure, refreshBookings]
  );

  const approveQuote = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const snap = stateRef.current;
      if (!snap.activeBookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const paymentMethodCode =
        snap.paymentMethod === "qris" ? "SANDBOX_QRIS" : "SANDBOX_VA";
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: snap.activeBookingId,
          action: "approve_quote",
          payment_method: paymentMethodCode,
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "in_progress",
        completionStatus: "pending_confirm",
        escrowReleased: false,
        issueReport: null,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "technician",
            icon: "check",
            title: "Repair Quote Approved",
            body: `${prev.homeownerProfile.fullName} approved the quote. Upload proof once repair is done.`,
            timeLabel: "Just now",
            href: "/tech/active-job",
            read: false,
          },
        ]),
      }));
      await refreshBookings("homeowner");
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]);

  const declineQuote = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "decline_quote",
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "declined_report_required",
        inspectionReport: { ...prev.inspectionReport, submitted: false },
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "technician",
            icon: "alert",
            title: "Quote Declined: Handover Report Needed",
            body: "Submit your structured handover report for homeowner review to release the Rp 35,000 fee.",
            timeLabel: "Just now",
            href: "/tech/inspection-report",
            read: false,
          },
        ]),
      }));
      await refreshBookings("homeowner");
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]);

  const markRepairComplete = useCallback(
    async (completionPhotoUrl: string): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        const bookingId = stateRef.current.activeBookingId;
        if (!bookingId) {
          return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
        }
        const res = await authFetch("/api/bookings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            action: "mark_complete",
            completion_photo_url: completionPhotoUrl.trim(),
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          return handleMutationFailure(res, json, "technician");
        }
        setState((prev) => ({
          ...prev,
          bookingStage: "pending_confirmation",
          completionStatus: "pending_confirm",
          completionPhotoUrl: completionPhotoUrl.trim(),
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "homeowner",
              icon: "check",
              title: "Repair Marked Complete",
              body: `${prev.selectedTechName} uploaded proof. Confirm completion to release payment.`,
              timeLabel: "Just now",
              href: "/bookings/complete",
              read: false,
            },
          ]),
        }));
        await refreshBookings("technician");
        return { ok: true, data: json.data };
      });
    },
    [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]
  );

  const reopenQuoteDemo = useCallback(() => {
    setState((prev) => ({
      ...prev,
      bookingStage: "quote_sent",
    }));
  }, []);

  const rebookWithTechnician = useCallback(
    async (tech: {
      id: string;
      name: string;
      initials: string;
      rating: number;
      distanceKm: number;
      slotId: string;
      slotLabel: string;
    }): Promise<ActionResult> => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "rebook",
          new_technician_id: tech.id,
          new_slot_id: tech.slotId,
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
        ...prev,
        selectedTechId: tech.id,
        selectedTechName: tech.name,
        selectedTechInitials: tech.initials,
        selectedTechRating: tech.rating,
        selectedTechDistance: tech.distanceKm,
        selectedSlotId: tech.slotId,
        selectedSlotLabel: tech.slotLabel,
        bookingStage: "waiting_confirmation",
        completionStatus: "pending_confirm",
        issueReport: null,
        countdownSeconds: 900,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "check",
            title: `Rebooked with ${tech.name}`,
            body: `Rp 35,000 inspection fee carried over cleanly to slot ${tech.slotLabel}.`,
            timeLabel: "Just now",
            href: "/bookings",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("homeowner"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    },
    [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians]
  );

  const confirmRepairComplete = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "confirm_complete",
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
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
            body: "Payment has been released cleanly.",
            timeLabel: "Just now",
            href: "/bookings/complete",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("homeowner"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const confirmHandoverReport = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "confirm_handover",
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "handover_completed",
        escrowReleased: true,
        pendingPayout: 35000,
        issueReport: null,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "both",
            icon: "escrow",
            title: "Rp 35,000 Inspection Fee Released",
            body: "Handover report approved. You can carry this report to another technician.",
            timeLabel: "Just now",
            href: "/bookings/handover",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("homeowner"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const submitIssueReport = useCallback(
    async (
      report: Omit<IssueReportRecord, "submittedAt">
    ): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        const bookingId = stateRef.current.activeBookingId;
        if (!bookingId) {
          return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
        }
        const res = await authFetch("/api/escrow", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            action: "report_issue",
            category: report.category,
            reason: report.description,
            description: report.description,
            photo_url: report.photoUrl,
            reported_by:
              authUserRef.current && authUserRef.current.role === "homeowner"
                ? authUserRef.current.id
                : DEMO_USERS.homeowner.id,
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          return handleMutationFailure(res, json, "homeowner");
        }
        const fromHandoverOrQuote =
          stateRef.current.bookingStage === "handover_review" ||
          stateRef.current.bookingStage === "quote_sent";
        setState((prev) => ({
          ...prev,
          bookingStage: "disputed",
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
              title: "Payout Paused: Issue Reported",
              body: `Issue reported (${report.category}). Funds are held safely while resolved.`,
              timeLabel: "Just now",
              href: fromHandoverOrQuote
                ? "/bookings/handover"
                : "/bookings/complete",
              read: false,
            },
          ]),
        }));
        await refreshBookings("homeowner");
        return { ok: true, data: json.data };
      });
    },
    [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]
  );

  const withdrawIssueReport = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "withdraw_dispute",
        }),
      });
      const json = await parseApiJson<{
        restored_status?: BookingStatus;
      }>(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      const restoredStage =
        json.data?.restored_status === "HANDOVER_REVIEW"
          ? "handover_review"
          : "pending_confirmation";
      setState((prev) => ({
        ...prev,
        bookingStage: restoredStage,
        completionStatus: "pending_confirm",
        escrowReleased: false,
        issueReport: null,
      }));
      await refreshBookings("homeowner");
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]);

  const acceptDisputeRefund = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "accept_refund",
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "technician");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "refunded",
        completionStatus: "pending_confirm",
        escrowReleased: false,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "both",
            icon: "escrow",
            title: "Refund Approved",
            body: "Held payment has been refunded to the homeowner.",
            timeLabel: "Just now",
            href: "/bookings",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("technician"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const escalateDisputeToCs = useCallback(
    async (note?: string): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        const bookingId = stateRef.current.activeBookingId;
        if (!bookingId) {
          return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
        }
        const res = await authFetch("/api/escrow", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            action: "escalate_cs",
            ...(note?.trim() ? { note: note.trim() } : {}),
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          return handleMutationFailure(res, json, "technician");
        }
        setState((prev) => ({
          ...prev,
          bookingStage: "under_cs_review",
          completionStatus: "disputed",
          escrowReleased: false,
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "both",
              icon: "alert",
              title: "Escalated to ToolMate Support",
              body: "Our support team is mediating this case while funds stay protected.",
              timeLabel: "Just now",
              href: "/bookings",
              read: false,
            },
          ]),
        }));
        await refreshBookings("technician");
        return { ok: true, data: json.data };
      });
    },
    [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]
  );

  const cancelAndRefundBooking = useCallback(async (): Promise<ActionResult> => {
    return runSingleFlight(async () => {
      const bookingId = stateRef.current.activeBookingId;
      if (!bookingId) {
        return { ok: false, error: "No active booking found.", code: "NO_BOOKING" };
      }
      const res = await authFetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action: "cancel_refund",
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return handleMutationFailure(res, json, "homeowner");
      }
      setState((prev) => ({
        ...prev,
        bookingStage: "refunded",
        escrowReleased: false,
        notifications: prependNotifications(prev.notifications, [
          {
            id: nextNotifId(),
            role: "homeowner",
            icon: "escrow",
            title: "Instant Full Refund Processed",
            body: "Your Rp 35,000 inspection fee has been refunded.",
            timeLabel: "Just now",
            href: "/bookings",
            read: false,
          },
        ]),
      }));
      await Promise.all([refreshBookings("homeowner"), refreshTechnicians("all")]);
      return { ok: true, data: json.data };
    });
  }, [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]);

  const submitVerifiedReview = useCallback(
    async (
      rating: number,
      tags: string[],
      comment: string,
      quickCheckIn?: string | null
    ): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        if (rating < 1) {
          return { ok: false, error: "Select a star rating from 1 to 5.", code: "INVALID_REVIEW" };
        }
        const bookingId = stateRef.current.activeBookingId;
        if (!bookingId) {
          return {
            ok: false,
            error: "Complete your repair payment before submitting a review.",
            code: "REPAIR_BALANCE_UNPAID",
          };
        }
        const cleanedCheckIn =
          typeof quickCheckIn === "string" && quickCheckIn.trim()
            ? quickCheckIn.trim()
            : null;
        const authorName =
          authUserRef.current?.fullName ||
          stateRef.current.homeownerProfile.fullName ||
          "Verified Homeowner";
        const techId = stateRef.current.selectedTechId;
        const serviceCategory = stateRef.current.triageResult.trade_category;
        const reviewArea = stateRef.current.userLocation.area;

        const res = await authFetch("/api/escrow", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            action: "submit_review",
            rating,
            tags,
            comment: comment.trim(),
            author_name: authorName,
            area: reviewArea,
            service_category: serviceCategory,
            ...(cleanedCheckIn ? { quick_checkin: cleanedCheckIn } : {}),
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          return handleMutationFailure(res, json, "homeowner");
        }

        const newReview: DynamicCustomerReview = {
          id: `rev-${bookingId}`,
          booking_id: bookingId,
          technician_id: techId,
          author_name: authorName,
          area: reviewArea,
          rating,
          comment: comment.trim() || "Completed repair via ToolMate.",
          tags,
          service_category: serviceCategory,
          created_at: new Date().toISOString(),
        };
        const updatedReviews = saveLocalDynamicReview(newReview);
        dynamicReviewsRef.current = updatedReviews;
        setDynamicReviews(updatedReviews);

        setState((prev) => ({
          ...prev,
          reviewSubmitted: true,
          reviewRating: rating,
          reviewQuickCheckIn: cleanedCheckIn,
          reviewTags: tags,
          reviewComment: comment.trim(),
        }));
        await Promise.all([
          refreshBookings("homeowner"),
          refreshTechnicians("all"),
        ]);
        return { ok: true, data: json.data };
      });
    },
    [
      authFetch,
      handleMutationFailure,
      refreshBookings,
      refreshTechnicians,
      runSingleFlight,
    ]
  );

  const submitDisputeClarification = useCallback(
    async (clarification: string): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        const bookingId = stateRef.current.activeBookingId;
        if (!bookingId) {
          return {
            ok: false,
            error: "No active disputed booking found.",
            code: "NO_BOOKING",
          };
        }
        const cleaned = clarification.trim();
        if (cleaned.length < 5) {
          return {
            ok: false,
            error: "Enter a brief clarification (at least 5 characters).",
            code: "MISSING_CLARIFICATION",
          };
        }
        const res = await authFetch("/api/escrow", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            action: "submit_dispute_clarification",
            clarification: cleaned,
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          return handleMutationFailure(res, json, "technician");
        }
        await refreshBookings("technician");
        return { ok: true, data: json.data };
      });
    },
    [authFetch, handleMutationFailure, refreshBookings, runSingleFlight]
  );

  const submitInspectionReport = useCallback(
    async (
      report: Omit<InspectionReportState, "submitted">
    ): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        const bookingId = stateRef.current.activeBookingId;
        if (!bookingId) {
          return {
            ok: false,
            error: "No declined booking found for inspection handover report.",
            code: "NO_BOOKING",
          };
        }
        const res = await authFetch("/api/escrow", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            action: "submit_handover_report",
            photo_url: report.photoUrl,
            root_cause: report.rootCause,
            recommended_parts: report.partsSummary,
            ...(report.checkedComponents?.length
              ? { checked_components: report.checkedComponents }
              : {}),
            ...(report.safetyNotes?.trim()
              ? { safety_notes: report.safetyNotes.trim() }
              : {}),
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          return handleMutationFailure(res, json, "technician");
        }
        setState((prev) => ({
          ...prev,
          bookingStage: "handover_review",
          inspectionReport: { ...report, submitted: true },
          pendingPayout: 35000,
          escrowReleased: false,
          notifications: prependNotifications(prev.notifications, [
            {
              id: nextNotifId(),
              role: "homeowner",
              icon: "escrow",
              title: "Handover Report Ready for Review",
              body: `${prev.selectedTechName} submitted the diagnostic handover report. Review it to release Rp 35,000.`,
              timeLabel: "Just now",
              href: "/bookings/handover",
              read: false,
            },
          ]),
        }));
        await Promise.all([refreshBookings("technician"), refreshTechnicians("all")]);
        return { ok: true, data: json.data };
      });
    },
    [authFetch, handleMutationFailure, refreshBookings, refreshTechnicians, runSingleFlight]
  );

  const toggleScheduleSlot = useCallback(
    async (
      slotId: string,
      nextIsLocked: boolean,
      technicianId?: string
    ): Promise<ActionResult> => {
      const resolvedTechId =
        technicianId ||
        (authUserRef.current?.role === "technician"
          ? authUserRef.current.technicianId || undefined
          : undefined);
      if (authUserRef.current?.role === "technician" && !resolvedTechId) {
        return {
          ok: false,
          error: "Your technician schedule is still loading. Please try again.",
          code: "TECHNICIAN_NOT_READY",
        };
      }
      const res = await authFetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slot_id: slotId,
          is_locked: nextIsLocked,
          ...(resolvedTechId ? { technician_id: resolvedTechId } : {}),
        }),
      });
      const json = await parseApiJson<{ slot?: AvailabilitySlot | null }>(res);
      if (!json.ok) {
        return { ok: false, error: json.error, code: json.code };
      }

      const resolvedLocked =
        typeof json.data?.slot?.is_locked === "boolean"
          ? json.data.slot.is_locked
          : nextIsLocked;

      // Immediately sync local technician slots + schedule blocks so Today toggle flips without reload
      setLiveTechnicians((prev) =>
        prev.map((tech) => {
          const hasSlot = tech.slots.some((s) => s.id === slotId);
          if (!hasSlot) return tech;
          return {
            ...tech,
            slots: tech.slots.map((s) =>
              s.id === slotId
                ? {
                    ...s,
                    is_locked: resolvedLocked,
                    is_available: !resolvedLocked && !s.has_active_booking,
                  }
                : s
            ),
          };
        })
      );

      setState((prev) => ({
        ...prev,
        techSchedule: prev.techSchedule.map((b) => {
          if (b.id !== slotId || b.status === "booked") return b;
          return {
            ...b,
            status: resolvedLocked ? "blocked" : "available",
            bookingLabel: resolvedLocked ? "Blocked (Offline Job)" : undefined,
          };
        }),
      }));

      await refreshTechnicians("all", undefined, { scope: "all" });
      return { ok: true, data: json.data };
    },
    [authFetch, refreshTechnicians]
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

  const setWeeklyHours = useCallback(
    async (hours: string, technicianId?: string): Promise<ActionResult> => {
      const targetTechId =
        technicianId ||
        (authUserRef.current?.role === "technician"
          ? authUserRef.current.technicianId || ""
          : stateRef.current.selectedTechId);
      if (!targetTechId) {
        return {
          ok: false,
          error: "Your technician profile is still loading. Please try again.",
          code: "TECHNICIAN_NOT_READY",
        };
      }
      const res = await authFetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technician_id: targetTechId,
          weekly_hours: hours.trim(),
        }),
      });
      const json = await parseApiJson(res);
      if (!json.ok) {
        return { ok: false, error: json.error, code: json.code };
      }
      setState((prev) => ({ ...prev, weeklyHours: hours.trim() }));
      await refreshTechnicians("all", undefined, { scope: "all" });
      return { ok: true, data: json.data };
    },
    [authFetch, refreshTechnicians]
  );

  const technicianBaseLocation = useMemo<TechnicianBaseLocation>(() => {
    const activeTechId =
      state.selectedTechId || FALLBACK_TECHNICIANS[0].id;
    const override = techBaseOverrides[activeTechId];
    if (override) return override;

    if (authUser?.role === "technician") {
      return {
        areaLabel: authUser.serviceArea || "Service Area",
        privateBaseAddress:
          authUser.privateBaseAddress ||
          "Private base address on file for admin verification",
        coords: authUser.baseCoords || { lat: -6.3688, lng: 106.8337 },
        serviceRadiusKm: normalizeServiceRadiusKm(
          authUser.serviceRadiusKm,
          DEFAULT_TECH_RADIUS_KM
        ),
      };
    }

    const fallbackTech =
      FALLBACK_TECHNICIANS.find((t) => t.id === activeTechId) ??
      FALLBACK_TECHNICIANS[0];
    return {
      areaLabel: fallbackTech.area || "Kukusan, Depok",
      privateBaseAddress: "Jl. Kukusan Raya No. 42, Beji, Depok",
      coords: fallbackTech.location || { lat: -6.3688, lng: 106.8337 },
      serviceRadiusKm:
        fallbackTech.service_radius_km ?? DEFAULT_PILOT_TECH_RADIUS_KM,
    };
  }, [authUser, state.selectedTechId, techBaseOverrides]);

  const updateTechnicianBaseLocation = useCallback(
    async (base: TechnicianBaseLocation): Promise<ActionResult> => {
      const targetTechId =
        stateRef.current.selectedTechId || FALLBACK_TECHNICIANS[0].id;
      const cleaned: TechnicianBaseLocation = {
        areaLabel: base.areaLabel.trim() || "Kukusan, Depok",
        privateBaseAddress: base.privateBaseAddress.trim(),
        coords: {
          lat: Number(base.coords.lat.toFixed(5)),
          lng: Number(base.coords.lng.toFixed(5)),
        },
        serviceRadiusKm: normalizeServiceRadiusKm(
          base.serviceRadiusKm,
          DEFAULT_TECH_RADIUS_KM
        ),
        updatedAt: new Date().toISOString(),
      };

      const nextOverrides = saveTechBaseOverride(targetTechId, cleaned);
      techBaseOverridesRef.current = nextOverrides;
      setTechBaseOverrides(nextOverrides);

      if (authUserRef.current?.role === "technician") {
        try {
          await supabase.auth.updateUser({
            data: {
              area_label: cleaned.areaLabel,
              service_area: cleaned.areaLabel,
              private_base_address: cleaned.privateBaseAddress,
              base_coords: cleaned.coords,
              service_radius_km: cleaned.serviceRadiusKm,
            },
          });
          await authFetch("/api/auth/sync-profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              role: "technician",
              area_label: cleaned.areaLabel,
              service_area: cleaned.areaLabel,
              lat: cleaned.coords.lat,
              lng: cleaned.coords.lng,
              service_radius_km: cleaned.serviceRadiusKm,
            }),
          });
        } catch {
          // Non-fatal in offline mode; local override already persisted
        }
      }

      await refreshTechnicians("all");
      return { ok: true, data: cleaned };
    },
    [authFetch, refreshTechnicians]
  );

  const updateProfileAvatar = useCallback(
    async (avatarUrl: string): Promise<ActionResult> => {
      const cleaned = avatarUrl.trim();
      if (!cleaned) {
        return { ok: false, error: "Invalid profile photo URL." };
      }
      const role = stateRef.current.activeRole;
      setState((prev) => ({
        ...prev,
        ...(role === "technician"
          ? {
              technicianProfile: {
                ...prev.technicianProfile,
                avatarUrl: cleaned,
              },
              selectedTechAvatarUrl: cleaned,
            }
          : {
              homeownerProfile: {
                ...prev.homeownerProfile,
                avatarUrl: cleaned,
              },
            }),
      }));

      if (authUserRef.current) {
        const nextUser: AuthUserView = {
          ...authUserRef.current,
          avatarUrl: cleaned,
        };
        authUserRef.current = nextUser;
        setAuthUser(nextUser);
        try {
          await supabase.auth.updateUser({
            data: { avatar_url: cleaned },
          });
          if (nextUser.role === "technician") {
            await authFetch("/api/auth/sync-profile", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                role: "technician",
                avatar_url: cleaned,
              }),
            });
          }
        } catch {
          // Non-fatal in offline/demo mode
        }
      }

      return { ok: true, data: { avatarUrl: cleaned } };
    },
    [authFetch]
  );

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

  const setSelectedVaBank = useCallback((bank: PaymentVaBank) => {
    setState((prev) => ({ ...prev, selectedVaBank: bank }));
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

  const signInWithPassword = useCallback(
    async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }): Promise<ActionResult<AuthUserView>> => {
      const validation = validateSignInInput({ email, password });
      if (!validation.ok || !validation.data) {
        return {
          ok: false,
          error: validation.error || "Invalid email or password.",
          code: "INVALID_CREDENTIALS",
        };
      }

      setAuthLoading(true);
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: validation.data.email,
          password: validation.data.password,
        });

        if (error || !data.session?.user) {
          const unconfirmed = isEmailNotConfirmedError(error?.message);
          return {
            ok: false,
            error: mapAuthErrorMessage(error?.message, "signin"),
            code: unconfirmed ? "EMAIL_NOT_CONFIRMED" : "AUTH_SIGNIN_FAILED",
          };
        }

        const session = data.session;
        const meta = (session.user.user_metadata ?? {}) as Record<
          string,
          unknown
        >;
        const syncedHome = parseSavedHomeLocation(meta.saved_home_location);
        if (syncedHome) {
          saveHomeLocationToStorage(syncedHome);
          setSavedHomeLocation(syncedHome);
        }
        const role: UserRole = isValidUserRole(meta.role)
          ? meta.role
          : "homeowner";
        const fullName =
          typeof meta.full_name === "string" && meta.full_name.trim()
            ? meta.full_name.trim()
            : validation.data.email.split("@")[0] || "ToolMate User";
        const consentAt =
          typeof meta.consent_at === "string" && meta.consent_at.trim()
            ? meta.consent_at.trim()
            : new Date().toISOString();

        // Sync authenticated account to public.profiles safely
        const syncRes = await fetch("/api/auth/sync-profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            role,
            full_name: fullName,
            consent_at: consentAt,
          }),
        }).catch(() => null);
        const syncJson = syncRes
          ? ((await syncRes.json().catch(() => null)) as {
              ok?: boolean;
              data?: {
                technician_id?: string;
                technician?: {
                  id?: string;
                  is_verified?: boolean;
                  trade_category?: TradeCategory;
                  specialty?: string;
                  area?: string;
                  verification_status?: string;
                  rejection_reason?: string | null;
                };
              };
            } | null)
          : null;

        const syncedTech =
          syncJson?.ok && syncJson.data?.technician
            ? {
                ...syncJson.data.technician,
                id:
                  syncJson.data.technician.id || syncJson.data.technician_id,
              }
            : null;

        const nextUser = buildAuthUserView(session.user, {
          syncedTech,
        });
        applyAuthenticatedUser(nextUser);
        await refreshBookings(role);
        return { ok: true, data: nextUser };
      } catch {
        return {
          ok: false,
          error: "Unable to sign in right now. Please try again.",
          code: "AUTH_NETWORK_ERROR",
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [applyAuthenticatedUser, buildAuthUserView, refreshBookings]
  );

  const signUpWithPassword = useCallback(
    async ({
      fullName,
      email,
      password,
      role,
      phone,
      specialty,
      tradeCategory,
      serviceArea,
      privateBaseAddress,
      baseCoords,
      serviceRadiusKm,
      experienceYears,
      certification,
      ktpPhotoUrl,
      selfieKtpUrl,
      domicileDocUrl,
      skckDocUrl,
      kkDocUrl,
      workToolsUrl,
      portfolioRatingUrl,
      certificationPhotoUrl,
      openToPartnerTraining,
      payoutBankName,
      payoutAccountNumber,
      payoutAccountHolder,
      bankBookUrl,
      recommenderName,
      recommenderPhone,
      agreedTerms,
      consentAt,
    }: {
      fullName: string;
      email: string;
      password: string;
      role: UserRole;
      phone?: string;
      specialty?: string;
      tradeCategory?: TradeCategory;
      serviceArea?: string;
      privateBaseAddress?: string;
      baseCoords?: { lat: number; lng: number };
      serviceRadiusKm?: number;
      experienceYears?: string;
      certification?: string;
      ktpPhotoUrl?: string;
      selfieKtpUrl?: string;
      domicileDocUrl?: string;
      skckDocUrl?: string;
      kkDocUrl?: string;
      workToolsUrl?: string;
      portfolioRatingUrl?: string;
      certificationPhotoUrl?: string;
      openToPartnerTraining?: boolean;
      payoutBankName?: string;
      payoutAccountNumber?: string;
      payoutAccountHolder?: string;
      bankBookUrl?: string;
      recommenderName?: string;
      recommenderPhone?: string;
      agreedTerms: boolean;
      consentAt?: string;
    }): Promise<
      ActionResult<{
        user?: AuthUserView;
        needsEmailConfirmation?: boolean;
      }>
    > => {
      const validation = validateSignUpInput({
        fullName,
        email,
        password,
        role,
        agreedTerms,
      });
      if (!validation.ok || !validation.data) {
        return {
          ok: false,
          error: validation.error || "Check your registration details.",
          code: "INVALID_SIGNUP_INPUT",
        };
      }

      let techFields: ReturnType<typeof validateTechnicianSignupFields>["data"] =
        undefined;
      if (validation.data.role === "technician") {
        const techCheck = validateTechnicianSignupFields({
          phone,
          experienceYears,
          certification,
          ktpPhotoUrl,
          selfieKtpUrl,
          domicileDocUrl,
          skckDocUrl,
          kkDocUrl,
          workToolsUrl,
          portfolioRatingUrl,
          certificationPhotoUrl,
          openToPartnerTraining,
          payoutBankName,
          payoutAccountNumber,
          payoutAccountHolder,
          bankBookUrl,
          recommenderName,
          recommenderPhone,
        });
        if (!techCheck.ok || !techCheck.data) {
          return {
            ok: false,
            error:
              techCheck.error ||
              "Complete all required technician verification fields.",
            code: "INVALID_TECHNICIAN_SIGNUP",
          };
        }
        techFields = techCheck.data;
      }

      const recordedConsent = consentAt || new Date().toISOString();
      setAuthLoading(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: validation.data.email,
          password: validation.data.password,
          options: {
            data: {
              full_name: validation.data.fullName,
              role: validation.data.role,
              ...(techFields
                ? {
                    phone: techFields.phone,
                    experience_years: techFields.experienceYears,
                    ...(techFields.certification
                      ? { certification: techFields.certification }
                      : {}),
                    ktp_photo_url: techFields.ktpPhotoUrl,
                    ...(techFields.selfieKtpUrl
                      ? { selfie_ktp_url: techFields.selfieKtpUrl }
                      : {}),
                    ...(techFields.domicileDocUrl
                      ? { domicile_doc_url: techFields.domicileDocUrl }
                      : {}),
                    ...(techFields.skckDocUrl
                      ? { skck_doc_url: techFields.skckDocUrl }
                      : {}),
                    ...(techFields.kkDocUrl
                      ? { kk_doc_url: techFields.kkDocUrl }
                      : {}),
                    ...(techFields.workToolsUrl
                      ? { work_tools_url: techFields.workToolsUrl }
                      : {}),
                    ...(techFields.portfolioRatingUrl
                      ? { portfolio_rating_url: techFields.portfolioRatingUrl }
                      : {}),
                    ...(techFields.certificationPhotoUrl
                      ? {
                          certification_photo_url:
                            techFields.certificationPhotoUrl,
                        }
                      : {}),
                    ...(typeof techFields.openToPartnerTraining === "boolean"
                      ? {
                          open_to_partner_training:
                            techFields.openToPartnerTraining,
                        }
                      : {}),
                    ...(techFields.payoutBankName
                      ? { payout_bank_name: techFields.payoutBankName }
                      : {}),
                    ...(techFields.payoutAccountNumber
                      ? {
                          payout_account_number: techFields.payoutAccountNumber,
                        }
                      : {}),
                    ...(techFields.payoutAccountHolder
                      ? {
                          payout_account_holder: techFields.payoutAccountHolder,
                        }
                      : {}),
                    ...(techFields.bankBookUrl
                      ? { bank_book_url: techFields.bankBookUrl }
                      : {}),
                    recommender_name: techFields.recommenderName,
                    recommender_phone: techFields.recommenderPhone,
                    verification_status: "PENDING_REVIEW",
                  }
                : {}),
              ...(specialty?.trim() ? { specialty: specialty.trim() } : {}),
              ...(tradeCategory ? { trade_category: tradeCategory } : {}),
              ...(serviceArea?.trim()
                ? {
                    service_area: serviceArea.trim(),
                    area_label: serviceArea.trim(),
                  }
                : {}),
              ...(privateBaseAddress?.trim()
                ? { private_base_address: privateBaseAddress.trim() }
                : {}),
              ...(baseCoords ? { base_coords: baseCoords } : {}),
              ...(typeof serviceRadiusKm === "number"
                ? {
                    service_radius_km: normalizeServiceRadiusKm(
                      serviceRadiusKm,
                      DEFAULT_TECH_RADIUS_KM
                    ),
                  }
                : {}),
              consent_at: recordedConsent,
            },
          },
        });

        if (error) {
          return {
            ok: false,
            error: mapAuthErrorMessage(error.message, "signup"),
            code: "AUTH_SIGNUP_FAILED",
          };
        }

        if (data.session?.user) {
          clearPendingVerification();
          const syncRes = await fetch("/api/auth/sync-profile", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.session.access_token}`,
            },
            body: JSON.stringify({
              role: validation.data.role,
              full_name: validation.data.fullName,
              ...(techFields
                ? {
                    phone: techFields.phone,
                    experience_years: techFields.experienceYears,
                    ...(techFields.certification
                      ? { certification: techFields.certification }
                      : {}),
                    ktp_photo_url: techFields.ktpPhotoUrl,
                    ...(techFields.selfieKtpUrl
                      ? { selfie_ktp_url: techFields.selfieKtpUrl }
                      : {}),
                    ...(techFields.domicileDocUrl
                      ? { domicile_doc_url: techFields.domicileDocUrl }
                      : {}),
                    ...(techFields.skckDocUrl
                      ? { skck_doc_url: techFields.skckDocUrl }
                      : {}),
                    ...(techFields.kkDocUrl
                      ? { kk_doc_url: techFields.kkDocUrl }
                      : {}),
                    ...(techFields.workToolsUrl
                      ? { work_tools_url: techFields.workToolsUrl }
                      : {}),
                    ...(techFields.portfolioRatingUrl
                      ? { portfolio_rating_url: techFields.portfolioRatingUrl }
                      : {}),
                    ...(techFields.certificationPhotoUrl
                      ? {
                          certification_photo_url:
                            techFields.certificationPhotoUrl,
                        }
                      : {}),
                    ...(typeof techFields.openToPartnerTraining === "boolean"
                      ? {
                          open_to_partner_training:
                            techFields.openToPartnerTraining,
                        }
                      : {}),
                    ...(techFields.payoutBankName
                      ? { payout_bank_name: techFields.payoutBankName }
                      : {}),
                    ...(techFields.payoutAccountNumber
                      ? {
                          payout_account_number: techFields.payoutAccountNumber,
                        }
                      : {}),
                    ...(techFields.payoutAccountHolder
                      ? {
                          payout_account_holder: techFields.payoutAccountHolder,
                        }
                      : {}),
                    ...(techFields.bankBookUrl
                      ? { bank_book_url: techFields.bankBookUrl }
                      : {}),
                    recommender_name: techFields.recommenderName,
                    recommender_phone: techFields.recommenderPhone,
                  }
                : {}),
              ...(privateBaseAddress?.trim()
                ? { private_base_address: privateBaseAddress.trim() }
                : {}),
              ...(specialty?.trim() ? { specialty: specialty.trim() } : {}),
              ...(tradeCategory ? { trade_category: tradeCategory } : {}),
              ...(serviceArea?.trim()
                ? {
                    service_area: serviceArea.trim(),
                    area_label: serviceArea.trim(),
                  }
                : {}),
              ...(baseCoords
                ? { lat: baseCoords.lat, lng: baseCoords.lng }
                : {}),
              ...(typeof serviceRadiusKm === "number"
                ? {
                    service_radius_km: normalizeServiceRadiusKm(
                      serviceRadiusKm,
                      DEFAULT_TECH_RADIUS_KM
                    ),
                  }
                : {}),
              consent_at: recordedConsent,
            }),
          }).catch(() => null);
          const syncJson = syncRes
            ? ((await syncRes.json().catch(() => null)) as {
                ok?: boolean;
                data?: {
                  technician_id?: string;
                  technician?: {
                    id?: string;
                    is_verified?: boolean;
                    trade_category?: TradeCategory;
                    specialty?: string;
                    area?: string;
                    verification_status?: string;
                    rejection_reason?: string | null;
                  };
                };
              } | null)
            : null;

          const syncedTech =
            syncJson?.ok && syncJson.data?.technician
              ? {
                  ...syncJson.data.technician,
                  id:
                    syncJson.data.technician.id || syncJson.data.technician_id,
                }
              : null;

          const nextUser = buildAuthUserView(data.session.user, {
            syncedTech,
          });
          applyAuthenticatedUser(nextUser);
          if (validation.data.role === "technician") {
            setState((prev) => ({
              ...prev,
              activeRole: "technician",
              selectedTechName: validation.data!.fullName,
              technicianProfile: {
                ...prev.technicianProfile,
                fullName: validation.data!.fullName,
                email: validation.data!.email,
                ...(techFields?.phone ? { phone: techFields.phone } : {}),
                ...(specialty?.trim() ? { specialty: specialty.trim() } : {}),
              },
            }));
          }
          return { ok: true, data: { user: nextUser } };
        }

        savePendingVerification({
          email: validation.data.email,
          role: validation.data.role,
          fullName: validation.data.fullName,
          phone: techFields?.phone,
          specialty: specialty?.trim() || undefined,
          tradeCategory,
          serviceArea: serviceArea?.trim() || undefined,
          privateBaseAddress: privateBaseAddress?.trim() || undefined,
          baseCoords,
          serviceRadiusKm,
          experienceYears: techFields?.experienceYears,
          certification: techFields?.certification || undefined,
          ktpPhotoUrl: techFields?.ktpPhotoUrl,
          selfieKtpUrl: techFields?.selfieKtpUrl,
          domicileDocUrl: techFields?.domicileDocUrl,
          skckDocUrl: techFields?.skckDocUrl,
          kkDocUrl: techFields?.kkDocUrl,
          workToolsUrl: techFields?.workToolsUrl,
          portfolioRatingUrl: techFields?.portfolioRatingUrl,
          certificationPhotoUrl: techFields?.certificationPhotoUrl,
          openToPartnerTraining: techFields?.openToPartnerTraining,
          payoutBankName: techFields?.payoutBankName,
          payoutAccountNumber: techFields?.payoutAccountNumber,
          payoutAccountHolder: techFields?.payoutAccountHolder,
          bankBookUrl: techFields?.bankBookUrl,
          recommenderName: techFields?.recommenderName,
          recommenderPhone: techFields?.recommenderPhone,
          consentAt: recordedConsent,
        });

        return { ok: true, data: { needsEmailConfirmation: true } };
      } catch {
        return {
          ok: false,
          error: mapAuthErrorMessage("network", "signup"),
          code: "AUTH_NETWORK_ERROR",
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [applyAuthenticatedUser, buildAuthUserView]
  );

  const verifySignupOtp = useCallback(
    async ({
      email,
      token,
    }: {
      email: string;
      token: string;
    }): Promise<ActionResult<AuthUserView>> => {
      const normalizedEmail = normalizeEmail(email);
      if (!isValidEmail(normalizedEmail)) {
        return {
          ok: false,
          error: "Enter a valid email address.",
          code: "INVALID_EMAIL",
        };
      }
      const codeCheck = validateOtpCode(token);
      if (!codeCheck.ok || !codeCheck.data) {
        return {
          ok: false,
          error: codeCheck.error || "Enter all 6 digits from your email.",
          code: "INVALID_OTP",
        };
      }

      setAuthLoading(true);
      try {
        const { data, error } = await supabase.auth.verifyOtp({
          email: normalizedEmail,
          token: codeCheck.data,
          type: "signup",
        });

        if (error || !data.session?.user) {
          return {
            ok: false,
            error: mapAuthErrorMessage(error?.message, "verify_otp"),
            code: "AUTH_OTP_FAILED",
          };
        }

        const session = data.session;
        const pending = readPendingVerification();
        const meta = (session.user.user_metadata ?? {}) as Record<
          string,
          unknown
        >;
        const syncedHome = parseSavedHomeLocation(meta.saved_home_location);
        if (syncedHome) {
          saveHomeLocationToStorage(syncedHome);
          setSavedHomeLocation(syncedHome);
        }

        const roleCandidate = meta.role ?? pending?.role;
        const role: UserRole = isValidUserRole(roleCandidate)
          ? roleCandidate
          : "homeowner";
        const fullName =
          typeof meta.full_name === "string" && meta.full_name.trim()
            ? meta.full_name.trim()
            : pending?.fullName ||
              normalizedEmail.split("@")[0] ||
              "ToolMate User";
        const consentAt =
          typeof meta.consent_at === "string" && meta.consent_at.trim()
            ? meta.consent_at.trim()
            : pending?.consentAt || new Date().toISOString();
        const specialty =
          typeof meta.specialty === "string" && meta.specialty.trim()
            ? meta.specialty.trim()
            : pending?.specialty;

        const syncRes = await fetch("/api/auth/sync-profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            role,
            full_name: fullName,
            ...(pending?.phone ? { phone: pending.phone } : {}),
            ...(specialty ? { specialty } : {}),
            ...(pending?.tradeCategory
              ? { trade_category: pending.tradeCategory }
              : {}),
            ...(pending?.serviceArea
              ? {
                  service_area: pending.serviceArea,
                  area_label: pending.serviceArea,
                }
              : {}),
            ...(pending?.baseCoords
              ? { lat: pending.baseCoords.lat, lng: pending.baseCoords.lng }
              : {}),
            ...(typeof pending?.serviceRadiusKm === "number"
              ? { service_radius_km: pending.serviceRadiusKm }
              : {}),
            consent_at: consentAt,
          }),
        }).catch(() => null);
        const syncJson = syncRes
          ? ((await syncRes.json().catch(() => null)) as {
              ok?: boolean;
              data?: {
                technician_id?: string;
                technician?: {
                  id?: string;
                  is_verified?: boolean;
                  trade_category?: TradeCategory;
                  specialty?: string;
                  area?: string;
                  verification_status?: string;
                  rejection_reason?: string | null;
                };
              };
            } | null)
          : null;

        clearPendingVerification();

        const syncedTech =
          syncJson?.ok && syncJson.data?.technician
            ? {
                ...syncJson.data.technician,
                id:
                  syncJson.data.technician.id || syncJson.data.technician_id,
              }
            : null;

        const nextUser = buildAuthUserView(session.user, {
          syncedTech,
          pending,
        });
        applyAuthenticatedUser(nextUser);

        if (role === "technician") {
          setState((prev) => ({
            ...prev,
            activeRole: "technician",
            selectedTechName: fullName,
            technicianProfile: {
              ...prev.technicianProfile,
              fullName,
              email: nextUser.email,
              ...(nextUser.phone ? { phone: nextUser.phone } : {}),
              ...(specialty ? { specialty } : {}),
            },
          }));
        }

        await refreshBookings(role);
        return { ok: true, data: nextUser };
      } catch {
        return {
          ok: false,
          error: mapAuthErrorMessage("network", "verify_otp"),
          code: "AUTH_NETWORK_ERROR",
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [applyAuthenticatedUser, buildAuthUserView, refreshBookings]
  );

  const refreshVerificationStatus = useCallback(async (): Promise<
    ActionResult<AuthUserView>
  > => {
    try {
      const { data } = await supabase.auth.getSession();
      const session = data?.session;
      if (!session?.user || !session.access_token) {
        return {
          ok: false,
          error: "No active session found. Sign in to check verification status.",
          code: "UNAUTHORIZED",
        };
      }
      const res = await fetch("/api/auth/sync-profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ role: "technician" }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: {
          technician_id?: string;
          technician?: {
            id?: string;
            is_verified?: boolean;
            trade_category?: TradeCategory;
            specialty?: string;
            area?: string;
            verification_status?: string;
            rejection_reason?: string | null;
          };
        };
      } | null;

      if (!res.ok || !json?.ok) {
        return {
          ok: false,
          error: json?.error || "Unable to refresh verification status right now.",
          code: "VERIFICATION_CHECK_FAILED",
        };
      }

      const syncedTech = json.data?.technician
        ? {
            ...json.data.technician,
            id: json.data.technician.id || json.data.technician_id,
          }
        : null;

      const refreshedUser = buildAuthUserView(session.user, {
        syncedTech,
      });
      applyAuthenticatedUser(refreshedUser);
      return { ok: true, data: refreshedUser };
    } catch {
      return {
        ok: false,
        error: "Unable to check verification status right now.",
        code: "AUTH_NETWORK_ERROR",
      };
    }
  }, [applyAuthenticatedUser, buildAuthUserView]);

  const resendSignupOtp = useCallback(
    async (email: string): Promise<ActionResult> => {
      const normalizedEmail = normalizeEmail(email);
      if (!isValidEmail(normalizedEmail)) {
        return {
          ok: false,
          error: "Enter a valid email address.",
          code: "INVALID_EMAIL",
        };
      }
      try {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email: normalizedEmail,
        });
        if (error) {
          return {
            ok: false,
            error: mapAuthErrorMessage(error.message, "resend_otp"),
            code: "AUTH_RESEND_FAILED",
          };
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: mapAuthErrorMessage("network", "resend_otp"),
          code: "AUTH_NETWORK_ERROR",
        };
      }
    },
    []
  );

  const clearAllToolmateClientStorage = useCallback(
    (options?: { preserveTourFlags?: boolean }) => {
      if (typeof window !== "undefined") {
        try {
          const lsKeys = [
            STORAGE_KEY,
            "toolmate_saved_home_location_v1",
            "toolmate_dynamic_reviews_v1",
            "toolmate_tech_base_overrides_v1",
            ...(options?.preserveTourFlags
              ? []
              : [
                  "toolmate_onboarding_done",
                  "toolmate_tour_done",
                  "toolmate_tech_tour_done",
                  "toolmate_tech_guide_dismissed",
                ]),
          ];
          for (const key of lsKeys) {
            window.localStorage.removeItem(key);
          }
          // Remove all prefixed order chat keys while strictly preserving toolmate-theme
          const chatKeysToRemove: string[] = [];
          for (let i = 0; i < window.localStorage.length; i += 1) {
            const k = window.localStorage.key(i);
            if (k && k.startsWith("toolmate_order_chat_v1_")) {
              chatKeysToRemove.push(k);
            }
          }
          for (const k of chatKeysToRemove) {
            window.localStorage.removeItem(k);
          }
        } catch {
          // Ignore localStorage errors
        }
        try {
          const ssKeys = [
            "toolmate_pending_verify_v1",
            CHECKOUT_DRAFT_STORAGE_KEY,
            ...(options?.preserveTourFlags
              ? []
              : ["toolmate_tech_tour_demo_suppress"]),
          ];
          for (const key of ssKeys) {
            window.sessionStorage.removeItem(key);
          }
          const chargeKeysToRemove: string[] = [];
          for (let i = 0; i < window.sessionStorage.length; i += 1) {
            const k = window.sessionStorage.key(i);
            if (k && k.startsWith("toolmate_active_charge_")) {
              chargeKeysToRemove.push(k);
            }
          }
          for (const k of chargeKeysToRemove) {
            window.sessionStorage.removeItem(k);
          }
        } catch {
          // Ignore sessionStorage errors
        }
      }
      resetAdminDemoStore();
    },
    []
  );

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out network errors
    }
    clearAllToolmateClientStorage();
    lastAuthUserIdRef.current = null;
    authUserRef.current = null;
    setAuthUser(null);
    setSavedHomeLocation(null);
    setDynamicReviews([]);
    setTechBaseOverrides({});
    setLiveBookings([]);
    setLiveBookingsRole(null);
    stateRef.current = DEFAULT_STATE;
    setState(DEFAULT_STATE);
  }, [clearAllToolmateClientStorage]);

  const resetDemoInternal = useCallback(
    async (options?: {
      preserveLocation?: boolean;
      preserveTourFlags?: boolean;
    }): Promise<ActionResult> => {
      try {
        const prevLocation = stateRef.current.userLocation;
        const res = await fetch("/api/demo/reset", { method: "POST" });
        const json = await parseApiJson(res);
        clearAllToolmateClientStorage({
          preserveTourFlags: options?.preserveTourFlags,
        });
        clearGpsWatcher();
        setLiveGpsError(null);
        setSavedHomeLocation(null);
        setDynamicReviews([]);
        setTechBaseOverrides({});
        const nextState: PersistedDemoState = options?.preserveLocation
          ? { ...DEFAULT_STATE, userLocation: prevLocation }
          : DEFAULT_STATE;
        stateRef.current = nextState;
        setState(nextState);
        setLiveBookings([]);
        setLiveBookingsRole(null);
        await refreshTechnicians("all", nextState.userLocation.coords);
        if (!json.ok) {
          return {
            ok: false,
            error: json.error || "Could not reset demo data. Please try again.",
            code: json.code,
          };
        }
        return { ok: true, data: json.data };
      } catch {
        return {
          ok: false,
          error: "Network error while resetting demo data.",
          code: "RESET_NETWORK_ERROR",
        };
      }
    },
    [clearAllToolmateClientStorage, clearGpsWatcher, refreshTechnicians]
  );

  const resetDemo = useCallback(
    async (): Promise<ActionResult> => resetDemoInternal(),
    [resetDemoInternal]
  );

  const prepareDemoStage = useCallback(
    async (
      target: DemoTargetStage,
      roleHint?: UserRole
    ): Promise<ActionResult> => {
      const desiredRole: UserRole =
        roleHint ??
        (target === "declined_report" || target === "in_progress"
          ? "technician"
          : "homeowner");

      // Online Tech Consult Low-Risk shortcut (no booking reset, preserves user city)
      if (target === "online_consult") {
        const lowRiskTriage: HandyTriageResult = {
          trade_category: "ac",
          issue_summary: "AC Blowing Weak Cool Air",
          safety_alert: null,
          symptom_checklist: ["Weak cooling / blowing warm air"],
          estimated_price_min: 75000,
          estimated_price_max: 150000,
          job_brief:
            "Bedroom AC turns on normally with no water drip or electrical smell, but airflow feels weak. Safe for a quick online filter and thermostat check.",
          hazard_score: 12,
          hazard_reasons: [],
          is_hazard: false,
          decision_source: "ai_threshold",
        };
        setState((prev) => ({
          ...prev,
          activeRole: "homeowner",
          hasActiveScan: true,
          serviceRequestId: null,
          triageInput: {
            ...prev.triageInput,
            category: "ac",
            photoUrl: "/demo/ac-leaking.jpg",
            photoFileName: "sample-ac-low-risk.jpg",
            description:
              "AC turns on normally with no leak or smell, just blowing weak cool air.",
            symptoms: ["Weak cooling / blowing warm air"],
          },
          triageResult: lowRiskTriage,
        }));
        return { ok: true };
      }

      const STAGE_ORDER: Record<BookingStatus, number> = {
        WAITING_TECH: 1,
        ACCEPTED: 2,
        QUOTE_SENT: 3,
        DECLINED_PENDING_REPORT: 3,
        HANDOVER_REVIEW: 4,
        IN_PROGRESS: 4,
        PENDING_CONFIRMATION: 5,
        DISPUTED: 5,
        COMPLETED: 6,
        REBOOK_REQUIRED: -1,
        HANDOVER_COMPLETED: -1,
        UNDER_CS_REVIEW: -1,
        REFUNDED: -1,
        CANCELLED: -1,
      };
      const TARGET_ORDER: Record<
        Exclude<DemoTargetStage, "online_consult">,
        number
      > = {
        waiting_tech: 1,
        timeout_fallback: 1,
        accepted: 2,
        quote_sent: 3,
        declined_report: 3,
        handover_review: 4,
        in_progress: 4,
        pending_confirmation: 5,
        disputed: 5,
      };

      const latestList = await refreshBookings("homeowner");
      const current =
        latestList.find((b) => b.id === stateRef.current.activeBookingId) ??
        latestList[0] ??
        null;
      let status: BookingStatus | null = current?.status ?? null;

      // Exact match fast-path (still sync liveBookingsRole to desiredRole)
      if (
        (target === "waiting_tech" && status === "WAITING_TECH") ||
        (target === "timeout_fallback" && status === "REBOOK_REQUIRED") ||
        (target === "accepted" && status === "ACCEPTED") ||
        (target === "quote_sent" &&
          status === "QUOTE_SENT" &&
          Array.isArray(current?.quote_items) &&
          current.quote_items.length > 0 &&
          typeof current?.total_quote === "number" &&
          current.total_quote > 0) ||
        (target === "declined_report" && status === "DECLINED_PENDING_REPORT") ||
        (target === "handover_review" && status === "HANDOVER_REVIEW") ||
        (target === "in_progress" && status === "IN_PROGRESS") ||
        (target === "pending_confirmation" &&
          status === "PENDING_CONFIRMATION") ||
        (target === "disputed" && status === "DISPUTED")
      ) {
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      const currentOrder = status ? STAGE_ORDER[status] : -1;
      const neededOrder = TARGET_ORDER[target];
      const isIncompatibleBranch =
        (target === "in_progress" ||
          target === "pending_confirmation" ||
          target === "disputed") &&
        (status === "DECLINED_PENDING_REPORT" || status === "HANDOVER_REVIEW");
      const canContinueNonLinear =
        target === "handover_review" && status === "DECLINED_PENDING_REPORT";
      const needsFreshSeed =
        !canContinueNonLinear &&
        (!current ||
          isIncompatibleBranch ||
          currentOrder < 1 ||
          currentOrder > neededOrder);

      if (needsFreshSeed) {
        const resetRes = await resetDemoInternal({
          preserveLocation: true,
          preserveTourFlags: true,
        });
        if (!resetRes.ok) return resetRes;
        const createRes = await createBookingAndPayInspection({
          idempotencyKey: `demo-stage-${target}-${Date.now()}`,
        });
        if (!createRes.ok) return createRes;
        status = "WAITING_TECH";
      }

      if (target === "waiting_tech") {
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (target === "timeout_fallback") {
        const expRes = await expireBookingSla();
        if (!expRes.ok) return expRes;
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (status === "WAITING_TECH") {
        const acceptRes = await acceptIncomingJob();
        if (!acceptRes.ok) return acceptRes;
        status = "ACCEPTED";
      }

      if (target === "accepted") {
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (status === "ACCEPTED") {
        const itemsToSend =
          stateRef.current.quoteItems.length > 0
            ? stateRef.current.quoteItems
            : DEFAULT_STATE.quoteItems;
        const quoteRes = await sendQuote(itemsToSend);
        if (!quoteRes.ok) return quoteRes;
        status = "QUOTE_SENT";
      }

      if (target === "quote_sent") {
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (target === "declined_report") {
        const decRes = await declineQuote();
        if (!decRes.ok) return decRes;
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (target === "handover_review") {
        if (status !== "DECLINED_PENDING_REPORT") {
          const decRes = await declineQuote();
          if (!decRes.ok) return decRes;
        }
        const repRes = await submitInspectionReport({
          photoUrl: "/demo/ac-component.jpg",
          rootCause:
            "Drain pan blocked and indoor blower capacitor dropped below 1.2 uF, causing coil icing and water drip.",
          partsSummary: "1.5 uF 450V Run Capacitor + Drain Line Flush",
          checkedComponents: [
            "Indoor evaporator coil & drain pan",
            "Blower fan capacitor reading",
            "Refrigerant suction line pressure",
          ],
          safetyNotes:
            "Turn off the dedicated AC breaker before opening the cover.",
        });
        if (!repRes.ok) return repRes;
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (status === "QUOTE_SENT") {
        const approveRes = await approveQuote();
        if (!approveRes.ok) return approveRes;
        status = "IN_PROGRESS";
      }

      if (target === "in_progress") {
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      if (status === "IN_PROGRESS") {
        const completeRes = await markRepairComplete(
          stateRef.current.completionPhotoUrl || "/demo/ac-fixed.jpg"
        );
        if (!completeRes.ok) return completeRes;
        status = "PENDING_CONFIRMATION";
      }

      if (target === "disputed") {
        const issueRes = await submitIssueReport({
          category: "Repair issue not fixed",
          description:
            "Water started dripping again from the right tray 20 minutes after the repair finished.",
          photoUrl: "/demo/ac-leaking.jpg",
        });
        if (!issueRes.ok) return issueRes;
        await refreshBookings(desiredRole);
        return { ok: true };
      }

      await refreshBookings(desiredRole);
      return { ok: true };
    },
    [
      acceptIncomingJob,
      approveQuote,
      createBookingAndPayInspection,
      declineQuote,
      expireBookingSla,
      markRepairComplete,
      refreshBookings,
      resetDemoInternal,
      sendQuote,
      submitInspectionReport,
      submitIssueReport,
    ]
  );

  const advanceDemoBookingToCompletion = useCallback(async (): Promise<ActionResult> => {
    return prepareDemoStage("pending_confirmation");
  }, [prepareDemoStage]);

  const cancelUnpaidBooking = useCallback(
    async (bookingIdOverride?: string): Promise<ActionResult> => {
      return runSingleFlight(async () => {
        const targetId = bookingIdOverride || stateRef.current.activeBookingId;
        if (!targetId) {
          return {
            ok: false,
            error: "No pending booking found.",
            code: "NO_BOOKING",
          };
        }
        const res = await authFetch("/api/bookings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: targetId,
            action: "cancel_unpaid",
          }),
        });
        const json = await parseApiJson(res);
        if (!json.ok) {
          if (res.status === 409 && json.code === "ALREADY_PAID") {
            await refreshBookings("homeowner");
            return {
              ok: false,
              error:
                json.error ||
                "Your inspection fee is already paid. Opening your active booking.",
              code: "ALREADY_PAID",
            };
          }
          return handleMutationFailure(res, json, "homeowner");
        }
        try {
          window.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
          window.sessionStorage.removeItem(
            `toolmate_active_charge_${targetId}_INSPECTION_FEE`
          );
        } catch {
          // Ignore storage errors
        }
        setState((prev) => ({
          ...prev,
          activeBookingId: null,
          dismissedBookingId: targetId,
          bookingStage: "idle",
          completionStatus: "pending_confirm",
          issueReport: null,
          escrowReleased: false,
        }));
        await Promise.all([
          refreshBookings("homeowner", { silent: true }),
          refreshTechnicians("all"),
        ]);
        return { ok: true, data: json.data };
      });
    },
    [
      authFetch,
      handleMutationFailure,
      refreshBookings,
      refreshTechnicians,
      runSingleFlight,
    ]
  );

  const startNewRepair = useCallback(() => {
    try {
      window.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setState((prev) => ({
      ...prev,
      dismissedBookingId: prev.activeBookingId ?? prev.dismissedBookingId,
      activeBookingId: null,
      serviceRequestId: null,
      hasActiveScan: false,
      preferredTechId: null,
      triageInput: {
        ...prev.triageInput,
        photoUrl: "",
        photoFileName: "",
        description: "",
      },
      bookingStage: "idle",
      completionStatus: "pending_confirm",
      serverTotalQuote: null,
      serverRemainingAmount: null,
      issueReport: null,
      escrowReleased: false,
      reviewSubmitted: false,
      reviewRating: 0,
      reviewQuickCheckIn: null,
      reviewTags: [],
      reviewComment: "",
    }));
  }, []);

  const liveBooking = useMemo(() => {
    if (liveBookings.length === 0) return null;
    if (
      !state.activeBookingId &&
      state.dismissedBookingId &&
      liveBookings[0]?.id === state.dismissedBookingId
    ) {
      return null;
    }
    return (
      liveBookings.find((b) => b.id === state.activeBookingId) ||
      liveBookings[0]
    );
  }, [liveBookings, state.activeBookingId, state.dismissedBookingId]);

  const nearestHubInfo = useMemo(
    () => findNearestServiceHub(state.userLocation.coords),
    [state.userLocation.coords]
  );
  const isOutsideDepokPilot = nearestHubInfo.outsideServiceArea;
  const nearestServiceHub = nearestHubInfo.hub;

  const value = useMemo<DemoAppContextValue>(
    () => ({
      ...state,
      hydrated,
      authUser,
      authLoading,
      signInWithPassword,
      signUpWithPassword,
      verifySignupOtp,
      resendSignupOtp,
      refreshVerificationStatus,
      signOut,
      authFetch,
      startNewRepair,
      prepareDemoStage,
      advanceDemoBookingToCompletion,
      quickChatOpen,
      setQuickChatOpen,
      onlineConsultOpen,
      setOnlineConsultOpen,
      blockingOverlayCount,
      registerBlockingOverlay,
      locationModalOpen,
      locationModalMode,
      setLocationModalOpen,
      openLocationModal,
      savedHomeLocation,
      saveHomeLocation,
      clearSavedHomeLocation,
      dynamicReviews,
      techBaseOverrides,
      technicianBaseLocation,
      updateTechnicianBaseLocation,
      updateProfileAvatar,
      submitDisputeClarification,
      liveTechnicians,
      liveBookings,
      liveBookingsRole,
      liveBooking,
      loadingTechnicians,
      loadingBookings,
      isMutating,
      syncNotice,
      clearSyncNotice,
      liveGpsActive,
      liveGpsLoading,
      liveGpsError,
      isOutsideDepokPilot,
      nearestServiceHub,
      startLiveGps,
      stopLiveGps,
      recordConsent,
      refreshTechnicians,
      refreshBookings,
      setActiveRole,
      setIsOnline,
      setUserLocation,
      setTriageInput,
      setTriageResult,
      invalidateTriage,
      setPreferredTechId,
      setServiceRequestId,
      selectTechnician,
      setSelectedSlotId,
      setSelectedSlotLabel,
      setBookingStage,
      resetQrisTimer,
      ensureBookingForCheckout,
      initiateMidtransCharge,
      checkMidtransPaymentStatus,
      confirmInstantEscrowBackup,
      createBookingAndPayInspection,
      simulatePaymentSuccess,
      acceptIncomingJob,
      declineIncomingJob,
      expireBookingSla,
      sendQuote,
      approveQuote,
      declineQuote,
      markRepairComplete,
      reopenQuoteDemo,
      rebookWithTechnician,
      confirmRepairComplete,
      confirmHandoverReport,
      submitIssueReport,
      withdrawIssueReport,
      acceptDisputeRefund,
      escalateDisputeToCs,
      cancelAndRefundBooking,
      cancelUnpaidBooking,
      submitVerifiedReview,
      submitInspectionReport,
      toggleScheduleSlot,
      toggleScheduleBlock,
      setWeeklyHours,
      markNotificationRead,
      markAllNotificationsRead,
      updateHomeownerProfile,
      updateTechnicianProfile,
      setPrivacyHideAddress,
      setPaymentMethod,
      setSelectedVaBank,
      setPrimaryPayoutAccount,
      addSimulatedPayoutAccount,
      updatePreferences,
      resetDemo,
    }),
    [
      state,
      hydrated,
      authUser,
      authLoading,
      signInWithPassword,
      signUpWithPassword,
      verifySignupOtp,
      resendSignupOtp,
      refreshVerificationStatus,
      signOut,
      authFetch,
      startNewRepair,
      prepareDemoStage,
      advanceDemoBookingToCompletion,
      quickChatOpen,
      onlineConsultOpen,
      blockingOverlayCount,
      registerBlockingOverlay,
      locationModalOpen,
      locationModalMode,
      setLocationModalOpen,
      openLocationModal,
      savedHomeLocation,
      saveHomeLocation,
      clearSavedHomeLocation,
      dynamicReviews,
      techBaseOverrides,
      technicianBaseLocation,
      updateTechnicianBaseLocation,
      updateProfileAvatar,
      submitDisputeClarification,
      liveTechnicians,
      liveBookings,
      liveBookingsRole,
      liveBooking,
      loadingTechnicians,
      loadingBookings,
      isMutating,
      syncNotice,
      clearSyncNotice,
      liveGpsActive,
      liveGpsLoading,
      liveGpsError,
      isOutsideDepokPilot,
      nearestServiceHub,
      startLiveGps,
      stopLiveGps,
      recordConsent,
      refreshTechnicians,
      refreshBookings,
      setActiveRole,
      setIsOnline,
      setUserLocation,
      setTriageInput,
      setTriageResult,
      invalidateTriage,
      setPreferredTechId,
      setServiceRequestId,
      selectTechnician,
      setSelectedSlotId,
      setSelectedSlotLabel,
      setBookingStage,
      resetQrisTimer,
      ensureBookingForCheckout,
      initiateMidtransCharge,
      checkMidtransPaymentStatus,
      confirmInstantEscrowBackup,
      createBookingAndPayInspection,
      simulatePaymentSuccess,
      acceptIncomingJob,
      declineIncomingJob,
      expireBookingSla,
      sendQuote,
      approveQuote,
      declineQuote,
      markRepairComplete,
      reopenQuoteDemo,
      rebookWithTechnician,
      confirmRepairComplete,
      confirmHandoverReport,
      submitIssueReport,
      withdrawIssueReport,
      acceptDisputeRefund,
      escalateDisputeToCs,
      cancelAndRefundBooking,
      cancelUnpaidBooking,
      submitVerifiedReview,
      submitInspectionReport,
      toggleScheduleSlot,
      toggleScheduleBlock,
      setWeeklyHours,
      markNotificationRead,
      markAllNotificationsRead,
      updateHomeownerProfile,
      updateTechnicianProfile,
      setPrivacyHideAddress,
      setPaymentMethod,
      setSelectedVaBank,
      setPrimaryPayoutAccount,
      addSimulatedPayoutAccount,
      updatePreferences,
      resetDemo,
    ]
  );

  return (
    <DemoAppContext.Provider value={value}>
      {children}
      {syncNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-4 z-[120] mx-auto flex max-w-[410px] justify-center px-4"
        >
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] shadow-lg">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={clearSyncNotice}
              className="ml-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Dismiss status notice"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </DemoAppContext.Provider>
  );
}

export function useDemoApp(): DemoAppContextValue {
  const ctx = useContext(DemoAppContext);
  if (!ctx) {
    throw new Error("useDemoApp must be used inside <DemoAppProvider>");
  }
  return ctx;
}
