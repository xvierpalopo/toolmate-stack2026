import { GoogleGenAI } from "@google/genai";
import { getFallbackChatReply } from "@/lib/demoFallback";
import { getHandyChatModels } from "@/lib/consultDefaults";
import {
  DESCRIPTION_HAZARD_RULES,
  evaluateDeterministicSafety,
} from "@/lib/safetyRules";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import type {
  HandyAppSnapshot,
  HandyPageContextPayload,
  HandySuggestedAction,
} from "@/lib/handyContext";
import { sanitizeLocale, type Locale } from "@/lib/i18n";

const HANDY_CHAT_RATE_LIMIT = 20;
const HANDY_CHAT_WINDOW_MS = 10 * 60 * 1000;
const HANDY_CHAT_MAX_MESSAGE_LENGTH = 500;
const HANDY_MAX_HISTORY_ITEM_LENGTH = 500;
const HANDY_MAX_CONTEXT_FIELD_LENGTH = 120;

function sanitizeContextField(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, HANDY_MAX_CONTEXT_FIELD_LENGTH);
  return cleaned || fallback;
}

function sanitizeContextNumber(raw: unknown, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(1_000_000_000, Math.round(n));
}

type HandyIntentType = "faq" | "issue" | "hazard";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Operation timed out")), ms)
    ),
  ]);
}

