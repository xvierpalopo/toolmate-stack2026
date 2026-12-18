import type { BookingStatus, DisputeOrigin } from "@/types/database";

export const CHECKOUT_DRAFT_STORAGE_KEY = "toolmate_checkout_draft_v1";

/**
 * Returns true only when the JSONB object contains real diagnostic handover fields,
 * ignoring objects that only store `customer_review`.
 */
export function hasRealHandoverReport(report: unknown): boolean {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    return false;
  }
  const r = report as Record<string, unknown>;
  if (typeof r.fault_photo_url === "string" && r.fault_photo_url.trim().length > 0) {
    return true;
  }
  if (typeof r.photo_url === "string" && r.photo_url.trim().length > 0) {
    return true;
  }
  if (typeof r.root_cause === "string" && r.root_cause.trim().length > 0) {
    return true;
  }
  if (
    Array.isArray(r.checked_components) &&
    r.checked_components.some(
      (c) => typeof c === "string" && c.trim().length > 0
    )
  ) {
    return true;
  }
  if (typeof r.submitted_at === "string" && r.submitted_at.trim().length > 0) {
    return true;
  }
  return false;
}

export interface BookingRouteContext {
  disputeOrigin?: DisputeOrigin | null;
  issuePreviousStatus?:
    | "HANDOVER_REVIEW"
    | "PENDING_CONFIRMATION"
    | "QUOTE_SENT"
    | null;
  hasHandoverReport?: boolean;
}

export function resolveBookingDisputeOrigin(
  ctx?: BookingRouteContext
): DisputeOrigin | null {
  if (!ctx) return null;
  if (
    ctx.disputeOrigin === "quote" ||
    ctx.disputeOrigin === "handover" ||
    ctx.disputeOrigin === "completion"
  ) {
    return ctx.disputeOrigin;
  }
  if (ctx.issuePreviousStatus === "QUOTE_SENT") return "quote";
  if (ctx.issuePreviousStatus === "HANDOVER_REVIEW") return "handover";
  if (ctx.issuePreviousStatus === "PENDING_CONFIRMATION") return "completion";
  if (ctx.hasHandoverReport) return "handover";
  return null;
}

/**
 * Single source of truth for homeowner active-booking navigation.
 * Never returns a technician route.
 */
export function getHomeownerBookingRoute(
  dbStatus?: BookingStatus | null,
  ctx?: BookingRouteContext
): string {
  const origin = resolveBookingDisputeOrigin(ctx);
  switch (dbStatus) {
    case "WAITING_TECH":
    case "ACCEPTED":
      return "/bookings";
    case "REBOOK_REQUIRED":
      return "/bookings/fallback";
    case "QUOTE_SENT":
      return "/bookings/quote";
    case "DECLINED_PENDING_REPORT":
    case "HANDOVER_REVIEW":
    case "HANDOVER_COMPLETED":
      return "/bookings/handover";
    case "IN_PROGRESS":
    case "PENDING_CONFIRMATION":
    case "COMPLETED":
      return "/bookings/complete";
    case "DISPUTED":
    case "UNDER_CS_REVIEW":
      return origin === "quote" || origin === "handover"
        ? "/bookings/handover"
        : "/bookings/complete";
    case "REFUNDED":
      if (origin === "quote" || origin === "handover") {
        return "/bookings/handover";
      }
      if (origin === "completion") {
        return "/bookings/complete";
      }
      return "/bookings";
    case "CANCELLED":
    default:
      return "/bookings";
  }
}

/**
 * Single source of truth for technician active-job navigation.
 * Never returns a homeowner route.
 */
export function getTechBookingRoute(dbStatus?: BookingStatus | null): string {
  switch (dbStatus) {
    case "DECLINED_PENDING_REPORT":
      return "/tech/inspection-report";
    case "WAITING_TECH":
    case "REBOOK_REQUIRED":
    case "CANCELLED":
      return "/tech/jobs";
    case "ACCEPTED":
    case "QUOTE_SENT":
    case "IN_PROGRESS":
    case "HANDOVER_REVIEW":
    case "HANDOVER_COMPLETED":
    case "PENDING_CONFIRMATION":
    case "DISPUTED":
    case "UNDER_CS_REVIEW":
    case "REFUNDED":
    case "COMPLETED":
      return "/tech/active-job";
    default:
      return "/tech/jobs";
  }
}

