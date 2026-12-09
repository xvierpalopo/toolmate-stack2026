import { INSPECTION_FEE_IDR } from "@/lib/supabase";
import { OPTIMAL_HAZARD_THRESHOLD } from "@/lib/safetyRules";
import type { HandyTriageResult, TradeCategory } from "@/types/database";

export const ONLINE_CONSULT_FEE_IDR = 15000;
export const INSPECTION_FEE_AFTER_CONSULT_IDR =
  INSPECTION_FEE_IDR - ONLINE_CONSULT_FEE_IDR;

export const TECH_PRE_ARRIVAL_SAFETY_CHIPS: readonly string[] = [
  "Please switch off the room MCB breaker now",
  "Keep plugs and electronics away from the leak",
  "I'm on the way, arriving in ~15 mins",
  "Please clear space around the unit before I arrive",
];

export const ONLINE_CONSULT_QUICK_CHIPS: readonly string[] = [
  "What safe check should I try first?",
  "What basic tools do I need?",
  "When should I stop and book on-site?",
];

export function canUseOnlineConsult(
  triage?: Partial<
    Pick<HandyTriageResult, "is_hazard" | "safety_alert" | "hazard_score">
  > | null
): { allowed: boolean; reason: string | null } {
  const lockedReason =
    "Disabled for your safety — high-risk issues require a verified on-site technician";

  if (!triage) {
    return { allowed: true, reason: null };
  }

  if (triage.is_hazard === true) {
    return { allowed: false, reason: lockedReason };
  }

  if (typeof triage.safety_alert === "string" && triage.safety_alert.trim()) {
    return { allowed: false, reason: lockedReason };
  }

  if (
    typeof triage.hazard_score === "number" &&
    Number.isFinite(triage.hazard_score) &&
    triage.hazard_score >= OPTIMAL_HAZARD_THRESHOLD
  ) {
    return { allowed: false, reason: lockedReason };
  }

  return { allowed: true, reason: null };
}

export function computeStage1InspectionAmount(
  consultCreditIdr?: number | null
): {
  baseFee: number;
  consultCredit: 0 | 15000;
  payableAmount: number;
  repairCreditTotal: number;
} {
  const appliedCredit: 0 | 15000 =
    consultCreditIdr === ONLINE_CONSULT_FEE_IDR ? 15000 : 0;
  return {
    baseFee: INSPECTION_FEE_IDR,
    consultCredit: appliedCredit,
    payableAmount: INSPECTION_FEE_IDR - appliedCredit,
    repairCreditTotal: INSPECTION_FEE_IDR,
  };
}

export function sanitizeChatMessage(
  raw: unknown
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Message must be text." };
  }

  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return { ok: false, error: "Please enter a message before sending." };
  }
  if (cleaned.length > 500) {
    return {
      ok: false,
      error: "Message is too long. Keep it under 500 characters.",
    };
  }

  return { ok: true, text: cleaned };
}

export function buildSeniorProWelcome(
  triage?: Partial<HandyTriageResult>
): string {
  const trade: TradeCategory =
    triage?.trade_category === "plumbing" ||
    triage?.trade_category === "electrical"
      ? triage.trade_category
      : "ac";
  const summary = triage?.issue_summary?.trim() || "your home repair issue";

  if (trade === "plumbing") {
    return `Hi, I'm a Senior Plumbing Pro on call. Since "${summary}" scored low risk, start by turning the under-sink angle valve clockwise to slow the flow, then dry the joint with a cloth so we can see the exact drip point. Tell me what you notice.`;
  }
  if (trade === "electrical") {
    return `Hi, I'm a Senior Electrical Pro on call. For "${summary}" (low risk), keep the switch off, unplug non-essential loads on that wall, and check if the breaker label feels warm without opening any panel. Share what you observe.`;
  }
  return `Hi, I'm a Senior AC Pro on call. Since "${summary}" scored low risk, turn off the AC remote first, open the front indoor cover, and check if the mesh air filter is clogged with dust. Let me know what you see and I'll guide the next safe step.`;
}

export function buildSeniorProFallbackReply(
  userMessage: string,
  triage?: Partial<HandyTriageResult>
): string {
  const lower = userMessage.toLowerCase();
  const trade: TradeCategory =
    triage?.trade_category === "plumbing" ||
    triage?.trade_category === "electrical"
      ? triage.trade_category
      : "ac";

  if (/spark|burn|smoke|shock|gosong|percik|asap|gas|flood/i.test(lower)) {
    return "Stop DIY right away. Switch off the nearest breaker or main water valve only if it is dry and safe to reach, then tap Still Need a Technician below so a verified pro handles this on-site (your Rp 15,000 consult fee is credited).";
  }

  if (/tool|alat|need/i.test(lower)) {
    if (trade === "plumbing") {
      return "Keep it simple: a dry microfiber cloth, a small bucket, and PTFE plumber's tape if a threaded nut is weeping. Avoid forcing stuck metal fittings—if it won't budge by hand, book an on-site pro with your Rp 15,000 credit.";
    }
    return "You only need a dry cloth, a small bowl, and warm water to rinse the removable mesh filter. Do not unscrew internal electrical covers or refrigerant lines.";
  }

  if (/stop|when|pro|tech|book/i.test(lower)) {
    return "Stop and tap Still Need a Technician if water keeps dripping after cleaning the filter, the pipe joint still leaks after tightening by hand, or you hear buzzing or smell anything warm. Your Rp 15,000 consult fee automatically reduces the on-site inspection to Rp 20,000.";
  }

  if (trade === "plumbing") {
    return "Good check. Wipe the pipe joint dry, turn the valve open slightly, and watch whether water beads at the threaded collar or from a crack in the hose. If it is only a loose collar, hand-tighten a quarter turn; if the hose is cracked, tap Still Need a Technician to carry your Rp 15,000 credit.";
  }
  if (trade === "electrical") {
    return "Thanks for checking. Keep the outlet unloaded and test only with a dry, known-good lamp after confirming the breaker stays cool. If it still feels loose or trips again, tap Still Need a Technician so a verified electrician inspects it on-site for Rp 20,000.";
  }
  return "Good observation. Rinse the removable mesh filters with plain water, let them dry completely for 15 minutes, and check that the drain hose outside isn't kinked upward. If weak cooling or dripping continues after restarting, tap Still Need a Technician and your Rp 15,000 consult fee credits straight toward the on-site visit.";
}
