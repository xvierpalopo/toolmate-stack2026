import { randomUUID } from "node:crypto";
import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidTradeCategory,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  assertAnonymousPilotScope,
  assertAnonymousRequestPilotScope,
  assertAnonymousTechnicianPilotScope,
  assertDemoOnlyPilotActorAndRequest,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { DEMO_USERS } from "@/lib/demoFallback";
import { sanitizeChatMessage } from "@/lib/consultSafety";
import { evaluateDeterministicSafety } from "@/lib/safetyRules";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import {
  countAvailableOnlineConsultants,
  extractOnlineConsult,
  extractUserHazardFlag,
  isConsultCreditEligible,
  isTriageHighRisk,
  mergeOnlineConsultIntoTriage,
  resolveAcceptsOnlineConsult,
  stripClientControlledTriageFields,
  type OnlineConsultMessage,
  type OnlineConsultRecord,
} from "@/lib/consultDefaults";
import type { HandyTriageResult, ServiceRequest, TradeCategory } from "@/types/database";

const CONSULT_MSG_RATE_LIMIT = 30;
const CONSULT_MSG_WINDOW_MS = 10 * 60 * 1000;
const CONSULT_MAX_MESSAGE_LENGTH = 500;

// In-process atomic claim guard so concurrent Promise.all accepts cannot race
const inFlightAccepts = new Set<string>();

interface TechLookupRow {
  id: string;
  user_id: string;
  trade_category: TradeCategory;
  is_verified: boolean;
  verification_profile?: Record<string, unknown> | null;
}