export interface StatusLabelMeta {
  label: string;
  shortLabel: string;
  tone: "neutral" | "info" | "warning" | "success" | "danger";
}

/** Human-readable status labels with zero raw DB enum leaks. */
export function getBookingStatusMeta(
  dbStatus?: BookingStatus | null,
  locale: "en" | "id" = "en"
): StatusLabelMeta {
  const isId = locale === "id";
  switch (dbStatus) {
    case "WAITING_TECH":
      return {
        label: isId ? "Menunggu teknisi" : "Waiting for technician",
        shortLabel: isId ? "Menunggu" : "Pending",
        tone: "warning",
      };
    case "REBOOK_REQUIRED":
      return {
        label: isId ? "Pilih teknisi pengganti" : "Choose a replacement pro",
        shortLabel: isId ? "Perlu pindah" : "Rebook needed",
        tone: "warning",
      };
    case "ACCEPTED":
      return {
        label: isId ? "Teknisi dikonfirmasi" : "Technician confirmed",
        shortLabel: isId ? "Menuju lokasi" : "On the way",
        tone: "info",
      };
    case "QUOTE_SENT":
      return {
        label: isId ? "Penawaran rinci siap" : "Itemized quote ready",
        shortLabel: isId ? "Tinjau biaya" : "Review quote",
        tone: "info",
      };
    case "DECLINED_PENDING_REPORT":
      return {
        label: isId ? "Menunggu laporan diagnosa" : "Waiting for diagnostic report",
        shortLabel: isId ? "Menunggu laporan" : "Report pending",
        tone: "warning",
      };
    case "HANDOVER_REVIEW":
      return {
        label: isId ? "Laporan diagnosa siap ditinjau" : "Diagnostic report ready for review",
        shortLabel: isId ? "Tinjau laporan" : "Review report",
        tone: "info",
      };
    case "HANDOVER_COMPLETED":
      return {
        label: isId ? "Laporan diagnosa disetujui" : "Diagnostic report approved",
        shortLabel: isId ? "Laporan tersimpan" : "Report saved",
        tone: "success",
      };
    case "IN_PROGRESS":
      return {
        label: isId ? "Perbaikan sedang berlangsung" : "Repair in progress",
        shortLabel: isId ? "Berlangsung" : "In progress",
        tone: "info",
      };
    case "PENDING_CONFIRMATION":
      return {
        label: isId ? "Siap untuk konfirmasi Anda" : "Ready for your confirmation",
        shortLabel: isId ? "Konfirmasi selesai" : "Confirm repair",
        tone: "warning",
      };
    case "COMPLETED":
      return {
        label: isId ? "Perbaikan selesai" : "Repair completed",
        shortLabel: isId ? "Selesai" : "Completed",
        tone: "success",
      };
    case "DISPUTED":
      return {
        label: isId ? "Kendala dilaporkan — dana ditahan" : "Issue reported — funds paused",
        shortLabel: isId ? "Kendala aktif" : "Issue open",
        tone: "danger",
      };
    case "UNDER_CS_REVIEW":
      return {
        label: isId ? "Dalam peninjauan tim bantuan" : "Under support review",
        shortLabel: isId ? "Ditinjau" : "Support review",
        tone: "warning",
      };
    case "REFUNDED":
      return {
        label: isId ? "Dikembalikan ke metode bayar asal" : "Refunded to your account",
        shortLabel: isId ? "Dikembalikan" : "Refunded",
        tone: "neutral",
      };
    case "CANCELLED":
      return {
        label: isId ? "Pesanan dibatalkan" : "Booking cancelled",
        shortLabel: isId ? "Dibatalkan" : "Cancelled",
        tone: "neutral",
      };
    default:
      return {
        label: isId ? "Belum ada pesanan aktif" : "No active booking",
        shortLabel: isId ? "Siap" : "Ready",
        tone: "neutral",
      };
  }
}

