export type UserRole = "homeowner" | "technician";

export type TradeCategory = "ac" | "plumbing" | "electrical";

export type BookingStatus =
  | "pending"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired";

export type EscrowStatus =
  | "PENDING"
  | "HELD_IN_ESCROW"
  | "RELEASED"
  | "REFUNDED";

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

export interface UserProfile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  consent_at: string | null;
  created_at: string;
}

export interface Technician {
  id: string;
  user_id: string;
  trade_category: TradeCategory;
  is_verified: boolean;
  rating: number;
  location: GeoPoint | string | null;
  base_inspection_fee: number;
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

export interface Booking {
  id: string;
  request_id: string;
  technician_id: string;
  slot_id: string;
  status: BookingStatus;
  idempotency_key: string;
  expires_at: string | null;
  created_at: string;
}

export interface EscrowTransaction {
  id: string;
  booking_id: string;
  stage: string;
  amount: number;
  status: EscrowStatus;
  diagnostic_handover_report: Record<string, unknown> | null;
  updated_at: string;
}
