import type {
  AdminMediationRecord,
  OrderChatMessage,
  QuoteLineItem,
  TradeCategory,
} from "@/types/database";
import { resolveTechnicianExperienceYears } from "@/lib/technicianExperience";

export interface AdminTechnicianItem {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  trade_category: TradeCategory;
  specialty: string;
  experience_years: string;
  certification: string;
  ktp_photo_url: string | null;
  selfie_ktp_url?: string | null;
  domicile_doc_url?: string | null;
  skck_doc_url?: string | null;
  kk_doc_url?: string | null;
  work_tools_url?: string | null;
  portfolio_rating_url?: string | null;
  certification_photo_url?: string | null;
  open_to_partner_training?: boolean;
  payout_bank_name?: string | null;
  payout_account_number?: string | null;
  payout_account_holder?: string | null;
  bank_book_url?: string | null;
  private_base_address: string;
  area: string;
  coords: { lat: number; lng: number } | null;
  service_radius_km: number;
  recommender_name: string;
  recommender_phone: string;
  is_verified: boolean;
  verification_status: "PENDING_REVIEW" | "APPROVED" | "REJECTED";
  rejection_reason: string | null;
  rating: number;
  jobs_count: number;
  is_demo_sample?: boolean;
}

export interface AdminDisputeItem {
  booking_id: string;
  order_code: string;
  status: string;
  created_at: string;
  updated_at: string;
  is_demo_sample?: boolean;
  homeowner: {
    name: string;
    area: string;
    issue_photo_url: string;
    issue_summary: string;
    safety_alert: string | null;
    complaint_category: string;
    complaint_reason: string;
    evidence_photo_url: string | null;
    frozen_amount_idr: number;
  };
  technician: {
    id: string;
    name: string;
    specialty: string;
    avatar_url: string | null;
    quote_items: QuoteLineItem[];
    total_quote: number;
    completion_photo_url: string | null;
    handover_report: {
      photo_url?: string;
      root_cause?: string;
      recommended_parts?: string;
      checked_components?: string[];
      safety_notes?: string;
      submitted_at?: string;
    } | null;
    clarification: string | null;
    clarification_at: string | null;
  };
  order_chat: OrderChatMessage[];
  admin_mediation: AdminMediationRecord | null;
}

interface AdminDemoStoreState {
  sampleApplicant: AdminTechnicianItem;
  sampleDispute: AdminDisputeItem;
}

function createInitialDemoStore(): AdminDemoStoreState {
  const nowIso = new Date().toISOString();
  return {
    sampleApplicant: {
      id: "demo-applicant-arman",
      user_id: "demo-applicant-arman-user",
      full_name: "Arman Pratama",
      email: "arman.pratama@toolmate.demo",
      phone: "+62 812-5550-0101",
      avatar_url: "/assets/avatars/tech-pool-6.webp",
      trade_category: "ac",
      specialty: "AC Specialist",
      experience_years: resolveTechnicianExperienceYears(
        "demo-applicant-arman",
        null,
        null,
        true
      ),
      certification: "BNSP Certified",
      ktp_photo_url: null,
      private_base_address:
        "Jl. Margonda Raya Gang Sawo No. 14, Kel. Pondok Cina, Beji, Depok (sebelah mushola)",
      area: "Beji, Depok",
      coords: { lat: -6.3724, lng: 106.8248 },
      service_radius_km: 10,
      recommender_name: "Pak Hendra (Ketua RT 04 / RW 07)",
      recommender_phone: "+62 812-5550-0201",
      is_verified: false,
      verification_status: "PENDING_REVIEW",
      rejection_reason: null,
      rating: 5.0,
      jobs_count: 0,
      is_demo_sample: true,
    },
    sampleDispute: {
      booking_id: "demo-dispute-001",
      order_code: "TM-DSP001",
      status: "DISPUTED",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo_sample: true,
      homeowner: {
        name: "Rani",
        area: "Kukusan, Depok",
        issue_photo_url: "/demo/ac-leaking.jpg",
        issue_summary: "AC Indoor Unit Leaking",
        safety_alert:
          "Water is dripping near a wall outlet. Turn off the room MCB breaker before inspection.",
        complaint_category: "Repair issue not fixed",
        complaint_reason:
          "Water started dripping again from the right tray 25 minutes after the technician left.",
        evidence_photo_url: "/demo/ac-leaking.jpg",
        frozen_amount_idr: 185000,
      },
      technician: {
        id: "22222222-2222-4222-8222-222222222201",
        name: "Pak Budi",
        specialty: "AC Specialist",
        avatar_url: "/assets/avatars/tech-pak-budi.webp",
        quote_items: [
          {
            id: "demo-p1",
            section: "parts",
            label: "Drain Hose Replacement",
            amount: 65000,
          },
          {
            id: "demo-l1",
            section: "labor",
            label: "AC Drain Flush & Service Labor",
            amount: 120000,
          },
        ],
        total_quote: 185000,
        completion_photo_url: "/demo/ac-fixed.jpg",
        handover_report: {
          photo_url: "/demo/ac-component.jpg",
          root_cause:
            "Drain pipe clogged with algae buildup and cracked elbow connector.",
          recommended_parts: "Drain Hose Elbow + Chemical Drain Flush",
          checked_components: [
            "Evaporator coil & drain pan",
            "Breaker & insulation safety check",
          ],
          safety_notes: "Turn off room MCB before servicing indoor coil.",
          submitted_at: nowIso,
        },
        clarification:
          "Cleared the main drain line and ran the unit for 15 minutes dry. Happy to inspect the secondary tray clip if still dripping.",
        clarification_at: nowIso,
      },
      order_chat: [
        {
          id: "demo-chat-1",
          booking_id: "demo-dispute-001",
          sender_role: "homeowner",
          sender_name: "Rani",
          message:
            "Hi Pak Budi, the bedroom AC is dripping right above the desk outlet.",
          created_at: nowIso,
        },
        {
          id: "demo-chat-2",
          booking_id: "demo-dispute-001",
          sender_role: "technician",
          sender_name: "Pak Budi",
          message:
            "Please switch off the bedroom MCB breaker. I am arriving in 10 minutes with a flush pump.",
          created_at: nowIso,
        },
      ],
      admin_mediation: null,
    },
  };
}

const globalAdminStore = globalThis as typeof globalThis & {
  __toolmateAdminDemoStore?: AdminDemoStoreState;
};

export function getAdminDemoStore(): AdminDemoStoreState {
  if (!globalAdminStore.__toolmateAdminDemoStore) {
    globalAdminStore.__toolmateAdminDemoStore = createInitialDemoStore();
  }
  return globalAdminStore.__toolmateAdminDemoStore;
}

export function resetAdminDemoStore(): void {
  globalAdminStore.__toolmateAdminDemoStore = createInitialDemoStore();
}