/**
 * Checks whether a homeowner or technician detail route matches the live booking status.
 * Used by RouteStateGuard to prevent stale forms and 409 conflicts on back/direct URL.
 */
export function getRouteMismatchRedirect(
  pathname: string,
  dbStatus?: BookingStatus | null,
  ctx?: BookingRouteContext,
  locale: "en" | "id" = "en"
): { mismatch: boolean; targetHref: string; targetLabel: string } {
  if (!dbStatus) {
    return { mismatch: false, targetHref: pathname, targetLabel: "" };
  }

  if (pathname === "/bookings/fallback") {
    if (dbStatus === "REBOOK_REQUIRED") {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getHomeownerBookingRoute(dbStatus, ctx);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus, locale).label,
    };
  }

  if (pathname === "/bookings/quote") {
    if (dbStatus === "QUOTE_SENT") {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getHomeownerBookingRoute(dbStatus, ctx);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus, locale).label,
    };
  }

  if (pathname === "/bookings/handover") {
    const allowed: BookingStatus[] = [
      "DECLINED_PENDING_REPORT",
      "HANDOVER_REVIEW",
      "HANDOVER_COMPLETED",
      "DISPUTED",
      "UNDER_CS_REVIEW",
      "REFUNDED",
    ];
    const origin = resolveBookingDisputeOrigin(ctx);
    if (
      (dbStatus === "DISPUTED" ||
        dbStatus === "UNDER_CS_REVIEW" ||
        dbStatus === "REFUNDED") &&
      origin === "completion"
    ) {
      return {
        mismatch: true,
        targetHref: "/bookings/complete",
        targetLabel: getBookingStatusMeta(dbStatus, locale).label,
      };
    }
    if (allowed.includes(dbStatus)) {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getHomeownerBookingRoute(dbStatus, ctx);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus, locale).label,
    };
  }

  if (pathname === "/bookings/complete") {
    const allowed: BookingStatus[] = [
      "IN_PROGRESS",
      "PENDING_CONFIRMATION",
      "COMPLETED",
      "DISPUTED",
      "UNDER_CS_REVIEW",
      "REFUNDED",
    ];
    const origin = resolveBookingDisputeOrigin(ctx);
    if (
      (dbStatus === "DISPUTED" ||
        dbStatus === "UNDER_CS_REVIEW" ||
        dbStatus === "REFUNDED") &&
      (origin === "quote" || origin === "handover")
    ) {
      return {
        mismatch: true,
        targetHref: "/bookings/handover",
        targetLabel: getBookingStatusMeta(dbStatus, locale).label,
      };
    }
    if (allowed.includes(dbStatus)) {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getHomeownerBookingRoute(dbStatus, ctx);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus, locale).label,
    };
  }

  if (pathname === "/tech/inspection-report") {
    const allowed: BookingStatus[] = [
      "DECLINED_PENDING_REPORT",
      "HANDOVER_REVIEW",
      "HANDOVER_COMPLETED",
      "DISPUTED",
      "UNDER_CS_REVIEW",
      "REFUNDED",
    ];
    if (allowed.includes(dbStatus)) {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getTechBookingRoute(dbStatus);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus, locale).label,
    };
  }

  return { mismatch: false, targetHref: pathname, targetLabel: "" };
}

/**
 * Determines whether /technicians should open in privacy-safe Browse Mode
 * (no active scan/diagnosis yet, and not in rebook/carry-report/consult-credit flow).
 */
export function isTechniciansBrowseMode(params: {
  hasActiveScan: boolean;
  isRebookMode?: boolean;
  carryReportMode?: boolean;
  hasConsultCredit?: boolean;
}): boolean {
  if (params.isRebookMode || params.carryReportMode || params.hasConsultCredit) {
    return false;
  }
  return !params.hasActiveScan;
}