async function resolveTechnicianForConsult(
  admin: ReturnType<typeof createSupabaseAdmin>,
  authUserId: string | null,
  technicianIdParam: string | null
): Promise<{ tech: TechLookupRow | null; errorResponse: Response | null }> {
  if (technicianIdParam && !isValidUuid(technicianIdParam)) {
    return {
      tech: null,
      errorResponse: apiError(
        "technician_id must be a valid UUID.",
        "INVALID_TECHNICIAN_ID",
        400
      ),
    };
  }

  if (authUserId) {
    if (technicianIdParam) {
      const { data, error } = await admin
        .from("technicians")
        .select("id, user_id, trade_category, is_verified, verification_profile")
        .eq("id", technicianIdParam)
        .maybeSingle();
      if (error) {
        return {
          tech: null,
          errorResponse: apiError("Failed to load technician.", "DB_QUERY_FAILED", 500),
        };
      }
      if (!data || String(data.user_id) !== authUserId) {
        return {
          tech: null,
          errorResponse: apiError(
            "You do not have permission to act as this technician.",
            "FORBIDDEN",
            403
          ),
        };
      }
      return { tech: data as TechLookupRow, errorResponse: null };
    }

    const { data, error } = await admin
      .from("technicians")
      .select("id, user_id, trade_category, is_verified, verification_profile")
      .eq("user_id", authUserId)
      .maybeSingle();
    if (error) {
      return {
        tech: null,
        errorResponse: apiError("Failed to load technician.", "DB_QUERY_FAILED", 500),
      };
    }
    if (!data) {
      return {
        tech: null,
        errorResponse: apiError(
          "Technician profile not found.",
          "TECHNICIAN_NOT_FOUND",
          404
        ),
      };
    }
    return { tech: data as TechLookupRow, errorResponse: null };
  }

  if (!technicianIdParam) {
    return {
      tech: null,
      errorResponse: apiError(
        "technicianId is required.",
        "INVALID_TECHNICIAN_ID",
        400
      ),
    };
  }

  const { data, error } = await admin
    .from("technicians")
    .select("id, user_id, trade_category, is_verified, verification_profile")
    .eq("id", technicianIdParam)
    .maybeSingle();
  if (error) {
    return {
      tech: null,
      errorResponse: apiError("Failed to load technician.", "DB_QUERY_FAILED", 500),
    };
  }
  if (!data) {
    return {
      tech: null,
      errorResponse: apiError(
        "Technician profile not found.",
        "TECHNICIAN_NOT_FOUND",
        404
      ),
    };
  }
  const anonTechBlocked = assertAnonymousTechnicianPilotScope(
    data as TechLookupRow
  );
  if (anonTechBlocked) {
    return { tech: null, errorResponse: anonTechBlocked };
  }
  return { tech: data as TechLookupRow, errorResponse: null };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode")?.trim() || "session";
    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    if (mode === "availability") {
      const categoryParam = url.searchParams.get("category")?.trim() || "";
      if (!isValidTradeCategory(categoryParam)) {
        return apiError(
          "Invalid category. Expected 'ac', 'plumbing', or 'electrical'.",
          "INVALID_CATEGORY",
          400
        );
      }
      const requestId = url.searchParams.get("requestId")?.trim() || "";
      if (requestId && isValidUuid(requestId)) {
        const { data: reqRow } = await admin
          .from("service_requests")
          .select("id, ai_triage_json")
          .eq("id", requestId)
          .maybeSingle();
        if (reqRow && isTriageHighRisk((reqRow as ServiceRequest).ai_triage_json)) {
          return apiError(
            "Online Tech Consultant is locked for high-risk safety issues. Please book an On-Site Verified Pro.",
            "CONSULT_BLOCKED_HIGH_RISK",
            403
          );
        }
      }

      const availableCount = await countAvailableOnlineConsultants(
        admin,
        categoryParam
      );
      return apiOk(
        {
          available: availableCount > 0,
          available_count: availableCount,
          category: categoryParam,
        },
        200
      );
    }

    if (mode === "queue") {
      const techIdParam =
        url.searchParams.get("technicianId")?.trim() ||
        url.searchParams.get("technician_id")?.trim() ||
        null;
      const { tech, errorResponse } = await resolveTechnicianForConsult(
        admin,
        authUser?.id ?? null,
        techIdParam
      );
      if (errorResponse || !tech) {
        return errorResponse ?? apiError("Technician not found.", "TECHNICIAN_NOT_FOUND", 404);
      }
      if (!tech.is_verified) {
        return apiError(
          "Your account must be verified to view online consultations.",
          "TECHNICIAN_NOT_VERIFIED",
          403
        );
      }

      const { data: reqRows, error: reqErr } = await admin
        .from("service_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (reqErr) {
        return apiError(
          "Failed to load online consultation queue.",
          "DB_QUERY_FAILED",
          500
        );
      }

      const allReqs = (reqRows ?? []) as ServiceRequest[];
      const matched = allReqs.filter((row) => {
        const consult = extractOnlineConsult(row.ai_triage_json);
        if (!consult) return false;
        if (consult.payment_status !== "PAID") return false;
        if (consult.trade_category !== tech.trade_category) return false;
        if (consult.status === "WAITING_TECH") {
          if (isTriageHighRisk(row.ai_triage_json)) return false;
          return !consult.declined_by.includes(tech.id);
        }
        return (
          consult.technician_id === tech.id &&
          (consult.status === "ACTIVE" ||
            consult.status === "HAZARD_FLAGGED" ||
            consult.status === "ESCALATED" ||
            consult.status === "COMPLETED_DIY")
        );
      });

      const homeownerIds = Array.from(
        new Set(matched.map((r) => r.homeowner_id).filter(Boolean))
      );
      const homeownerNames = new Map<string, string>();
      if (homeownerIds.length > 0) {
        const { data: profiles } = await admin
          .from("profiles")
          .select("id, full_name")
          .in("id", homeownerIds);
        for (const p of (profiles ?? []) as Array<{ id: string; full_name?: string }>) {
          if (p.id && p.full_name) {
            homeownerNames.set(String(p.id), String(p.full_name));
          }
        }
      }

      const items = matched.map((row) => {
        const triage = (row.ai_triage_json ?? {}) as Partial<HandyTriageResult>;
        const consult = extractOnlineConsult(row.ai_triage_json)!;
        return {
          request_id: row.id,
          homeowner_name: homeownerNames.get(row.homeowner_id) || "Homeowner",
          issue_summary: triage.issue_summary || row.description || "Home Repair Issue",
          job_brief: triage.job_brief || row.description || "",
          description: row.description || "",
          photo_url: row.photo_url || "/demo/ac-leaking.jpg",
          symptom_checklist: Array.isArray(triage.symptom_checklist)
            ? triage.symptom_checklist
            : [],
          trade_category: consult.trade_category,
          online_consult: consult,
        };
      });

      return apiOk(
        {
          technician_id: tech.id,
          trade_category: tech.trade_category,
          accepts_online_consult: resolveAcceptsOnlineConsult(
            tech.id,
            tech.verification_profile,
            true
          ),
          items,
        },
        200
      );
    }

    // Default: session fetch by requestId
    const requestId =
      url.searchParams.get("requestId")?.trim() ||
      url.searchParams.get("request_id")?.trim() ||
      "";
    if (!isValidUuid(requestId)) {
      return apiError(
        "requestId must be a valid UUID.",
        "INVALID_REQUEST_ID",
        400
      );
    }

    const { data: reqRow, error: reqErr } = await admin
      .from("service_requests")
      .select("*")
      .eq("id", requestId)
      .maybeSingle();

    if (reqErr) {
      return apiError("Failed to load consultation.", "DB_QUERY_FAILED", 500);
    }
    if (!reqRow) {
      return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
    }

    const req = reqRow as ServiceRequest;
    const consult = extractOnlineConsult(req.ai_triage_json);

    if (authUser) {
      if (req.homeowner_id !== authUser.id) {
        const { data: techRow } = await admin
          .from("technicians")
          .select("id, trade_category, is_verified")
          .eq("user_id", authUser.id)
          .maybeSingle();
        const canTechView =
          Boolean(techRow?.is_verified) &&
          Boolean(consult) &&
          (consult?.technician_id === techRow?.id ||
            (consult?.status === "WAITING_TECH" &&
              consult?.trade_category === techRow?.trade_category));
        if (!canTechView) {
          return apiError(
            "You do not have permission to view this consultation.",
            "FORBIDDEN",
            403
          );
        }
      }
    } else {
      const anonBlocked = assertAnonymousRequestPilotScope(req);
      if (anonBlocked) return anonBlocked;
    }

    const triage = (req.ai_triage_json ?? {}) as Partial<HandyTriageResult>;
    return apiOk(
      {
        request_id: req.id,
        issue_summary: triage.issue_summary || req.description || "Home Repair Issue",
        description: req.description || "",
        photo_url: req.photo_url || "/demo/ac-leaking.jpg",
        trade_category: consult?.trade_category ?? triage.trade_category ?? "ac",
        is_hazard: isTriageHighRisk(req.ai_triage_json),
        user_hazard_flag: extractUserHazardFlag(req.ai_triage_json),
        online_consult: consult,
        credit_eligible: isConsultCreditEligible(req.ai_triage_json),
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load online consultation.";
    return apiError(message, "ONLINE_CONSULT_GET_FAILED", 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const action = typeof body.action === "string" ? body.action.trim() : "";
    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    if (action === "init") {
      const rawReqId =
        typeof body.request_id === "string" && isValidUuid(body.request_id)
          ? body.request_id.trim()
          : null;

      let reqRow: ServiceRequest | null = null;
      if (rawReqId) {
        const { data } = await admin
          .from("service_requests")
          .select("*")
          .eq("id", rawReqId)
          .maybeSingle();
        if (!data) {
          return apiError(
            "Consultation request not found.",
            "REQUEST_NOT_FOUND",
            404
          );
        }
        reqRow = data as ServiceRequest;
      }

      if (reqRow) {
        if (authUser) {
          if (reqRow.homeowner_id !== authUser.id) {
            return apiError(
              "You do not have permission to start a consultation for this request.",
              "FORBIDDEN",
              403
            );
          }
        } else {
          const anonBlocked = assertAnonymousRequestPilotScope(reqRow);
          if (anonBlocked) return anonBlocked;
        }
      }

      const cleanClientTriage = stripClientControlledTriageFields(
        body.triage_result
      );
      const triageCandidate = reqRow
        ? reqRow.ai_triage_json
        : cleanClientTriage;
      const bodyDescription =
        typeof body.description === "string" ? body.description.trim() : "";

      if (
        isTriageHighRisk(reqRow ? reqRow.ai_triage_json : body.triage_result)
      ) {
        return apiError(
          "Online Tech Consultant is locked for high-risk safety issues. Please book an On-Site Verified Pro.",
          "CONSULT_BLOCKED_HIGH_RISK",
          403
        );
      }

      const candidateRecord = (triageCandidate ?? null) as Partial<HandyTriageResult> | null;
      const combinedSafetyText = [
        reqRow?.description || "",
        bodyDescription,
        typeof candidateRecord?.issue_summary === "string"
          ? candidateRecord.issue_summary
          : "",
        typeof candidateRecord?.job_brief === "string"
          ? candidateRecord.job_brief
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      const candidateSymptoms: string[] = [
        ...(Array.isArray(body.symptoms) ? body.symptoms.map(String) : []),
        ...(Array.isArray(candidateRecord?.symptom_checklist)
          ? candidateRecord.symptom_checklist.map(String)
          : []),
      ];

      if (!reqRow && !combinedSafetyText.trim()) {
        return apiError(
          "Please describe your issue first before starting an online consultation.",
          "TRIAGE_REQUIRED",
          400
        );
      }

      if (
        evaluateDeterministicSafety(candidateSymptoms, combinedSafetyText)
          .triggered
      ) {
        return apiError(
          "Online Tech Consultant is locked for high-risk safety issues. Please book an On-Site Verified Pro.",
          "CONSULT_BLOCKED_HIGH_RISK",
          403
        );
      }

      const candidateTrade = (
        triageCandidate as Partial<HandyTriageResult> | null
      )?.trade_category;
      const rawCategory: TradeCategory =
        (typeof body.trade_category === "string" &&
        isValidTradeCategory(body.trade_category)
          ? body.trade_category
          : null) ??
        (typeof candidateTrade === "string" && isValidTradeCategory(candidateTrade)
          ? candidateTrade
          : "ac");

      const existingConsult = reqRow
        ? extractOnlineConsult(reqRow.ai_triage_json)
        : null;
      if (reqRow && existingConsult?.payment_status === "PAID") {
        return apiOk(
          {
            request_id: reqRow.id,
            online_consult: existingConsult,
          },
          200
        );
      }

      const availableCount = await countAvailableOnlineConsultants(
        admin,
        rawCategory
      );
      if (availableCount === 0) {
        return apiError(
          "No specialists are taking online consults right now. Please book an On-Site Verified Pro (Rp 35,000).",
          "NO_CONSULTANT_AVAILABLE",
          409
        );
      }

      const nowIso = new Date().toISOString();
      if (!reqRow) {
        const homeownerId = authUser?.id || DEMO_USERS.homeowner.id;
        const description =
          typeof body.description === "string" && body.description.trim()
            ? body.description.trim()
            : (triageCandidate as Partial<HandyTriageResult> | null)
                ?.issue_summary || "Home repair consultation";
        const photoUrl =
          typeof body.photo_url === "string" && body.photo_url.trim()
            ? body.photo_url.trim()
            : "/demo/ac-leaking.jpg";

        const mergedTriage = mergeOnlineConsultIntoTriage(
          triageCandidate,
          {
            status: "PENDING_PAYMENT",
            amount: 15000,
            trade_category: rawCategory,
            payment_status: "PENDING",
            declined_by: [],
            messages: [],
            created_at: nowIso,
            updated_at: nowIso,
          },
          rawCategory
        );

        const { data: created, error: createErr } = await admin
          .from("service_requests")
          .insert({
            homeowner_id: homeownerId,
            photo_url: photoUrl,
            description,
            ai_triage_json: mergedTriage,
          })
          .select("*")
          .single();

        if (createErr || !created) {
          return apiError(
            createErr?.message || "Failed to initialize consultation.",
            "CONSULT_INIT_FAILED",
            500
          );
        }
        const createdReq = created as ServiceRequest;
        return apiOk(
          {
            request_id: createdReq.id,
            online_consult: extractOnlineConsult(createdReq.ai_triage_json),
          },
          200
        );
      }

      const mergedTriage = mergeOnlineConsultIntoTriage(
        reqRow.ai_triage_json,
        {
          status: existingConsult?.status ?? "PENDING_PAYMENT",
          amount: 15000,
          trade_category: rawCategory,
          payment_status: existingConsult?.payment_status ?? "PENDING",
          updated_at: nowIso,
        },
        rawCategory
      );

      const { error: updErr } = await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", reqRow.id);

      if (updErr) {
        return apiError(
          "Failed to initialize consultation.",
          "CONSULT_INIT_FAILED",
          500
        );
      }

      return apiOk(
        {
          request_id: reqRow.id,
          online_consult: extractOnlineConsult(mergedTriage),
        },
        200
      );
    }

    if (action === "confirm_demo_payment") {
      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      const requestId = body.request_id.trim();
      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) {
        return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
      }
      const req = reqRow as ServiceRequest;
      if (authUser) {
        if (req.homeowner_id !== authUser.id) {
          return apiError("Forbidden.", "FORBIDDEN", 403);
        }
      } else {
        const anonBlocked = assertAnonymousRequestPilotScope(req);
        if (anonBlocked) return anonBlocked;
      }
      const demoOnlyBlocked = assertDemoOnlyPilotActorAndRequest(
        authUser,
        req.homeowner_id
      );
      if (demoOnlyBlocked) return demoOnlyBlocked;
      if (isTriageHighRisk(req.ai_triage_json)) {
        return apiError(
          "Online Tech Consultant is locked for high-risk safety issues.",
          "CONSULT_BLOCKED_HIGH_RISK",
          403
        );
      }

      const existing = extractOnlineConsult(req.ai_triage_json);
      const nowIso = new Date().toISOString();
      const hasPaidNotice = existing?.messages.some(
        (m) =>
          m.sender_role === "system" &&
          m.content.toLowerCase().includes("payment confirmed")
      );
      const nextMessages: OnlineConsultMessage[] = hasPaidNotice
        ? existing?.messages ?? []
        : [
            ...(existing?.messages ?? []),
            {
              id: `sys-${randomUUID().slice(0, 8)}`,
              sender_role: "system",
              sender_name: "ToolMate",
              content:
                "Payment confirmed (Rp 15,000). Waiting for a verified specialist to join your consultation.",
              created_at: nowIso,
            },
          ];

      const nextStatus =
        !existing || existing.status === "PENDING_PAYMENT"
          ? "WAITING_TECH"
          : existing.status;

      const mergedTriage = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
        status: nextStatus,
        payment_status: "PAID",
        paid_at: existing?.paid_at ?? nowIso,
        messages: nextMessages,
        updated_at: nowIso,
      });

      await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", req.id);

      return apiOk(
        {
          request_id: req.id,
          online_consult: extractOnlineConsult(mergedTriage),
        },
        200
      );
    }

    if (action === "accept") {
      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      const requestId = body.request_id.trim();

      // Synchronous atomic lock prevents concurrent Promise.all double-accepts
      if (inFlightAccepts.has(requestId)) {
        return apiError(
          "Already taken by another consultant.",
          "CONSULT_ALREADY_TAKEN",
          409
        );
      }
      inFlightAccepts.add(requestId);
      try {
        const techIdParam =
          typeof body.technician_id === "string" && body.technician_id.trim()
            ? body.technician_id.trim()
            : null;
        const { tech, errorResponse } = await resolveTechnicianForConsult(
          admin,
          authUser?.id ?? null,
          techIdParam
        );
        if (errorResponse || !tech) {
          return (
            errorResponse ??
            apiError("Technician not found.", "TECHNICIAN_NOT_FOUND", 404)
          );
        }
        if (!tech.is_verified) {
          return apiError(
            "Your account must be verified to accept online consultations.",
            "TECHNICIAN_NOT_VERIFIED",
            403
          );
        }

        const { data: reqRow } = await admin
          .from("service_requests")
          .select("*")
          .eq("id", requestId)
          .maybeSingle();
        if (!reqRow) {
          return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
        }
        const req = reqRow as ServiceRequest;
        if (!authUser) {
          const anonReqBlocked = assertAnonymousRequestPilotScope(req);
          if (anonReqBlocked) return anonReqBlocked;
        }
        if (isTriageHighRisk(req.ai_triage_json)) {
          return apiError(
            "Online Tech Consultant is locked for high-risk safety issues.",
            "CONSULT_BLOCKED_HIGH_RISK",
            403
          );
        }

        const consult = extractOnlineConsult(req.ai_triage_json);
        if (!consult || consult.payment_status !== "PAID") {
          return apiError(
            "This consultation is still awaiting homeowner payment.",
            "CONSULT_NOT_PAID",
            409
          );
        }

        if (consult.technician_id === tech.id && consult.status === "ACTIVE") {
          return apiOk({ request_id: req.id, online_consult: consult }, 200);
        }

        if (consult.status !== "WAITING_TECH" || consult.technician_id) {
          return apiError(
            "Already taken by another consultant.",
            "CONSULT_ALREADY_TAKEN",
            409
          );
        }

        if (
          consult.trade_category &&
          tech.trade_category !== consult.trade_category
        ) {
          return apiError(
            "Only specialists matching this repair trade can accept this consultation.",
            "TRADE_CATEGORY_MISMATCH",
            403
          );
        }

        let techName =
          typeof body.technician_name === "string" && body.technician_name.trim()
            ? body.technician_name.trim().slice(0, 60)
            : "";
        if (!techName) {
          const { data: profileRow } = await admin
            .from("profiles")
            .select("full_name")
            .eq("id", tech.user_id)
            .maybeSingle();
          techName =
            typeof profileRow?.full_name === "string" && profileRow.full_name.trim()
              ? profileRow.full_name.trim()
              : "Verified Specialist";
        }

        const nowIso = new Date().toISOString();
        const joinMessage: OnlineConsultMessage = {
          id: `sys-${randomUUID().slice(0, 8)}`,
          sender_role: "system",
          sender_name: "ToolMate",
          content: `${techName} joined the consultation. Share your questions below.`,
          created_at: nowIso,
        };

        const mergedTriage = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
          status: "ACTIVE",
          technician_id: tech.id,
          technician_name: techName,
          messages: [...consult.messages, joinMessage],
          updated_at: nowIso,
        });

        const { data: updatedRows, error: updErr } = await admin
          .from("service_requests")
          .update({ ai_triage_json: mergedTriage })
          .eq("id", req.id)
          .eq("ai_triage_json->online_consult->>status", "WAITING_TECH")
          .select("id, ai_triage_json");

        if (updErr) {
          return apiError(
            "Failed to accept consultation.",
            "CONSULT_ACCEPT_FAILED",
            500
          );
        }

        if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
          return apiError(
            "Already taken by another consultant.",
            "CONSULT_ALREADY_TAKEN",
            409
          );
        }

        const verifiedConsult = extractOnlineConsult(
          (updatedRows[0] as ServiceRequest).ai_triage_json
        );
        if (!verifiedConsult || verifiedConsult.technician_id !== tech.id) {
          return apiError(
            "Already taken by another consultant.",
            "CONSULT_ALREADY_TAKEN",
            409
          );
        }

        return apiOk(
          {
            request_id: req.id,
            online_consult: verifiedConsult,
          },
          200
        );
      } finally {
        inFlightAccepts.delete(requestId);
      }
    }

    if (action === "skip") {
      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      const requestId = body.request_id.trim();
      const techIdParam =
        typeof body.technician_id === "string" && body.technician_id.trim()
          ? body.technician_id.trim()
          : null;
      const { tech, errorResponse } = await resolveTechnicianForConsult(
        admin,
        authUser?.id ?? null,
        techIdParam
      );
      if (errorResponse || !tech) {
        return (
          errorResponse ??
          apiError("Technician not found.", "TECHNICIAN_NOT_FOUND", 404)
        );
      }
      if (!tech.is_verified) {
        return apiError(
          "Your account must be verified.",
          "TECHNICIAN_NOT_VERIFIED",
          403
        );
      }

      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) {
        return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
      }
      const req = reqRow as ServiceRequest;
      if (!authUser) {
        const anonReqBlocked = assertAnonymousRequestPilotScope(req);
        if (anonReqBlocked) return anonReqBlocked;
      }
      const consult = extractOnlineConsult(req.ai_triage_json);
      if (!consult) {
        return apiError("Consultation not found.", "CONSULT_NOT_FOUND", 404);
      }
      if (consult.status !== "WAITING_TECH") {
        return apiError(
          "Only waiting consultations can be skipped.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const nextDeclined = Array.from(new Set([...consult.declined_by, tech.id]));
      const mergedTriage = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
        declined_by: nextDeclined,
        updated_at: new Date().toISOString(),
      });

      await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", req.id);

      return apiOk(
        {
          request_id: req.id,
          online_consult: extractOnlineConsult(mergedTriage),
        },
        200
      );
    }

    if (action === "message") {
      const ip = getClientIp(request);
      const limitRes = consumeRateLimit(
        `online-consult-msg:${ip}`,
        CONSULT_MSG_RATE_LIMIT,
        CONSULT_MSG_WINDOW_MS
      );
      if (!limitRes.allowed) {
        return buildRateLimitResponse(
          limitRes.retryAfterSeconds,
          "You've sent too many messages quickly. Please wait a moment and try again."
        );
      }

      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      const requestId = body.request_id.trim();

      const senderRoleRaw =
        typeof body.sender_role === "string" ? body.sender_role.trim() : "";
      if (senderRoleRaw !== "homeowner" && senderRoleRaw !== "technician") {
        return apiError(
          "sender_role must be 'homeowner' or 'technician'.",
          "INVALID_SENDER_ROLE",
          400
        );
      }

      const rawContent = typeof body.content === "string" ? body.content.trim() : "";
      if (rawContent.length > CONSULT_MAX_MESSAGE_LENGTH) {
        return apiError(
          "Your message is too long. Please keep it under 500 characters.",
          "MESSAGE_TOO_LONG",
          400
        );
      }
      const sanitized = sanitizeChatMessage(rawContent);
      if (!sanitized.ok) {
        return apiError(sanitized.error, "INVALID_MESSAGE", 400);
      }

      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) {
        return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
      }
      const req = reqRow as ServiceRequest;
      const consult = extractOnlineConsult(req.ai_triage_json);
      if (!consult) {
        return apiError("Consultation not found.", "CONSULT_NOT_FOUND", 404);
      }

      if (
        consult.status === "HAZARD_FLAGGED" ||
        consult.status === "COMPLETED_DIY" ||
        consult.status === "ESCALATED"
      ) {
        return apiError(
          "This consultation is now read-only.",
          "CONSULT_READ_ONLY",
          409
        );
      }

      if (isTriageHighRisk(req.ai_triage_json)) {
        return apiError(
          "Online Tech Consultant is locked for high-risk safety issues.",
          "CONSULT_BLOCKED_HIGH_RISK",
          403
        );
      }

      if (consult.payment_status !== "PAID") {
        return apiError(
          "Complete payment before sending messages in this consultation.",
          "CONSULT_NOT_PAID",
          409
        );
      }

      if (senderRoleRaw === "homeowner") {
        if (authUser) {
          if (req.homeowner_id !== authUser.id) {
            return apiError("Forbidden.", "FORBIDDEN", 403);
          }
        } else {
          const anonReqBlocked = assertAnonymousRequestPilotScope(req);
          if (anonReqBlocked) return anonReqBlocked;
        }
      } else {
        const techIdParam =
          typeof body.technician_id === "string" && body.technician_id.trim()
            ? body.technician_id.trim()
            : consult.technician_id ?? null;
        if (authUser) {
          const { tech, errorResponse } = await resolveTechnicianForConsult(
            admin,
            authUser.id,
            techIdParam
          );
          if (errorResponse || !tech) {
            return errorResponse ?? apiError("Forbidden.", "FORBIDDEN", 403);
          }
          if (consult.technician_id && consult.technician_id !== tech.id) {
            return apiError(
              "Only the assigned consultant can reply in this session.",
              "FORBIDDEN",
              403
            );
          }
        } else {
          const anonReqBlocked = assertAnonymousRequestPilotScope(req);
          if (anonReqBlocked) return anonReqBlocked;
          if (techIdParam) {
            const anonTechBlocked = assertAnonymousPilotScope({
              technicianId: techIdParam,
            });
            if (anonTechBlocked) return anonTechBlocked;
          }
          if (
            techIdParam &&
            consult.technician_id &&
            consult.technician_id !== techIdParam
          ) {
            return apiError(
              "Only the assigned consultant can reply in this session.",
              "FORBIDDEN",
              403
            );
          }
        }
      }

      const nowIso = new Date().toISOString();
      const senderName =
        typeof body.sender_name === "string" && body.sender_name.trim()
          ? body.sender_name.trim().slice(0, 60)
          : senderRoleRaw === "technician"
            ? consult.technician_name || "Specialist"
            : "Homeowner";

      const newMessage: OnlineConsultMessage = {
        id: `msg-${randomUUID().slice(0, 8)}`,
        sender_role: senderRoleRaw,
        sender_name: senderName,
        content: sanitized.text,
        created_at: nowIso,
      };

      // 100% Human <-> Human: NEVER append any AI or fallback auto-reply
      const mergedTriage = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
        messages: [...consult.messages, newMessage],
        updated_at: nowIso,
      });

      const { error: updErr } = await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", req.id);

      if (updErr) {
        return apiError("Failed to send message.", "CONSULT_MESSAGE_FAILED", 500);
      }

      return apiOk(
        {
          request_id: req.id,
          message: newMessage,
          online_consult: extractOnlineConsult(mergedTriage),
        },
        201
      );
    }

    if (action === "complete_diy") {
      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      const requestId = body.request_id.trim();
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return apiError(
          "Please select a rating from 1 to 5 stars.",
          "INVALID_RATING",
          400
        );
      }
      const comment =
        typeof body.comment === "string" ? body.comment.trim().slice(0, 400) : "";

      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) {
        return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
      }
      const req = reqRow as ServiceRequest;
      if (authUser) {
        if (req.homeowner_id !== authUser.id) {
          return apiError("Forbidden.", "FORBIDDEN", 403);
        }
      } else {
        const anonBlocked = assertAnonymousRequestPilotScope(req);
        if (anonBlocked) return anonBlocked;
      }

      const consult = extractOnlineConsult(req.ai_triage_json);
      if (!consult) {
        return apiError("Consultation not found.", "CONSULT_NOT_FOUND", 404);
      }
      if (consult.status === "HAZARD_FLAGGED") {
        return apiError(
          "This consultation was flagged as a safety hazard. Please book an On-Site Verified Pro.",
          "CONSULT_HAZARD_LOCKED",
          409
        );
      }
      if (consult.payment_status !== "PAID" || consult.status !== "ACTIVE") {
        return apiError(
          "This consultation must be paid and active with a specialist before marking resolved.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const nowIso = new Date().toISOString();
      const solvedMsg: OnlineConsultMessage = {
        id: `sys-${randomUUID().slice(0, 8)}`,
        sender_role: "system",
        sender_name: "ToolMate",
        content: `Homeowner marked the issue resolved via DIY guidance (${rating}/5).`,
        created_at: nowIso,
      };

      const mergedTriage = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
        status: "COMPLETED_DIY",
        diy_rating: {
          rating,
          ...(comment ? { comment } : {}),
          submitted_at: nowIso,
        },
        messages: [...consult.messages, solvedMsg],
        updated_at: nowIso,
      });

      await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", req.id);

      return apiOk(
        {
          request_id: req.id,
          online_consult: extractOnlineConsult(mergedTriage),
        },
        200
      );
    }

    if (action === "escalate") {
      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      const requestId = body.request_id.trim();

      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) {
        return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
      }
      const req = reqRow as ServiceRequest;
      if (authUser) {
        if (req.homeowner_id !== authUser.id) {
          return apiError("Forbidden.", "FORBIDDEN", 403);
        }
      } else {
        const anonBlocked = assertAnonymousRequestPilotScope(req);
        if (anonBlocked) return anonBlocked;
      }

      const consult = extractOnlineConsult(req.ai_triage_json);
      if (!consult || consult.payment_status !== "PAID") {
        return apiError(
          "No paid online consultation found for this request.",
          "CONSULT_NOT_PAID",
          409
        );
      }

      const nowIso = new Date().toISOString();
      const nextStatus: OnlineConsultRecord["status"] =
        consult.status === "HAZARD_FLAGGED" ? "HAZARD_FLAGGED" : "ESCALATED";

      const hasEscalateNotice = consult.messages.some(
        (m) =>
          m.sender_role === "system" &&
          m.content.toLowerCase().includes("on-site verified pro")
      );
      const nextMessages = hasEscalateNotice
        ? consult.messages
        : [
            ...consult.messages,
            {
              id: `sys-${randomUUID().slice(0, 8)}`,
              sender_role: "system" as const,
              sender_name: "ToolMate",
              content:
                "Homeowner switched to On-Site Verified Pro. Rp 15,000 consult credit is ready for checkout.",
              created_at: nowIso,
            },
          ];

      const mergedTriage = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
        status: nextStatus,
        messages: nextMessages,
        updated_at: nowIso,
      });

      await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", req.id);

      const updatedConsult = extractOnlineConsult(mergedTriage);
      return apiOk(
        {
          request_id: req.id,
          online_consult: updatedConsult,
          credit_eligible: isConsultCreditEligible(mergedTriage),
          preferred_technician_id: updatedConsult?.technician_id ?? null,
        },
        200
      );
    }

    return apiError(
      "Invalid action. Expected init, confirm_demo_payment, accept, skip, message, complete_diy, or escalate.",
      "INVALID_ACTION",
      400
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process online consultation.";
    return apiError(message, "ONLINE_CONSULT_POST_FAILED", 500);
  }
}
