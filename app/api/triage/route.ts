import { GoogleGenAI, Type } from "@google/genai";
import { apiError, createSupabaseAdmin } from "@/lib/supabase";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  validateImageBuffer,
} from "@/lib/imageValidation";
import { resolveOptionalAuth } from "@/lib/authGuard";
import { sanitizeLocale, type Locale } from "@/lib/i18n";
import { DEMO_USERS, getFallbackTriageResult } from "@/lib/demoFallback";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import {
  OPTIMAL_HAZARD_THRESHOLD,
  clampHazardScore,
  evaluateDeterministicSafety,
  resolveFinalHazardDecision,
  type DeterministicSafetyResult,
  type TriageWithSafety,
} from "@/lib/safetyRules";

const TRIAGE_RATE_LIMIT = 10;
const TRIAGE_WINDOW_MS = 10 * 60 * 1000;
const MAX_TRIAGE_SYMPTOMS = 15;
const MAX_TRIAGE_SYMPTOM_LENGTH = 80;

function normalizeSymptoms(raw: string[]): string[] {
  return raw
    .map((s) =>
      String(s)
        .replace(/[\r\n]+/g, " ")
        .trim()
        .slice(0, MAX_TRIAGE_SYMPTOM_LENGTH)
    )
    .filter(Boolean)
    .slice(0, MAX_TRIAGE_SYMPTOMS);
}

