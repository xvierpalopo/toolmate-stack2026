import {
  TRAVEL_BUFFER_MINUTES,
  apiError,
  apiOk,
  buildTomorrowWibSlotWindow,
  createSupabaseAdmin,
  isValidTradeCategory,
  parseJsonBody,
  parsePostgisPoint,
} from "@/lib/supabase";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  getAdminDemoStore,
  type AdminTechnicianItem,
} from "@/lib/adminDemoStore";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import {
  DEFAULT_PILOT_TECH_RADIUS_KM,
  normalizeServiceRadiusKm,
} from "@/lib/technicianLocation";
import {
  getTechnicianCertificationBadge,
  normalizeCertificationLabel,
  resolveTechnicianVerification,
} from "@/lib/technicianTrust";
import { resolveTechnicianExperienceYears } from "@/lib/technicianExperience";
import { isRealUploadedKtpUrl } from "@/lib/ktpSpecimen";
import {
  buildDemoRecommenderPhone,
  formatIndonesianPhone,
} from "@/lib/phoneFormat";
import type { TradeCategory, VerificationProfile } from "@/types/database";

type StatusFilter = "pending" | "verified" | "rejected" | "all";

interface AdminReviewerMeta {
  name: string;
  email: string;
}

interface DayWorkingHours {
  enabled: boolean;
  blocks: string[];
}

interface DefaultWorkingHours {
  mode: "weekdays_weekend";
  timezone: "Asia/Jakarta";
  days: {
    mon: DayWorkingHours;
    tue: DayWorkingHours;
    wed: DayWorkingHours;
    thu: DayWorkingHours;
    fri: DayWorkingHours;
    sat: DayWorkingHours;
    sun: DayWorkingHours;
  };
}

const AUTO_SEED_SLOT_PRESETS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [9, 11],
    [11, 13],
    [15, 17],
  ],
  [
    [9, 11],
    [13, 15],
  ],
  [
    [9, 11],
    [13, 15],
    [15, 17],
  ],
  [
    [11, 13],
    [15, 17],
  ],
];

function pickDeterministicPreset(techId: string): ReadonlyArray<readonly [number, number]> {
  let hash = 0;
  for (let i = 0; i < techId.length; i += 1) {
    hash = (hash * 31 + techId.charCodeAt(i)) >>> 0;
  }
  return AUTO_SEED_SLOT_PRESETS[hash % AUTO_SEED_SLOT_PRESETS.length];
}

function formatHourBlock(start: number, end: number): string {
  const pad = (h: number) => String(h).padStart(2, "0");
  return `${pad(start)}:00-${pad(end)}:00`;
}

function buildDefaultWorkingHours(
  preset: ReadonlyArray<readonly [number, number]>
): DefaultWorkingHours {
  const weekdayBlocks = preset.map(([s, e]) => formatHourBlock(s, e));
  const saturdayBlocks = weekdayBlocks.slice(0, 2);
  return {
    mode: "weekdays_weekend",
    timezone: "Asia/Jakarta",
    days: {
      mon: { enabled: true, blocks: weekdayBlocks },
      tue: { enabled: true, blocks: weekdayBlocks },
      wed: { enabled: true, blocks: weekdayBlocks },
      thu: { enabled: true, blocks: weekdayBlocks },
      fri: { enabled: true, blocks: weekdayBlocks },
      sat: { enabled: true, blocks: saturdayBlocks },
      sun: { enabled: false, blocks: [] },
    },
  };
}

interface ProfileMetaRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

