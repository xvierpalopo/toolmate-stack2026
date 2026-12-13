export type UserRole = "homeowner" | "technician";

export type TradeCategory = "ac" | "plumbing" | "electrical";

export type BookingStatus =
  | "WAITING_TECH"
  | "ACCEPTED"
  | "REBOOK_REQUIRED"
  | "QUOTE_SENT"
  | "IN_PROGRESS"
  | "DECLINED_PENDING_REPORT"
  | "HANDOVER_REVIEW"
  | "HANDOVER_COMPLETED"
  | "PENDING_CONFIRMATION"
  | "COMPLETED"
  | "DISPUTED"
  | "UNDER_CS_REVIEW"
  | "REFUNDED"
  | "CANCELLED";

export type EscrowStage = "INSPECTION_FEE" | "REPAIR_BALANCE";

export type EscrowStatus =
  | "PENDING"
  | "HELD_IN_ESCROW"
  | "PAID_OUT"
  | "REFUNDED"
  | "DISPUTED"
  | "EXPIRED"
  | "FAILED";

export interface GeoPoint {
  type: "Point";
  coordinates: [number, number];
}

export type ChatMode = "pre_arrival" | "online_consult";

export type ChatSenderRole =
  | "homeowner"
  | "technician"
  | "admin"
  | "senior_pro"
  | "system";

export interface OrderChatMessage {
  id: string;
  booking_id: string;
  channel?: "order" | "support_homeowner" | "support_technician";
  sender_role: "homeowner" | "technician" | "admin";
  sender_name: string;
  message: string;
  photo_url?: string | null;
  is_quick_chip?: boolean;
  created_at: string;
}

export interface DynamicCustomerReview {
  id: string;
  booking_id?: string | null;
  technician_id: string;
  author_name: string;
  area?: string;
  rating: number;
  comment: string;
  tags?: string[];
  service_category?: TradeCategory | string;
  created_at: string;
  dateLabel?: string;
}

export interface RatingDistributionCounts {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
}

export interface BookingChatMessage {
  id: string;
  booking_id: string | null;
  session_key: string;
  mode: ChatMode;
  sender_role: ChatSenderRole;
  sender_name: string;
  content: string;
  is_quick_chip?: boolean;
  created_at: string;
}

export interface HandyTriageResult {
  trade_category: TradeCategory;
  issue_summary: string;
  safety_alert: string | null;
  symptom_checklist: string[];
  estimated_price_min: number;
  estimated_price_max: number;
  job_brief: string;
  hazard_score?: number;
  hazard_reasons?: string[];
  is_hazard?: boolean;
  decision_source?:
    | "deterministic_rule_override"
    | "ai_threshold"
    | "fallback_keyword";
  threshold_used?: number;
  matched_safety_rules?: string[];
  consult_credit_idr?: number | null;
}

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url?: string | null;
  consent_at: string | null;
  created_at: string;
}

export type UserProfile = Profile;

export interface VerificationTier1Identity {
  ktp_verified: boolean;
  domicile_area: string;
  verified_at: string;
}

export interface VerificationTier2Competency {
  tool_kit_verified: boolean;
  tool_kit_items: string[];
  local_vouch_source: string;
  trade_screening_score: number;
  trade_screening_passed: boolean;
  bnsp_certified: boolean;
  certificate_label: string | null;
}

export interface VerificationTier3TrackRecord {
  completed_jobs: number;
  dispute_free_rate: number;
  avg_response_minutes: number;
}

export interface VerificationProfile {
  tier1_identity: VerificationTier1Identity;
  tier2_competency: VerificationTier2Competency;
  tier3_track_record: VerificationTier3TrackRecord;
}

export interface Technician {
  id: string;
  user_id: string;
  trade_category: TradeCategory;
  is_verified: boolean;
  verification_tier?: number;
  verification_profile?: VerificationProfile;
  rating: number;
  location: GeoPoint | string | null;
  base_inspection_fee: number;
  specialty?: string;
  area?: string;
  avatar_url?: string | null;
  service_radius_km?: number;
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
  photo_url?: string;
  fault_photo_url?: string;
  root_cause?: string;
  recommended_parts?: string;
  checked_components?: string[];
  safety_notes?: string;
  submitted_at?: string;
  customer_review?: DynamicCustomerReview | null;
}

export type DisputeOrigin = "quote" | "handover" | "completion";

export interface AdminMediationActor {
  name: string;
  email: string;
}

