import type { HandyTriageResult } from "@/types/database";

export const OPTIMAL_HAZARD_THRESHOLD = 35;

export type SafetyDecisionSource =
  | "deterministic_rule_override"
  | "ai_threshold"
  | "fallback_keyword";

export type DeterministicSafetyResult =
  | {
      triggered: true;
      matchedRules: string[];
      forcedSafetyAlert: string;
    }
  | {
      triggered: false;
      matchedRules: string[];
      forcedSafetyAlert: null;
    };

export interface FinalHazardDecision {
  is_hazard: boolean;
  decision_source: "deterministic_rule_override" | "ai_threshold";
  safety_alert: string | null;
  threshold_used: number;
  matched_safety_rules: string[];
}

export interface TriageWithSafety extends HandyTriageResult {
  hazard_score: number;
  hazard_reasons: string[];
  is_hazard: boolean;
  decision_source: SafetyDecisionSource;
  threshold_used: number;
  matched_safety_rules: string[];
}

export const CRITICAL_SYMPTOM_PATTERNS = [
  "near electrical outlet",
  "near_power_socket",
  "socket",
  "stopkontak",
  "burning smell",
  "sparks",
  "sparks_or_burning",
  "percikan",
  "gosong",
  "mcb breaker trips",
  "breaker trips",
  "jeglek",
  "water_near_electrical",
  "exposed_wiring",
  "gas_smell",
] as const;

interface DescriptionHazardRule {
  keyword: string;
  pattern: RegExp;
  isGas?: boolean;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildDescriptionRule(
  keyword: string,
  options?: { exactWord?: boolean; isGas?: boolean }
): DescriptionHazardRule {
  const escaped = escapeRegex(keyword);
  const pattern = options?.exactWord
    ? new RegExp(`\\b${escaped}\\b`, "i")
    : new RegExp(`\\b${escaped}`, "i");
  return { keyword, pattern, isGas: options?.isGas };
}

export const DESCRIPTION_HAZARD_RULES: readonly DescriptionHazardRule[] = [
  buildDescriptionRule("stopkontak"),
  buildDescriptionRule("colokan"),
  buildDescriptionRule("kesetrum"),
  buildDescriptionRule("korslet"),
  buildDescriptionRule("konslet"),
  buildDescriptionRule("gosong"),
  buildDescriptionRule("hangus"),
  buildDescriptionRule("percikan"),
  buildDescriptionRule("asap"),
  buildDescriptionRule("bau kebakar"),
  buildDescriptionRule("bau terbakar"),
  buildDescriptionRule("bau gas", { isGas: true }),
  buildDescriptionRule("kabel terkelupas"),
  buildDescriptionRule("kabel telanjang"),
  buildDescriptionRule("mcb jeglek"),
  // Word-bounded so "tapi", "tetapi", "rapi", and "rapid" do not false-trigger.
  buildDescriptionRule("api", { exactWord: true }),
  buildDescriptionRule("burning"),
  buildDescriptionRule("smoke"),
  buildDescriptionRule("spark"),
  buildDescriptionRule("shock"),
  buildDescriptionRule("electrocution"),
  buildDescriptionRule("exposed wire"),
  buildDescriptionRule("short circuit"),
  buildDescriptionRule("gas leak", { isGas: true }),
];

const GAS_FORCED_SAFETY_ALERT =
  "Potential gas hazard detected. Shut off the gas valve if safely reachable, open doors and windows for ventilation, do not flip electrical switches or create sparks, leave the area, and wait for a verified technician.";

const ELECTRICAL_FORCED_SAFETY_ALERT =
  "Potential electrical or fire hazard detected. Switch off the affected room or main MCB breaker if safely accessible, stay away from wet walls, outlets, and exposed wiring, do not attempt DIY repairs, and wait for a verified technician.";

const DEFAULT_THRESHOLD_SAFETY_ALERT =
  "Potential safety hazard detected. Stay clear of the affected area, shut off the nearest breaker or water valve only if safely accessible, do not attempt DIY repairs, and wait for a verified technician.";

export function evaluateDeterministicSafety(
  symptoms: string[],
  description: string
): DeterministicSafetyResult {
  const matchedRules: string[] = [];
  const seen = new Set<string>();
  let hasGasMatch = false;

  const normalizedSymptoms = Array.isArray(symptoms)
    ? symptoms.map((s) => String(s).toLowerCase())
    : [];

  for (const pattern of CRITICAL_SYMPTOM_PATTERNS) {
    if (normalizedSymptoms.some((symptom) => symptom.includes(pattern))) {
      const ruleId = `chip:${pattern}`;
      if (!seen.has(ruleId)) {
        seen.add(ruleId);
        matchedRules.push(ruleId);
        if (pattern === "gas_smell") hasGasMatch = true;
      }
    }
  }

  const trimmedDescription = typeof description === "string" ? description.trim() : "";
  if (trimmedDescription) {
    for (const rule of DESCRIPTION_HAZARD_RULES) {
      if (rule.pattern.test(trimmedDescription)) {
        const ruleId = `keyword:${rule.keyword}`;
        if (!seen.has(ruleId)) {
          seen.add(ruleId);
          matchedRules.push(ruleId);
          if (rule.isGas) hasGasMatch = true;
        }
      }
    }
  }

  if (matchedRules.length > 0) {
    return {
      triggered: true,
      matchedRules,
      forcedSafetyAlert: hasGasMatch
        ? GAS_FORCED_SAFETY_ALERT
        : ELECTRICAL_FORCED_SAFETY_ALERT,
    };
  }

  return {
    triggered: false,
    matchedRules: [],
    forcedSafetyAlert: null,
  };
}

export function clampHazardScore(score: unknown, fallback = 0): number {
  if (typeof score === "number" && Number.isFinite(score)) {
    return Math.max(0, Math.min(100, Math.round(score)));
  }
  const safeFallback = Number.isFinite(fallback) ? fallback : 0;
  return Math.max(0, Math.min(100, Math.round(safeFallback)));
}

export function resolveFinalHazardDecision(
  geminiScore: number,
  geminiAlert: string | null,
  ruleResult: DeterministicSafetyResult,
  threshold: number = OPTIMAL_HAZARD_THRESHOLD
): FinalHazardDecision {
  const score = clampHazardScore(geminiScore, 0);
  const cleanAlert =
    typeof geminiAlert === "string" && geminiAlert.trim()
      ? geminiAlert.trim()
      : null;

  if (ruleResult.triggered) {
    return {
      is_hazard: true,
      decision_source: "deterministic_rule_override",
      safety_alert: cleanAlert || ruleResult.forcedSafetyAlert,
      threshold_used: threshold,
      matched_safety_rules: ruleResult.matchedRules,
    };
  }

  const isHazard = score >= threshold;
  return {
    is_hazard: isHazard,
    decision_source: "ai_threshold",
    safety_alert: isHazard ? cleanAlert || DEFAULT_THRESHOLD_SAFETY_ALERT : null,
    threshold_used: threshold,
    matched_safety_rules: [],
  };
}