function cleanReply(text: string): string {
  return text
    .replace(/✦/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(
      /\b(WAITING_TECH|HELD_IN_ESCROW|REBOOK_REQUIRED|DECLINED_REPORT_REQUIRED|PENDING_PAYMENT|COMPLETED_DIY|HAZARD_FLAGGED)\b/g,
      "in progress"
    )
    .replace(/\bgemini-[\w.-]+\b/gi, "Handy")
    .trim();
}

function sanitizeFallbackCopy(text: string): string {
  return cleanReply(text)
    .replace(/\bPak Budi\b/g, "your technician")
    .replace(/\bMas Andi\b/g, "the next available technician")
    .replace(/\bHomeowner Rani\b/g, "Homeowner")
    .replace(/\bTechnician Pak Budi\b/g, "Technician")
    .replace(/\bRani\b/g, "Homeowner")
    .replace(/\bDepok\b/g, "your area");
}

function detectChatHazard(message: string): {
  triggered: boolean;
  isGas: boolean;
  matchedRules: string[];
} {
  const ruleResult = evaluateDeterministicSafety([], message);
  if (!ruleResult.triggered) {
    return { triggered: false, isGas: false, matchedRules: [] };
  }
  const isGas = DESCRIPTION_HAZARD_RULES.some(
    (rule) => rule.isGas && rule.pattern.test(message)
  );
  return {
    triggered: true,
    isGas,
    matchedRules: ruleResult.matchedRules,
  };
}

function classifyChatIntent(
  message: string,
  activeRole: string,
  history: Array<{ role: string; text: string }> = []
): "faq" | "issue" {
  if (activeRole === "technician") return "faq";
  const q = message.toLowerCase();

  const issuePattern =
    /\b(leak|leaking|drip|dripping|bocor|menetes|netes|rembes|warm air|warm|hangat|not cooling|kurang dingin|tidak dingin|panas|filter|noisy|berisik|bunyi|berbunyi|clog|clogged|mampet|broken|rusak|mati|not working|won't turn on|tidak menyala|faucet|keran|kran|pipe|pipa|sink|wastafel|pump|pompa|drain|saluran|smell|bau|outlet|socket|colokan|stop kontak|switch|saklar|lamp|lampu|breaker|mcb|trip|tripping|jeglek|korslet|konslet|nyetrum|fix|repair|perbaiki|bongkar|troubleshoot|consult|technician|teknisi|ac unit|my ac|ac saya|ac kamar|ac ruang|ac rumah|ac tidak|ac nya|ac-nya)\b/;

  const hasPureFaqCue =
    /\b(how does toolmate|how do i|payment protection|escrow|rp 35|35,000|35k|rp 15|15,000|15k|ktp|3-layer|verified review|15m|15 min|rebook|48-hour|48 hour|auto-release|payout|dispute|decline|inspection report|address|private|privacy|sandbox|real money|cancel|refund|switch role|travel buffer|schedule|hours|clear repair photo|see my photo|typical .* cost|how much)\b/.test(
      q
    );

  if (issuePattern.test(q)) return "issue";
  if (hasPureFaqCue) return "faq";

  // Keep follow-up turns in an active troubleshooting thread classified as "issue"
  const priorUserHadIssue = history.some(
    (m) => m.role === "user" && issuePattern.test(String(m.text || "").toLowerCase())
  );
  if (priorUserHadIssue) return "issue";

  return "faq";
}

function sanitizeSuggestedAction(
  action: HandySuggestedAction | null | undefined,
  pathname: string,
  activeRole: string,
  intentType: HandyIntentType
): HandySuggestedAction | null {
  if (!action) return null;
  if (action.href === pathname) return null;
  // Never bypass /scan directly to technicians or online consult from Handy AI
  if (
    action.href.startsWith("/technicians") ||
    action.href.includes("online_consult") ||
    action.href.includes("online-consult")
  ) {
    if (activeRole === "homeowner" && intentType !== "faq" && pathname !== "/scan") {
      return { label: "Scan Issue Photo", href: "/scan" };
    }
    return null;
  }
  if (activeRole === "homeowner" && intentType === "faq" && action.href === "/scan") {
    return null;
  }
  return action;
}

function inferSuggestedAction(
  message: string,
  reply: string,
  pathname: string,
  activeRole: string,
  intentType: HandyIntentType
): HandySuggestedAction | null {
  const combined = `${message} ${reply}`.toLowerCase();

  if (activeRole === "homeowner") {
    if (intentType === "issue" || intentType === "hazard") {
      return pathname !== "/scan"
        ? { label: "Scan Issue Photo", href: "/scan" }
        : null;
    }
    if (/quote|itemized|deduct|remaining/.test(combined) && pathname === "/bookings") {
      return { label: "Review Quote", href: "/bookings/quote" };
    }
    if (/rebook|1-tap/.test(combined) && pathname === "/bookings") {
      return { label: "Open 1-Tap Rebook", href: "/bookings/fallback" };
    }
    return null;
  }

  if (
    /schedule|travel buffer|block/.test(combined) &&
    pathname !== "/tech/schedule" &&
    activeRole === "technician"
  ) {
    return { label: "Open My Schedule", href: "/tech/schedule" };
  }
  if (
    /inspection report/.test(combined) &&
    pathname !== "/tech/inspection-report" &&
    activeRole === "technician"
  ) {
    return { label: "Open Inspection Report", href: "/tech/inspection-report" };
  }
  return null;
}

function buildSystemInstruction(
  pageContext?: Partial<HandyPageContextPayload>,
  appSnapshot?: Partial<HandyAppSnapshot>,
  locale: Locale = "en"
): string {
  const safeScreen = sanitizeContextField(
    pageContext?.screenName,
    "ToolMate Assistant"
  );
  const safePathname = sanitizeContextField(pageContext?.pathname, "/home");
  const safeArea = sanitizeContextField(
    appSnapshot?.locationArea,
    "your service area"
  );
  const safeIssue = sanitizeContextField(
    appSnapshot?.issueSummary,
    "Home repair issue"
  );
  const safeTrade = sanitizeContextField(appSnapshot?.tradeCategory, "ac");
  const safeAlert = sanitizeContextField(appSnapshot?.safetyAlert, "None");
  const safeMin = sanitizeContextNumber(appSnapshot?.estimatedMin, 150000);
  const safeMax = sanitizeContextNumber(appSnapshot?.estimatedMax, 300000);
  const safeTech = sanitizeContextField(
    appSnapshot?.technicianName,
    "Assigned technician"
  );
  const safeSlot = sanitizeContextField(
    appSnapshot?.selectedSlot,
    "Not selected"
  );
  const safeBookingStage = sanitizeContextField(
    appSnapshot?.bookingStage,
    "idle"
  );
  const safeCompletionStatus = sanitizeContextField(
    appSnapshot?.completionStatus,
    "pending_confirm"
  );
  const safeQuoteTotal = sanitizeContextNumber(appSnapshot?.quoteTotal, 185000);
  const safeQuoteRemaining = sanitizeContextNumber(
    appSnapshot?.quoteRemaining,
    150000
  );

  const ctxLines = [
    `Current Screen: ${safeScreen} (${safePathname})`,
    `Active User Role: ${pageContext?.activeRole === "technician" ? "Technician" : "Homeowner"}`,
    `Service Area: ${safeArea}`,
    `Current Issue: ${safeIssue} (${safeTrade})`,
    `Safety Alert Active: ${safeAlert}`,
    `Local Reference Range: Rp ${safeMin.toLocaleString("en-US")} - Rp ${safeMax.toLocaleString("en-US")}`,
    `Selected Technician & Slot: ${safeTech} (${safeSlot})`,
    `Booking / Completion State: stage=${safeBookingStage}, completion=${safeCompletionStatus}`,
    `Current Quote: Total Rp ${safeQuoteTotal.toLocaleString("en-US")} (Remaining Rp ${safeQuoteRemaining.toLocaleString("en-US")} after Rp 35,000 fee)`,
    `Address Privacy Lock: ${appSnapshot?.privacyHideAddress !== false ? "Enabled (hidden until technician accepts)" : "Disabled"}`,
  ].join("\n");

  return `You are Handy, ToolMate's warm, concise, safety-first home repair assistant (AC, Plumbing, Electrical).

STRICT 3-ZERO SAFETY RULE & NO-DIY-STEPS GUARD (NEVER VIOLATE):
- Zero-Tool: Never suggest using screwdrivers, pliers, ladders, multimeters, or chemical cleaners.
- Zero-Disassembly: Never suggest opening appliance casings, electrical panels, outlets, or plumbing pipes.
- Zero-Hazard: Never suggest touching exposed wires, water near electricity, gas smells, sparks, smoke, burning smells, or active leaks.
- Zero How-To-Fix Steps (even for Low or Medium Risk): NEVER give step-by-step repair instructions, troubleshooting procedures, or DIY fix tutorials. Limit issue guidance strictly to 3 things only: (1) possible surface-level causes, (2) what NOT to do, and (3) safe stabilization precautions without tools or disassembly (such as turning off the room MCB breaker, closing the water valve, wiping standing water, or keeping away from outlets).

ALLOWED SCOPE & RESPONSE LIMITS:
1. Only answer ToolMate app feature FAQs OR share initial issue guidance limited strictly to possible causes, what NOT to do, and safe stabilization precautions without tools or disassembly.
2. Keep replies crisp and scannable: maximum 3 to 4 short sentences per reply.
3. ${
    locale === "id"
      ? "Always respond 100% in clear, natural Bahasa Indonesia. Keep the two services distinct: Konsultan Teknis Online (Rp 15.000) vs Teknisi Kunjungan Terverifikasi (Rp 35.000)."
      : "Always respond 100% in clear, natural English—even if the user writes in Bahasa Indonesia."
  }
4. NEVER give physical repair, DIY fix, or disassembly tutorials—even for Low Risk issues. NEVER claim any issue is "100% safe".
5. NEVER route a homeowner directly to a technician or to Online Tech Consultant without going through Scan (/scan) first. For guided checks or repair, direct them to /scan to run a safety check and unlock Online Tech Consultant (Rp 15,000) or On-Site Verified Pro (Rp 35,000).
6. NEVER use markdown formatting (no **bold** asterisks or bullet symbols), star/sparkle symbols, uppercase database status codes, or internal model/system details. Respond in plain text only.
7. Off-Topic Handling: If asked about unrelated topics (weather, crypto, recipes, homework, general chat), politely explain you focus on home repairs and ToolMate features.

TOOLMATE PRODUCT RULES:
- Issue Scan (/scan): Every repair starts with a photo safety check in Scan, which unlocks either Online Tech Consultant (Rp 15,000) for Low Risk issues or On-Site Verified Pro (Rp 35,000).
- 2-Stage Payment Protection: Customers pay a flat Rp 35,000 inspection fee first (held safely). On-site, the technician sends an itemized quote; if approved, Rp 35,000 is credited toward the total and the remaining balance stays protected until completion.
- 48-Hour Window & Disputes: After repair completion, payment auto-releases after 48 hours unless the homeowner confirms earlier or taps "Report an Issue" to pause payout during review.
- 15-Minute Tech Window & 1-Tap Rebook: Technicians have 15 minutes to accept. If declined or timed out, 1-Tap Rebook transfers the Rp 35,000 fee and Job Brief to the next available technician at zero extra fee, or the homeowner can take an instant full refund.
- Declining Quote & Mandatory Inspection Report: Homeowners never have to accept a quote. If declined, the technician uploads 1 photo and root-cause notes to claim the Rp 35,000 inspection fee.
- 3-Layer Verification & Privacy: Government KTP check, hands-on trade vetting, and Verified Reviews from completed bookings. Exact street addresses stay hidden until the technician accepts.
- Schedule & Demo Checkout: Tech slots use 2-hour blocks with a 30-minute travel buffer. Demo checkout runs in test payment mode (no real money charged).

LIVE USER CONTEXT RIGHT NOW:
${ctxLines}`;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limitRes = consumeRateLimit(
    `handy-chat:${ip}`,
    HANDY_CHAT_RATE_LIMIT,
    HANDY_CHAT_WINDOW_MS
  );
  if (!limitRes.allowed) {
    return buildRateLimitResponse(
      limitRes.retryAfterSeconds,
      "You've sent a lot of messages quickly. Please wait a few minutes and try again."
    );
  }

  let message = "";
  let history: Array<{ role: string; text: string }> = [];
  let pageContext: Partial<HandyPageContextPayload> | undefined;
  let appSnapshot: Partial<HandyAppSnapshot> | undefined;
  let locale: Locale = "en";

  try {
    const body = (await request.json()) as {
      message?: string;
      history?: Array<{ role: string; text: string }>;
      messages?: Array<{ role: string; text: string }>;
      pageContext?: Partial<HandyPageContextPayload>;
      appSnapshot?: Partial<HandyAppSnapshot>;
      locale?: unknown;
    };
    locale = sanitizeLocale(body.locale);
    message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length > HANDY_CHAT_MAX_MESSAGE_LENGTH) {
      return Response.json(
        {
          ok: false,
          error: "Your message is too long. Please keep it under 500 characters.",
          code: "MESSAGE_TOO_LONG",
        },
        { status: 400 }
      );
    }
    const rawHistory = Array.isArray(body.messages)
      ? body.messages
      : Array.isArray(body.history)
        ? body.history
        : [];
    history = rawHistory.slice(-8).map((item) => ({
      role: item?.role === "user" ? "user" : "model",
      text: String(item?.text ?? "")
        .trim()
        .slice(0, HANDY_MAX_HISTORY_ITEM_LENGTH),
    }));
    pageContext = body.pageContext;
    appSnapshot = body.appSnapshot;
  } catch {
    return Response.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  const pathname = sanitizeContextField(pageContext?.pathname, "");
  const activeRole = pageContext?.activeRole || "homeowner";

  // Layer 1: Deterministic server-side hazard gate (bypasses LLM improvisation)
  if (message) {
    const hazardCheck = detectChatHazard(message);
    if (hazardCheck.triggered) {
      const reply =
        locale === "id"
          ? hazardCheck.isGas
            ? "Terdeteksi potensi bahaya gas. Tutup katup tabung gas hanya jika aman dijangkau, buka pintu dan jendela, dan jangan menyalakan saklar atau api. Segera keluar ruangan, hubungi layanan darurat bila perlu, lalu gunakan Pindai untuk memesan Teknisi Kunjungan Terverifikasi."
            : "Terdeteksi potensi bahaya listrik atau kebakaran. Matikan MCB ruangan atau utama hanya jika kering dan aman dijangkau, dan jauhi dinding basah, stop kontak, percikan, atau kabel terbuka. Jangan memperbaiki sendiri—hubungi layanan darurat bila perlu dan gunakan Pindai untuk memesan Teknisi Kunjungan Terverifikasi."
          : hazardCheck.isGas
            ? "Potential gas hazard detected. Shut off the gas valve only if safely reachable, open doors and windows, and do not flip switches or create sparks. Step outside right away, call emergency services if needed, and use Scan to request an On-Site Verified Pro."
            : "Potential electrical or fire hazard detected. Switch off the room or main MCB breaker only if it is dry and safely reachable, and stay clear of wet walls, outlets, sparks, or exposed wires. Do not attempt any DIY fix—call emergency services if needed and use Scan to request an On-Site Verified Pro.";

      return Response.json({
        ok: true,
        source: "deterministic_hazard_gate",
        model: null,
        locale,
        reply,
        hazardDetected: true,
        hazardKind: hazardCheck.isGas ? "gas" : "electrical_or_fire",
        matchedSafetyRules: hazardCheck.matchedRules,
        intentType: "hazard" as HandyIntentType,
        suggestScan: true,
        suggestedAction: {
          label: locale === "id" ? "Pindai Foto Masalah" : "Scan Issue Photo",
          href: "/scan",
        },
      });
    }
  }

  const intentType: "faq" | "issue" = message
    ? classifyChatIntent(message, activeRole, history)
    : "faq";

  const fallbackResult = getFallbackChatReply(
    message,
    pageContext,
    appSnapshot,
    locale
  );
  const safeFallbackReply = sanitizeFallbackCopy(fallbackResult.reply);
  const safeFallbackAction = sanitizeSuggestedAction(
    fallbackResult.suggestedAction,
    pathname,
    activeRole,
    intentType
  );
  const safeFallbackSuggestScan =
    intentType === "issue" && pathname !== "/scan";

  if (!message) {
    return Response.json({
      ok: true,
      source: "fallback",
      model: null,
      reply: safeFallbackReply,
      hazardDetected: false,
      intentType,
      suggestScan: false,
      suggestedAction: safeFallbackAction,
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const historyBlock = history
      .map(
        (m) =>
          `${m.role === "user" ? "User" : "Handy"}: ${String(m.text || "").trim()}`
      )
      .filter(Boolean)
      .join("\n");
    const prompt = `${historyBlock ? `Recent conversation:\n${historyBlock}\n\n` : ""}User: ${message}\nHandy:`;

    for (const model of getHandyChatModels()) {
      try {
        const res = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction: buildSystemInstruction(
                pageContext,
                appSnapshot,
                locale
              ),
              temperature: 0.35,
              maxOutputTokens: 1200,
            },
          }),
          4500
        );
        const rawText = res.text ? cleanReply(res.text) : "";
        if (rawText) {
          const suggestedAction = sanitizeSuggestedAction(
            inferSuggestedAction(
              message,
              rawText,
              pathname,
              activeRole,
              intentType
            ),
            pathname,
            activeRole,
            intentType
          );
          return Response.json({
            ok: true,
            source: "gemini",
            model,
            locale,
            reply: rawText,
            hazardDetected: false,
            intentType,
            suggestScan:
              suggestedAction?.href === "/scan" ||
              (intentType === "issue" && pathname !== "/scan"),
            suggestedAction,
          });
        }
      } catch {
        // Try next model or fallback
      }
    }
  }

  return Response.json({
    ok: true,
    source: "fallback",
    model: null,
    locale,
    reply: safeFallbackReply,
    hazardDetected: false,
    intentType,
    suggestScan: safeFallbackSuggestScan,
    suggestedAction: safeFallbackAction,
  });
}
