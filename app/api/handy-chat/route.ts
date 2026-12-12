import { GoogleGenAI } from "@google/genai";
import { getFallbackChatReply } from "@/lib/demoFallback";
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

const HANDY_CHAT_RATE_LIMIT = 20;
const HANDY_CHAT_WINDOW_MS = 10 * 60 * 1000;
const HANDY_CHAT_MAX_MESSAGE_LENGTH = 500;

function getChatModels(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
  return Array.from(
    new Set([
      primary,
      "gemini-2.0-flash",
      "gemini-3.1-flash-lite",
      "gemini-3.5-flash",
      "gemini-3.6-flash",
    ])
  );
}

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
    .replace(
      /\b(WAITING_TECH|HELD_IN_ESCROW|REBOOK_REQUIRED|DECLINED_REPORT_REQUIRED)\b/g,
      "in progress"
    )
    .trim();
}

function inferSuggestedAction(
  message: string,
  reply: string,
  pathname: string,
  activeRole: string
): HandySuggestedAction | null {
  const combined = `${message} ${reply}`.toLowerCase();

  if (
    /photo|scan|upload|diagnos|triage|ac leak|pipe|pipa|spark|mcb/.test(
      combined
    ) &&
    pathname !== "/scan" &&
    activeRole === "homeowner"
  ) {
    return { label: "Scan Issue Photo", href: "/scan" };
  }
  if (
    /technician|book|slot|mas andi|ktp verified/.test(combined) &&
    pathname !== "/technicians" &&
    !pathname.startsWith("/bookings/quote") &&
    activeRole === "homeowner"
  ) {
    return { label: "View Technicians", href: "/technicians" };
  }
  if (
    /quote|itemized|deduct|remaining/.test(combined) &&
    pathname === "/bookings" &&
    activeRole === "homeowner"
  ) {
    return { label: "Review Quote", href: "/bookings/quote" };
  }
  if (
    /rebook|1-tap/.test(combined) &&
    pathname === "/bookings" &&
    activeRole === "homeowner"
  ) {
    return { label: "Open 1-Tap Rebook", href: "/bookings/fallback" };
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
  appSnapshot?: Partial<HandyAppSnapshot>
): string {
  const ctxLines = [
    `Current Screen: ${pageContext?.screenName || "ToolMate Assistant"} (${pageContext?.pathname || "/home"})`,
    `Active User Role: ${pageContext?.activeRole === "technician" ? "Technician (Pak Budi)" : "Homeowner (Rani)"}`,
    `Service Area: ${appSnapshot?.locationArea || "Kukusan, Depok"}`,
    `Current Issue: ${appSnapshot?.issueSummary || "AC Indoor Unit Leaking"} (${appSnapshot?.tradeCategory || "ac"})`,
    `Safety Alert Active: ${appSnapshot?.safetyAlert || "None"}`,
    `Depok Reference Range: Rp ${(appSnapshot?.estimatedMin || 150000).toLocaleString("en-US")} - Rp ${(appSnapshot?.estimatedMax || 300000).toLocaleString("en-US")}`,
    `Selected Technician & Slot: ${appSnapshot?.technicianName || "Pak Budi"} (${appSnapshot?.selectedSlot || "11:00 - 13:00"})`,
    `Booking / Completion State: stage=${appSnapshot?.bookingStage || "waiting_confirmation"}, completion=${appSnapshot?.completionStatus || "pending_confirm"}`,
    `Current Quote: Total Rp ${(appSnapshot?.quoteTotal || 185000).toLocaleString("en-US")} (Remaining Rp ${(appSnapshot?.quoteRemaining ?? 150000).toLocaleString("en-US")} after Rp 35,000 fee)`,
    `Address Privacy Lock: ${appSnapshot?.privacyHideAddress !== false ? "Enabled (hidden until technician accepts)" : "Disabled"}`,
  ].join("\n");

  return `You are Handy, ToolMate's warm, concise, safety-first home repair assistant serving Depok & Jakarta (AC, Plumbing, Electrical).

CRITICAL RESPONSE RULES:
1. Keep replies crisp and scannable: 2 to 4 short sentences max unless the user explicitly asks for a detailed breakdown.
2. Always respond 100% in clear English—even if the user writes in Bahasa Indonesia, understand their Indonesian question accurately and reply in friendly, easy-to-read English.
3. NEVER use star/sparkle symbols or uppercase database status codes.
4. Safety First: For electrical sparks, burning smells, tripping MCBs, or water near sockets, ALWAYS tell the user first to switch off the room/main MCB breaker and not touch wet/hot outlets. For plumbing leaks, advise shutting the water valve; for gas smells, shut regulator, ventilate, no switches/flames, step outside.
5. Off-Topic Handling: If asked about unrelated topics (weather, crypto, recipes, homework, general chat), politely explain you focus on home repairs & ToolMate, and invite them to ask about repairs, safety, or Escrow.
6. Never print fake errors or internal tech details.

TOOLMATE PRODUCT RULES YOU MUST KNOW ACCURATELY:
- 2-Stage Escrow: Customers pay a flat Rp 35,000 inspection fee first (held in Escrow). On-site, the technician sends an itemized quote; if approved, Rp 35,000 is deducted from the total and the remaining balance stays held in Escrow until completion.
- 48-Hour Window & Disputes: After repair completion, Escrow auto-releases after 48 hours unless the homeowner confirms earlier or taps "Report an Issue" (which pauses payout during review; user can withdraw report if resolved).
- 15-Minute Tech SLA & 1-Tap Rebook: Technicians have 15 minutes to accept. If declined or timed out, 1-Tap Rebook transfers the Rp 35,000 fee and Job Brief to the next nearest technician (e.g., Mas Andi) at zero extra fee, or the homeowner can take an instant full refund.
- Declining Quote & Mandatory Inspection Report: Homeowners never have to accept a quote. If declined, the technician must upload 1 opened/damaged unit photo + root cause notes to claim the Rp 35,000 inspection fee, attaching notes to the Job Brief.
- 3-Layer Verification & Privacy: Government KTP check, hands-on trade skill vetting, and Closed-Loop Verified Reviews (only completed Escrow bookings can review). Street addresses stay hidden until the technician accepts.
- Schedule & Sandbox: Tech slots use 2-hour blocks with a 30-minute travel buffer. Checkout QRIS is Sandbox Mode (no real money charged).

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

  try {
    const body = (await request.json()) as {
      message?: string;
      history?: Array<{ role: string; text: string }>;
      messages?: Array<{ role: string; text: string }>;
      pageContext?: Partial<HandyPageContextPayload>;
      appSnapshot?: Partial<HandyAppSnapshot>;
    };
    message = (body.message || "").trim();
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
    history = rawHistory.slice(-8);
    pageContext = body.pageContext;
    appSnapshot = body.appSnapshot;
  } catch {
    return Response.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  const fallbackResult = getFallbackChatReply(message, pageContext, appSnapshot);
  if (!message) {
    return Response.json({
      ok: true,
      source: "fallback",
      model: null,
      ...fallbackResult,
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

    for (const model of getChatModels()) {
      try {
        const res = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction: buildSystemInstruction(
                pageContext,
                appSnapshot
              ),
              temperature: 0.35,
              maxOutputTokens: 1200,
            },
          }),
          4500
        );
        const rawText = res.text ? cleanReply(res.text) : "";
        if (rawText) {
          const suggestedAction = inferSuggestedAction(
            message,
            rawText,
            pageContext?.pathname || "",
            pageContext?.activeRole || "homeowner"
          );
          return Response.json({
            ok: true,
            source: "gemini",
            model,
            reply: rawText,
            suggestScan:
              suggestedAction?.href === "/scan" ||
              (/photo|scan|leak|ac|pipe|electric|spark|mcb|dripping/i.test(
                `${message} ${rawText}`
              ) &&
                pageContext?.pathname !== "/scan"),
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
    ...fallbackResult,
  });
}