function getTriageModels(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  return Array.from(
    new Set([
      primary,
      "gemini-3.5-flash",
      "gemini-3.1-flash-lite",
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

function parseDataUrl(
  dataUrl: string
): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  if (match[1].includes("svg")) return null;
  return { mimeType: match[1], base64: match[2] };
}

function cleanText(input: string): string {
  return input
    .replace(/✦/g, "")
    .replace(
      /\b(WAITING_TECH|HELD_IN_ESCROW|REBOOK_REQUIRED|DECLINED_REPORT_REQUIRED|PENDING_PAYMENT|COMPLETED_DIY|HAZARD_FLAGGED)\b/g,
      "in progress"
    )
    .trim();
}

const TRIAGE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    trade_category: {
      type: Type.STRING,
      enum: ["ac", "plumbing", "electrical"],
    },
    issue_summary: { type: Type.STRING },
    safety_alert: { type: Type.STRING, nullable: true },
    symptom_checklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    estimated_price_min: { type: Type.INTEGER },
    estimated_price_max: { type: Type.INTEGER },
    job_brief: { type: Type.STRING },
    hazard_score: { type: Type.INTEGER },
    hazard_reasons: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "trade_category",
    "issue_summary",
    "safety_alert",
    "symptom_checklist",
    "estimated_price_min",
    "estimated_price_max",
    "job_brief",
    "hazard_score",
    "hazard_reasons",
  ],
};

function sanitizeTriage(
  raw: Partial<TriageWithSafety>,
  fallback: TriageWithSafety,
  ruleResult: DeterministicSafetyResult
): TriageWithSafety {
  const category =
    raw.trade_category === "ac" ||
    raw.trade_category === "plumbing" ||
    raw.trade_category === "electrical"
      ? raw.trade_category
      : fallback.trade_category;

  const minPrice =
    typeof raw.estimated_price_min === "number" && raw.estimated_price_min > 0
      ? Math.round(raw.estimated_price_min)
      : fallback.estimated_price_min;
  const maxPrice =
    typeof raw.estimated_price_max === "number" &&
    raw.estimated_price_max >= minPrice
      ? Math.round(raw.estimated_price_max)
      : Math.max(minPrice + 100000, fallback.estimated_price_max);

  const rawAlert =
    raw.safety_alert === null || raw.safety_alert === undefined
      ? null
      : cleanText(String(raw.safety_alert)) || null;

  const hazardScore = clampHazardScore(
    raw.hazard_score,
    rawAlert ? 75 : fallback.hazard_score
  );

  const sanitizedReasons = Array.isArray(raw.hazard_reasons)
    ? raw.hazard_reasons
        .map((item) => cleanText(String(item)))
        .filter(Boolean)
        .slice(0, 3)
    : [];

  if (sanitizedReasons.length === 0 && ruleResult.triggered) {
    sanitizedReasons.push(
      "Immediate safety hazard indicators were detected in your description or selected symptoms."
    );
  }

  const decision = resolveFinalHazardDecision(
    hazardScore,
    rawAlert,
    ruleResult,
    OPTIMAL_HAZARD_THRESHOLD
  );

  return {
    trade_category: category,
    issue_summary:
      cleanText(raw.issue_summary || "") || fallback.issue_summary,
    safety_alert: decision.safety_alert,
    symptom_checklist:
      Array.isArray(raw.symptom_checklist) && raw.symptom_checklist.length > 0
        ? raw.symptom_checklist
            .map((item) => cleanText(String(item)))
            .filter(Boolean)
            .slice(0, 5)
        : fallback.symptom_checklist,
    estimated_price_min: minPrice,
    estimated_price_max: maxPrice,
    job_brief: cleanText(raw.job_brief || "") || fallback.job_brief,
    hazard_score: hazardScore,
    hazard_reasons: sanitizedReasons,
    is_hazard: decision.is_hazard,
    decision_source: decision.decision_source,
    threshold_used: decision.threshold_used,
    matched_safety_rules: decision.matched_safety_rules,
  };
}

function buildTriageSystemInstruction(locale: Locale): string {
  const langRule =
    locale === "id"
      ? `- Output all human-facing text fields (issue_summary, safety_alert, symptom_checklist, job_brief, hazard_reasons) in natural, clear Bahasa Indonesia. Keep trade_category strictly as "ac", "plumbing", or "electrical" and hazard_score as an integer.`
      : `- Output 100% in clear, concise English (even if user input is in Indonesian).`;

  return `You are Handy, ToolMate's home repair safety & triage specialist in Indonesia.
Return strict JSON matching the schema for any home repair scenario:
- AC Repair: indoor water leak near socket (HIGH electrical alert: turn off room MCB breaker), AC blowing warm air / musty odor, noisy outdoor unit.
- Plumbing: leaking pipes, clogged sink/drain, broken faucet, water pump issue (advise shutting water valve if leaking).
- Electrical: tripping MCB breaker, burning smell / sparks at outlet (CRITICAL safety_alert: turn off room/main MCB immediately, do not touch), dead switch/lamp.
- Unclear photo/note: still provide safe initial guidance, closest trade_category (ac, plumbing, or electrical), and fair local estimate.

STRICT NO-DIY-STEPS GUARD (NEVER VIOLATE, EVEN FOR LOW OR MEDIUM RISK):
- NEVER give technical repair steps, how-to-fix instructions, or DIY tutorials in issue_summary, job_brief, safety_alert, or symptom_checklist. Paid guided checks belong to Online Tech Consultant / Konsultan Teknis Online (Rp 15,000) and physical repairs belong to On-Site Verified Pro / Teknisi Kunjungan Terverifikasi (Rp 35,000).
- Restrict Handy initial guidance strictly to 3 things only:
  1. Possible surface-level causes (e.g. likely clogged drain line, worn seal, or dusty filter).
  2. What NOT to do (e.g. do not open the casing, do not touch wet outlets, do not use chemical drain cleaners).
  3. Safe stabilization precautions without tools or disassembly (e.g. turn off the room MCB breaker if dry and reachable, close the shut-off valve, wipe standing water, keep away from outlets).

Rules:
${langRule}
- Never include sparkle/star characters or uppercase database enum names.
- Provide realistic local repair reference price integers in Indonesian Rupiah (e.g. 120000 to 350000).
- Set hazard_score as an integer from 0 to 100 estimating immediate safety hazard likelihood/severity (electrical shock, short circuit, water near live outlet/wiring, sparks, burning smell, smoke, fire, tripping MCB, gas leak).
- Safety-biased calibration: missing a real hazard is far more dangerous than a false alarm. If uncertain between safe and hazardous, assign hazard_score >= 45.
- Provide hazard_reasons as an array of up to 3 concise visual or contextual reasons explaining the score (empty array [] only if clearly routine and safe).
- Keep safety_alert focused on immediate stabilization and what NOT to do only (turn off breaker/valve if safely reachable, stay clear, wait for a verified technician) with zero DIY repair instructions.
- Set safety_alert to null only if clearly safe (hazard_score < ${OPTIMAL_HAZARD_THRESHOLD} and no immediate electrical/water/fire/gas hazard).`;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limitRes = consumeRateLimit(
    `triage:${ip}`,
    TRIAGE_RATE_LIMIT,
    TRIAGE_WINDOW_MS
  );
  if (!limitRes.allowed) {
    return buildRateLimitResponse(
      limitRes.retryAfterSeconds,
      "Too many scans in a short time. Please wait a few minutes and try again."
    );
  }

  let authenticatedUserId: string | null = null;
  if (request.headers.get("authorization")) {
    const adminForAuth = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, adminForAuth);
    if (auth.response) return auth.response;
    authenticatedUserId = auth.user?.id ?? null;
  }

  let description = "";
  let symptoms: string[] = [];
  let photoUrl = "/demo/ac-leaking.jpg";
  let imageBase64: string | null = null;
  let imageMimeType = "image/jpeg";
  let locale: Locale = "en";

  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      locale = sanitizeLocale(formData.get("locale"));
      description = String(formData.get("description") || "")
        .trim()
        .slice(0, 300);
      const rawSymptoms = formData.get("symptoms");
      if (typeof rawSymptoms === "string" && rawSymptoms.trim()) {
        try {
          const parsed = JSON.parse(rawSymptoms);
          if (Array.isArray(parsed)) symptoms = parsed.map(String);
        } catch {
          symptoms = rawSymptoms
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }
      const samplePhotoUrl = formData.get("samplePhotoUrl");
      if (typeof samplePhotoUrl === "string" && samplePhotoUrl.trim()) {
        const trimmedSample = samplePhotoUrl.trim();
        photoUrl = trimmedSample;
        const parsedSample = parseDataUrl(trimmedSample);
        if (parsedSample) {
          imageBase64 = parsedSample.base64;
          imageMimeType = parsedSample.mimeType;
        }
      }

      const photoFile = formData.get("photo");
      if (photoFile instanceof File && photoFile.size > 0) {
        if (photoFile.size > MAX_IMAGE_UPLOAD_BYTES) {
          return apiError(
            "Photo size must be 5 MB or smaller.",
            "PHOTO_TOO_LARGE",
            400
          );
        }
        const buffer = Buffer.from(await photoFile.arrayBuffer());
        const imgCheck = validateImageBuffer(
          buffer,
          photoFile.type,
          MAX_IMAGE_UPLOAD_BYTES
        );
        if (!imgCheck.ok) {
          return apiError(
            imgCheck.error,
            imgCheck.code === "PHOTO_TOO_LARGE"
              ? "PHOTO_TOO_LARGE"
              : "INVALID_PHOTO",
            400
          );
        }
        imageMimeType = imgCheck.mime;
        imageBase64 = buffer.toString("base64");

        // Upload to Supabase Storage bucket `issue-photos` when configured
        try {
          const admin = createSupabaseAdmin();
          const objectPath = `triage/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${imgCheck.ext}`;
          const { error: uploadErr } = await withTimeout(
            admin.storage
              .from("issue-photos")
              .upload(objectPath, buffer, {
                contentType: imgCheck.mime,
                upsert: false,
              }),
            3000
          );
          if (!uploadErr) {
            const { data: pub } = admin.storage
              .from("issue-photos")
              .getPublicUrl(objectPath);
            if (pub?.publicUrl) {
              photoUrl = pub.publicUrl;
            }
          }
        } catch {
          // Graceful fallback: keep sample/client preview URL when storage bucket is not set up
        }
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as {
        description?: string;
        symptoms?: string[];
        photoUrl?: string;
        photoBase64?: string;
        photoDataUrl?: string;
        mimeType?: string;
        locale?: unknown;
      };
      locale = sanitizeLocale(body.locale);
      description =
        typeof body.description === "string"
          ? body.description.trim().slice(0, 300)
          : "";
      symptoms = Array.isArray(body.symptoms) ? body.symptoms.map(String) : [];
      if (body.photoUrl) photoUrl = body.photoUrl;
      if (typeof body.photoBase64 === "string" && body.photoBase64.trim()) {
        const trimmedBase64 = body.photoBase64.trim();
        const parsedInline = parseDataUrl(trimmedBase64);
        if (parsedInline) {
          imageBase64 = parsedInline.base64;
          imageMimeType = parsedInline.mimeType;
        } else if (trimmedBase64.startsWith("data:")) {
          return apiError(
            "Please upload a valid JPG, PNG, or WebP photo.",
            "INVALID_PHOTO",
            400
          );
        } else {
          const requestedMime = (body.mimeType || "image/jpeg").toLowerCase();
          if (
            requestedMime !== "image/jpeg" &&
            requestedMime !== "image/png" &&
            requestedMime !== "image/webp"
          ) {
            return apiError(
              "Please upload a valid JPG, PNG, or WebP photo.",
              "INVALID_PHOTO",
              400
            );
          }
          imageBase64 = trimmedBase64;
          imageMimeType = requestedMime;
        }
      } else if (
        typeof body.photoDataUrl === "string" &&
        body.photoDataUrl.trim()
      ) {
        const parsedData = parseDataUrl(body.photoDataUrl.trim());
        if (!parsedData) {
          return apiError(
            "Please upload a valid JPG, PNG, or WebP photo.",
            "INVALID_PHOTO",
            400
          );
        }
        imageBase64 = parsedData.base64;
        imageMimeType = parsedData.mimeType;
      }
    }
  } catch {
    // Keep defaults for fallback
  }

  symptoms = normalizeSymptoms(symptoms);

  const ruleResult = evaluateDeterministicSafety(symptoms, description);
  const fallback = getFallbackTriageResult(description, symptoms, locale);
  let triage: TriageWithSafety = fallback;
  let source: "gemini" | "fallback" = "fallback";
  let modelUsed: string | null = null;

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      `Homeowner description: ${description.trim() || "No description provided; evaluate based on photo/symptoms."}`,
      `Confirmed symptoms: ${symptoms.length > 0 ? symptoms.join("; ") : "None checked"}`,
      `Attached preview reference: ${photoUrl.startsWith("data:") ? "Uploaded customer photo" : photoUrl}`,
    ].join("\n");

    const contents: Array<
      string | { inlineData: { mimeType: string; data: string } }
    > = imageBase64
      ? [{ inlineData: { mimeType: imageMimeType, data: imageBase64 } }, prompt]
      : [prompt];

    for (const model of getTriageModels()) {
      try {
        const res = await withTimeout(
          ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: buildTriageSystemInstruction(locale),
              responseMimeType: "application/json",
              responseSchema: TRIAGE_RESPONSE_SCHEMA,
              temperature: 0,
            },
          }),
          4500
        );
        if (res.text) {
          const parsed = JSON.parse(res.text) as Partial<TriageWithSafety>;
          triage = sanitizeTriage(parsed, fallback, ruleResult);
          source = "gemini";
          modelUsed = model;
          break;
        }
      } catch {
        // Try next model or fall back gracefully
      }
    }
  }

  let requestId: string | null = null;
  try {
    const admin = createSupabaseAdmin();
    const insertPromise = Promise.resolve(
      admin
        .from("service_requests")
        .insert({
          homeowner_id: authenticatedUserId ?? DEMO_USERS.homeowner.id,
          photo_url: photoUrl,
          description:
            description.trim() ||
            (symptoms.length > 0 ? symptoms.join("; ") : triage.issue_summary),
          ai_triage_json: triage,
        })
        .select("id")
        .single()
    );
    const { data, error } = await withTimeout(insertPromise, 2500);
    if (!error && data?.id) {
      requestId = data.id as string;
    }
  } catch {
    // Graceful fallback if DB is unreachable or not seeded yet
  }

  return Response.json({
    ok: true,
    source,
    model: modelUsed,
    locale,
    triage,
    photoUrl,
    requestId,
  });
}
