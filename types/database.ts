export type UserRole = "homeowner" | "technician";

export type TradeCategory = "ac" | "plumbing" | "electrical";

export type BookingStatus =
  | "WAITING_TECH"
  | "ACCEPTED"
  | "REBOOK_REQUIRED"
  | "QUOTE_SENT"
  | "IN_PROGRESS"
  | "DECLINED_PENDING_REPORT"
  | "HANDOVER_COMPLETED"
  | "PENDING_CONFIRMATION"
  | "COMPLETED"
  | "DISPUTED"
  | "CANCELLED";

export type EscrowStage = "INSPECTION_FEE" | "REPAIR_BALANCE";

export type EscrowStatus =
  | "PENDING"
  | "HELD_IN_ESCROW"
  | "PAID_OUT"
  | "REFUNDED"
  | "DISPUTED";

export interface GeoPoint {
  type: "Point";
  coordinates: [number, number];
}

export interface HandyTriageResult {
  trade_category: TradeCategory;
  issue_summary: string;
  safety_alert: string | null;
  symptom_checklist: string[];
  estimated_price_min: number;
  estimated_price_max: number;
  job_brief: string;
}

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  consent_at: string | null;
  created_at: string;
}

export type UserProfile = Profile;

export interface Technician {
  id: string;
  user_id: string;
  trade_category: TradeCategory;
  is_verified: boolean;
  rating: number;
  location: GeoPoint | string | null;
  base_inspection_fee: number;
  specialty?: string;
  area?: string;
  jobs_count?: number;
  weekly_hours?: string;
  map_pin_x?: number;
  map_pin_y?: number;
}

export interface AvailabilitySlot {
  id: string;
  technician_id: string;
  slot_start: string;
  slot_end: string;
  is_locked: boolean;
  travel_buffer_minutes: number;
}

export interface ServiceRequest {
  id: string;
  homeowner_id: string;
  photo_url: string | null;
  description: string;
  ai_triage_json: HandyTriageResult | null;
  created_at: string;
}

export interface QuoteLineItem {
  id?: string;
  section?: "parts" | "labor";
  label: string;
  amount: number;
}

export interface DiagnosticHandoverReport {
  photo_url: string;
  root_cause: string;
  recommended_parts: string;
  submitted_at: string;
}

export interface IssueReportRecord {
  category?: string;
  reason: string;
  photo_url?: string | null;
  reported_by?: string | null;
  reported_at: string;
}

export interface Booking {
  id: string;
  request_id: string;
  technician_id: string;
  slot_id: string;
  status: BookingStatus;
  idempotency_key: string;
  expires_at: string | null;
  quote_items?: QuoteLineItem[] | null;
  total_quote?: number | null;
  remaining_amount?: number | null;
  completion_photo_url?: string | null;
  auto_release_at?: string | null;
  issue_report?: IssueReportRecord | null;
  created_at: string;
  updated_at?: string;
}

export interface EscrowTransaction {
  id: string;
  booking_id: string;
  stage: EscrowStage;
  amount: number;
  status: EscrowStatus;
  payment_method?: string;
  diagnostic_handover_report: DiagnosticHandoverReport | null;
  created_at?: string;
  updated_at: string;
}

export interface TechnicianSlotView {
  id: string;
  technician_id: string;
  label: string;
  slot_start: string;
  slot_end: string;
  is_locked: boolean;
  has_active_booking: boolean;
  is_available: boolean;
  travel_buffer_minutes: number;
}

export interface TechnicianDirectoryRecord {
  id: string;
  user_id: string;
  name: string;
  full_name: string;
  initials: string;
  email: string;
  phone: string | null;
  trade_category: TradeCategory;
  specialty: string;
  is_verified: boolean;
  rating: number;
  jobs_count: number;
  distance_km: number;
  area: string;
  base_inspection_fee: number;
  inspection_fee: number;
  weekly_hours: string;
  map_pin: { x: number; y: number };
  location: { lat: number; lng: number } | null;
  slots: TechnicianSlotView[];
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiError {
  ok: false;
  error: string;
  code: string;
}