async function loadAuthMetadataMap(
  admin: ReturnType<typeof createSupabaseAdmin>
): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>();
  try {
    const authAdmin = (
      admin.auth as unknown as {
        admin?: {
          listUsers?: (opts?: {
            page?: number;
            perPage?: number;
          }) => Promise<{
            data?: {
              users?: Array<{
                id: string;
                user_metadata?: Record<string, unknown>;
              }>;
            };
          }>;
        };
      }
    )?.admin;
    if (authAdmin?.listUsers) {
      const res = await authAdmin.listUsers({ page: 1, perPage: 200 });
      for (const u of res?.data?.users ?? []) {
        map.set(u.id, u.user_metadata ?? {});
      }
    }
  } catch {
    // Offline or mocked Supabase without auth.admin.listUsers
  }
  return map;
}

export async function GET(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  try {
    const url = new URL(request.url);
    const rawStatus = (url.searchParams.get("status") || "all").toLowerCase();
    const filter: StatusFilter =
      rawStatus === "pending" ||
      rawStatus === "verified" ||
      rawStatus === "rejected"
        ? rawStatus
        : "all";

    const admin = createSupabaseAdmin();
    const [{ data: techRows, error: techErr }, { data: profileRows }, authMetaMap] =
      await Promise.all([
        admin.from("technicians").select("*"),
        admin.from("profiles").select("id, full_name, email, phone"),
        loadAuthMetadataMap(admin),
      ]);

    if (techErr) {
      return apiError(
        "Failed to load technicians for admin queue.",
        "ADMIN_TECHS_QUERY_FAILED",
        500
      );
    }

    const profileMap = new Map<string, ProfileMetaRow>();
    for (const p of (profileRows ?? []) as ProfileMetaRow[]) {
      profileMap.set(String(p.id), p);
    }

    const items: AdminTechnicianItem[] = (
      (techRows ?? []) as Array<Record<string, unknown>>
    ).map((row) => {
      const id = String(row.id);
      const userId = String(row.user_id);
      const profile = profileMap.get(userId);
      const meta = authMetaMap.get(userId) ?? {};
      const rawVp = (row.verification_profile ?? null) as
        | (Partial<VerificationProfile> & {
            service_radius_km?: number;
            avatar_url?: string;
            verification_status?: string;
            rejection_reason?: string | null;
            revoked_reason?: string | null;
            reviewed_by?: AdminReviewerMeta | null;
            reviewed_at?: string | null;
            private_base_address?: string;
            ktp_photo_url?: string;
            selfie_ktp_url?: string;
            domicile_doc_url?: string;
            skck_doc_url?: string;
            kk_doc_url?: string;
            work_tools_url?: string;
            portfolio_rating_url?: string;
            certification_photo_url?: string;
            open_to_partner_training?: boolean;
            payout_bank_name?: string;
            payout_account_number?: string;
            payout_account_holder?: string;
            bank_book_url?: string;
            experience_years?: string;
            certification?: string;
            recommender_name?: string;
            recommender_phone?: string;
          })
        | null;

      const trust = resolveTechnicianVerification(
        id,
        typeof row.verification_tier === "number" ? row.verification_tier : null,
        row.verification_profile,
        typeof row.area === "string" ? row.area : null,
        typeof row.jobs_count === "number" ? row.jobs_count : 0
      );

      const rawTrade =
        typeof row.trade_category === "string" ? row.trade_category : "";
      const tradeCategory: TradeCategory = isValidTradeCategory(rawTrade)
        ? rawTrade
        : "ac";

      const isVerified = Boolean(row.is_verified);
      const metaStatus =
        typeof rawVp?.verification_status === "string"
          ? rawVp.verification_status
          : typeof meta.verification_status === "string"
            ? meta.verification_status
            : "";

      let verificationStatus: "PENDING_REVIEW" | "APPROVED" | "REJECTED";
      if (isVerified || metaStatus === "APPROVED" || metaStatus === "VERIFIED") {
        verificationStatus = "APPROVED";
      } else if (metaStatus === "REJECTED" || metaStatus === "REVOKED") {
        verificationStatus = "REJECTED";
      } else {
        verificationStatus = "PENDING_REVIEW";
      }

      const revokedReason =
        typeof rawVp?.revoked_reason === "string" && rawVp.revoked_reason.trim()
          ? rawVp.revoked_reason.trim()
          : null;

      const rejectionReason =
        (typeof rawVp?.rejection_reason === "string" &&
        rawVp.rejection_reason.trim()
          ? rawVp.rejection_reason.trim()
          : revokedReason) ||
        (typeof meta.rejection_reason === "string" &&
        meta.rejection_reason.trim()
          ? meta.rejection_reason.trim()
          : null);

      const coords = parsePostgisPoint(row.location);
      const rawCertLabel =
        (typeof meta.certification === "string" && meta.certification.trim()) ||
        (typeof rawVp?.certification === "string" &&
          rawVp.certification.trim()) ||
        getTechnicianCertificationBadge(trust.verification_profile) ||
        "None";
      const certLabel = normalizeCertificationLabel(rawCertLabel);

      const ktpUrl =
        (typeof meta.ktp_photo_url === "string" && meta.ktp_photo_url.trim()) ||
        (typeof rawVp?.ktp_photo_url === "string" &&
          rawVp.ktp_photo_url.trim()) ||
        null;

      const selfieKtpUrl =
        (typeof meta.selfie_ktp_url === "string" && meta.selfie_ktp_url.trim()) ||
        (typeof rawVp?.selfie_ktp_url === "string" &&
          rawVp.selfie_ktp_url.trim()) ||
        null;

      const domicileDocUrl =
        (typeof meta.domicile_doc_url === "string" &&
          meta.domicile_doc_url.trim()) ||
        (typeof rawVp?.domicile_doc_url === "string" &&
          rawVp.domicile_doc_url.trim()) ||
        null;

      const skckDocUrl =
        (typeof meta.skck_doc_url === "string" && meta.skck_doc_url.trim()) ||
        (typeof rawVp?.skck_doc_url === "string" && rawVp.skck_doc_url.trim()) ||
        null;

      const kkDocUrl =
        (typeof meta.kk_doc_url === "string" && meta.kk_doc_url.trim()) ||
        (typeof rawVp?.kk_doc_url === "string" && rawVp.kk_doc_url.trim()) ||
        null;

      const workToolsUrl =
        (typeof meta.work_tools_url === "string" && meta.work_tools_url.trim()) ||
        (typeof rawVp?.work_tools_url === "string" &&
          rawVp.work_tools_url.trim()) ||
        null;

      const portfolioRatingUrl =
        (typeof meta.portfolio_rating_url === "string" &&
          meta.portfolio_rating_url.trim()) ||
        (typeof rawVp?.portfolio_rating_url === "string" &&
          rawVp.portfolio_rating_url.trim()) ||
        null;

      const certificationPhotoUrl =
        (typeof meta.certification_photo_url === "string" &&
          meta.certification_photo_url.trim()) ||
        (typeof rawVp?.certification_photo_url === "string" &&
          rawVp.certification_photo_url.trim()) ||
        null;

      const bankBookUrl =
        (typeof meta.bank_book_url === "string" && meta.bank_book_url.trim()) ||
        (typeof rawVp?.bank_book_url === "string" &&
          rawVp.bank_book_url.trim()) ||
        null;

      const openToPartnerTraining =
        typeof meta.open_to_partner_training === "boolean"
          ? meta.open_to_partner_training
          : typeof rawVp?.open_to_partner_training === "boolean"
            ? rawVp.open_to_partner_training
            : false;

      const payoutBankName =
        (typeof meta.payout_bank_name === "string" &&
          meta.payout_bank_name.trim()) ||
        (typeof rawVp?.payout_bank_name === "string" &&
          rawVp.payout_bank_name.trim()) ||
        null;

      const payoutAccountNumber =
        (typeof meta.payout_account_number === "string" &&
          meta.payout_account_number.trim()) ||
        (typeof rawVp?.payout_account_number === "string" &&
          rawVp.payout_account_number.trim()) ||
        null;

      const payoutAccountHolder =
        (typeof meta.payout_account_holder === "string" &&
          meta.payout_account_holder.trim()) ||
        (typeof rawVp?.payout_account_holder === "string" &&
          rawVp.payout_account_holder.trim()) ||
        null;

      const isDemoSample =
        !isRealUploadedKtpUrl(ktpUrl) ||
        (profile?.email || "").toLowerCase().endsWith("@toolmate.demo");

      const privateAddress =
        (typeof meta.private_base_address === "string" &&
          meta.private_base_address.trim()) ||
        (typeof rawVp?.private_base_address === "string" &&
          rawVp.private_base_address.trim()) ||
        `Private domicile on file (${String(row.area || "Depok")})`;

      const recommenderName =
        (typeof meta.recommender_name === "string" &&
          meta.recommender_name.trim()) ||
        (typeof rawVp?.recommender_name === "string" &&
          rawVp.recommender_name.trim()) ||
        trust.verification_profile.tier2_competency.local_vouch_source ||
        "Community reference on file";

      const rawRecommenderPhone =
        (typeof meta.recommender_phone === "string" &&
          meta.recommender_phone.trim()) ||
        (typeof rawVp?.recommender_phone === "string" &&
          rawVp.recommender_phone.trim()) ||
        "";
      const recommenderPhone = rawRecommenderPhone
        ? formatIndonesianPhone(rawRecommenderPhone)
        : buildDemoRecommenderPhone(id);

      const rawPhone =
        profile?.phone ?? (typeof meta.phone === "string" ? meta.phone : null);
      const formattedPhone = rawPhone ? formatIndonesianPhone(rawPhone) : null;

      const rawExperience =
        (typeof meta.experience_years === "string" &&
          meta.experience_years.trim()) ||
        (typeof rawVp?.experience_years === "string" &&
          rawVp.experience_years.trim()) ||
        null;
      const experienceYears = resolveTechnicianExperienceYears(
        id,
        row.verification_profile,
        rawExperience,
        isDemoSample
      );

      return {
        id,
        user_id: userId,
        full_name: profile?.full_name || "Technician",
        email: profile?.email || "",
        phone: formattedPhone,
        avatar_url:
          resolveTechnicianAvatarUrl(
            id,
            (typeof rawVp?.avatar_url === "string" && rawVp.avatar_url) ||
              (typeof meta.avatar_url === "string" && meta.avatar_url) ||
              null
          ) ?? null,
        trade_category: tradeCategory,
        specialty: String(row.specialty || "Specialist"),
        experience_years: experienceYears,
        certification: certLabel,
        ktp_photo_url: ktpUrl,
        selfie_ktp_url: selfieKtpUrl,
        domicile_doc_url: domicileDocUrl,
        skck_doc_url: skckDocUrl,
        kk_doc_url: kkDocUrl,
        work_tools_url: workToolsUrl,
        portfolio_rating_url: portfolioRatingUrl,
        certification_photo_url: certificationPhotoUrl,
        open_to_partner_training: openToPartnerTraining,
        payout_bank_name: payoutBankName,
        payout_account_number: payoutAccountNumber,
        payout_account_holder: payoutAccountHolder,
        bank_book_url: bankBookUrl,
        private_base_address: privateAddress,
        area: String(row.area || "Depok"),
        coords,
        service_radius_km: normalizeServiceRadiusKm(
          rawVp?.service_radius_km ?? meta.service_radius_km,
          DEFAULT_PILOT_TECH_RADIUS_KM
        ),
        recommender_name: recommenderName,
        recommender_phone: recommenderPhone,
        is_verified: isVerified,
        verification_status: verificationStatus,
        rejection_reason: rejectionReason,
        rating: Number(row.rating ?? 5),
        jobs_count: Number(row.jobs_count ?? 0),
        is_demo_sample: isDemoSample,
        ...(revokedReason ? { revoked_reason: revokedReason } : {}),
        ...(rawVp?.reviewed_by ? { reviewed_by: rawVp.reviewed_by } : {}),
        ...(typeof rawVp?.reviewed_at === "string"
          ? { reviewed_at: rawVp.reviewed_at }
          : {}),
      };
    });

    // Always include demo applicant sample when no pending DB applicants exist (or sample already acted on)
    const demoStore = getAdminDemoStore();
    const hasRealPending = items.some(
      (t) => t.verification_status === "PENDING_REVIEW"
    );
    const allItems =
      !hasRealPending || demoStore.sampleApplicant.verification_status !== "PENDING_REVIEW"
        ? [demoStore.sampleApplicant, ...items]
        : items;

    const counts = {
      pending: allItems.filter((t) => t.verification_status === "PENDING_REVIEW")
        .length,
      verified: allItems.filter((t) => t.verification_status === "APPROVED")
        .length,
      rejected: allItems.filter((t) => t.verification_status === "REJECTED")
        .length,
      all: allItems.length,
    };

    const filtered = allItems.filter((t) => {
      if (filter === "pending") return t.verification_status === "PENDING_REVIEW";
      if (filter === "verified") return t.verification_status === "APPROVED";
      if (filter === "rejected") return t.verification_status === "REJECTED";
      return true;
    });

    return apiOk(
      {
        technicians: filtered,
        counts,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load technician queue.";
    return apiError(message, "ADMIN_TECHS_FAILED", 500);
  }
}

export async function PATCH(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const techId =
      typeof body.technician_id === "string" ? body.technician_id.trim() : "";
    const action = typeof body.action === "string" ? body.action.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!techId) {
      return apiError("technician_id is required.", "MISSING_TECHNICIAN_ID", 400);
    }
    if (action !== "approve" && action !== "reject" && action !== "revoke") {
      return apiError(
        "action must be 'approve', 'reject', or 'revoke'.",
        "INVALID_ACTION",
        400
      );
    }
    if (action === "reject" && reason.length < 5) {
      return apiError(
        "Provide a clear rejection reason (at least 5 characters).",
        "MISSING_REJECTION_REASON",
        400
      );
    }
    if (action === "revoke" && reason.length < 5) {
      return apiError(
        "Provide a clear revoke reason (at least 5 characters).",
        "MISSING_REVOKE_REASON",
        400
      );
    }

    const nowIso = new Date().toISOString();
    const reviewedBy: AdminReviewerMeta = {
      name: auth.session.name || "ToolMate Admin",
      email: auth.session.email,
    };

    // Handle demo applicant sample cleanly
    const demoStore = getAdminDemoStore();
    if (techId === demoStore.sampleApplicant.id) {
      const cleanReason =
        action === "reject" || action === "revoke" ? reason.slice(0, 300) : null;
      demoStore.sampleApplicant = {
        ...demoStore.sampleApplicant,
        is_verified: action === "approve",
        verification_status: action === "approve" ? "APPROVED" : "REJECTED",
        rejection_reason: cleanReason,
      };
      return apiOk(
        {
          technician: {
            ...demoStore.sampleApplicant,
            reviewed_by: reviewedBy,
            reviewed_at: nowIso,
            revoked_reason: action === "revoke" ? cleanReason : null,
          },
        },
        200
      );
    }

    const admin = createSupabaseAdmin();
    const { data: existingTech, error: findErr } = await admin
      .from("technicians")
      .select("*")
      .eq("id", techId)
      .maybeSingle();

    if (findErr) {
      return apiError("Failed to find technician.", "DB_QUERY_FAILED", 500);
    }
    if (!existingTech) {
      return apiError("Technician not found.", "TECHNICIAN_NOT_FOUND", 404);
    }

    const existingVp =
      existingTech.verification_profile &&
      typeof existingTech.verification_profile === "object" &&
      !Array.isArray(existingTech.verification_profile)
        ? (existingTech.verification_profile as Record<string, unknown>)
        : {};

    const nextStatus = action === "approve" ? "APPROVED" : "REJECTED";
    const cleanReason =
      action === "reject" || action === "revoke" ? reason.slice(0, 300) : null;
    const nextRejectionReason = cleanReason;
    const nextRevokedReason = action === "revoke" ? cleanReason : null;
    const preset = pickDeterministicPreset(techId);

    // Preserve all existing verification_profile JSONB fields non-destructively
    const nextVerificationProfile: Record<string, unknown> = {
      ...existingVp,
      verification_status: nextStatus,
      rejection_reason: nextRejectionReason,
      revoked_reason: nextRevokedReason,
      reviewed_by: reviewedBy,
      reviewed_at: nowIso,
      ...(action === "approve" && !existingVp.working_hours
        ? { working_hours: buildDefaultWorkingHours(preset) }
        : {}),
    };

    const { data: updatedRow, error: updateErr } = await admin
      .from("technicians")
      .update({
        is_verified: action === "approve",
        verification_profile: nextVerificationProfile,
      })
      .eq("id", techId)
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      return apiError(
        updateErr?.message || "Failed to update technician verification status.",
        "TECH_UPDATE_FAILED",
        500
      );
    }

    // Auto-seed 2-3 varied 2-hour WIB slots on approve ONLY when technician has 0 slots
    let autoSeededSlots = 0;
    if (action === "approve") {
      try {
        const { data: existingSlots } = await admin
          .from("availability_slots")
          .select("id")
          .eq("technician_id", techId);

        if (!existingSlots || existingSlots.length === 0) {
          const rowsToInsert = preset.map(([startHour, endHour]) => {
            const { slot_start, slot_end } = buildTomorrowWibSlotWindow(
              startHour,
              endHour
            );
            return {
              technician_id: techId,
              slot_start,
              slot_end,
              is_locked: false,
              travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
            };
          });
          const { error: seedErr } = await admin
            .from("availability_slots")
            .insert(rowsToInsert);
          if (!seedErr) {
            autoSeededSlots = rowsToInsert.length;
          }
        }
      } catch {
        // Non-fatal if slot seeding fails
      }
    }

    // Sync Supabase Auth user_metadata when available
    try {
      const userId = String(existingTech.user_id);
      const authAdmin = (
        admin.auth as unknown as {
          admin?: {
            getUserById?: (id: string) => Promise<{
              data?: { user?: { user_metadata?: Record<string, unknown> } };
            }>;
            updateUserById?: (
              id: string,
              attrs: { user_metadata: Record<string, unknown> }
            ) => Promise<unknown>;
          };
        }
      )?.admin;
      if (authAdmin?.updateUserById) {
        const userRes = authAdmin.getUserById
          ? await authAdmin.getUserById(userId).catch(() => null)
          : null;
        const prevMeta = userRes?.data?.user?.user_metadata ?? {};
        await authAdmin.updateUserById(userId, {
          user_metadata: {
            ...prevMeta,
            verification_status: nextStatus,
            rejection_reason: nextRejectionReason,
            revoked_reason: nextRevokedReason,
            reviewed_by: reviewedBy,
            reviewed_at: nowIso,
          },
        });
      }
    } catch {
      // Non-fatal in mock/demo environment
    }

    return apiOk(
      {
        technician: {
          id: String(updatedRow.id),
          user_id: String(updatedRow.user_id),
          is_verified: Boolean(updatedRow.is_verified),
          verification_status: nextStatus,
          rejection_reason: nextRejectionReason,
          revoked_reason: nextRevokedReason,
          reviewed_by: reviewedBy,
          reviewed_at: nowIso,
          auto_seeded_slots: autoSeededSlots,
          verification_profile: updatedRow.verification_profile,
        },
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to update technician status.";
    return apiError(message, "ADMIN_TECH_PATCH_FAILED", 500);
  }
}