export interface AdminMediationNote {
  id: string;
  channel?: "support_homeowner" | "support_technician" | "all";
  sender_name: string;
  message: string;
  sent_by?: AdminMediationActor | null;
  created_at: string;
}

export type AdminMediationDecision =
  | "RELEASED_TO_TECHNICIAN"
  | "REFUNDED_TO_HOMEOWNER";

export interface AdminMediationRecord {
  notes: AdminMediationNote[];
  decision?: AdminMediationDecision | null;
  decision_note?: string | null;
  decided_at?: string | null;
  resolved_by?: AdminMediationActor | null;
  resolved_at?: string | null;
  origin?: DisputeOrigin | null;
  updated_at: string;
}

export interface IssueReportRecord {
  category?: string;
  reason: string;
  photo_url?: string | null;
  reported_by?: string | null;
  reported_at: string;
  previous_status?: "HANDOVER_REVIEW" | "PENDING_CONFIRMATION" | "QUOTE_SENT";
  dispute_origin?: DisputeOrigin | null;
  technician_clarification?: string | null;
  technician_clarification_at?: string | null;
  order_chat?: OrderChatMessage[];
  admin_mediation?: AdminMediationRecord | null;
}

export interface Booking {
  id: string;
  request_id: string;
  technician_id: string;
  slot_id: string;
  status: BookingStatus;
  idempotency_key: string;
  expires_at: string | null;
  masked_area?: string | null;
  full_address?: string | null;
  address_masked?: boolean;
  quote_items?: QuoteLineItem[] | null;
  total_quote?: number | null;
  remaining_amount?: number | null;
  completion_photo_url?: string | null;
  auto_release_at?: string | null;
  issue_report?: IssueReportRecord | null;
  consult_credit_idr?: number | null;
  created_at: string;
  updated_at?: string;
}

export interface EscrowAuditEvent {
  event: string;
  actor_role: string;
  timestamp: string;
  amount?: number;
  stage?: EscrowStage;
  gateway_order_id?: string | null;
  gateway_transaction_id?: string | null;
  transaction_status?: string;
  note?: string;
  review_rating?: number;
  review_quick_checkin?: string | null;
  review_tags?: string[];
  review_comment?: string;
}

export interface EscrowTransaction {
  id: string;
  booking_id: string;
  stage: EscrowStage;
  amount: number;
  status: EscrowStatus;
  payment_method?: string;
  gateway_provider?: string | null;
  gateway_order_id?: string | null;
  gateway_transaction_id?: string | null;
  actor_role?: string | null;
  webhook_event_log?: EscrowAuditEvent[];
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
  avatar_url?: string | null;
  email?: string;
  phone?: string | null;
  is_demo_account?: boolean;
  trade_category: TradeCategory;
  specialty: string;
  is_verified: boolean;
  verification_tier?: number;
  verification_profile?: VerificationProfile;
  rating: number;
  review_count?: number;
  rating_distribution?: RatingDistributionCounts;
  recent_reviews?: DynamicCustomerReview[];
  jobs_count: number;
  distance_km: number;
  service_radius_km?: number;
  area: string;
  base_inspection_fee: number;
  inspection_fee: number;
  weekly_hours: string;
  map_pin: { x: number; y: number };
  location: { lat: number; lng: number } | null;
  slots: TechnicianSlotView[];
}

export type PaymentGatewayMethod = "QRIS" | "VA";

export type PaymentVaBank = "BCA" | "MANDIRI" | "BNI" | "BRI";

export interface MidtransChargePaymentView {
  orderId: string;
  transactionId: string;
  method: PaymentGatewayMethod;
  bank: PaymentVaBank | null;
  amount: number;
  qrUrl: string | null;
  qrString: string | null;
  vaNumber: string | null;
  billerCode: string | null;
  billKey: string | null;
  expiryTime: string | null;
  simulatorUrl: string;
}

export interface MidtransChargeApiResponse {
  ok: boolean;
  mode?: "midtrans_sandbox" | "local_fallback";
  reason?: string;
  payment?: MidtransChargePaymentView;
  error?: string;
  code?: string;
}

export interface MidtransStatusApiResponse {
  ok: boolean;
  mode?: "midtrans_sandbox" | "local_fallback";
  reason?: string;
  orderId?: string;
  transactionStatus?: string;
  escrowStatus?: EscrowStatus | null;
  bookingStatus?: BookingStatus | null;
  settled?: boolean;
  escrow?: EscrowTransaction | null;
  booking?: Booking | null;
  error?: string;
  code?: string;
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
