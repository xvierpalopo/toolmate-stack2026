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
  dbStatus?: BookingStatus | null
): StatusLabelMeta {
  switch (dbStatus) {
    case "WAITING_TECH":
      return {
        label: "Waiting for technician",
        shortLabel: "Pending",
        tone: "warning",
      };
    case "REBOOK_REQUIRED":
      return {
        label: "Choose a replacement pro",
        shortLabel: "Rebook needed",
        tone: "warning",
      };
    case "ACCEPTED":
      return {
        label: "Technician confirmed",
        shortLabel: "On the way",
        tone: "info",
      };
    case "QUOTE_SENT":
      return {
        label: "Itemized quote ready",
        shortLabel: "Review quote",
        tone: "info",
      };
    case "DECLINED_PENDING_REPORT":
      return {
        label: "Waiting for handover report",
        shortLabel: "Report pending",
        tone: "warning",
      };
    case "HANDOVER_REVIEW":
      return {
        label: "Handover report ready for review",
        shortLabel: "Review report",
        tone: "info",
      };
    case "HANDOVER_COMPLETED":
      return {
        label: "Handover report approved",
        shortLabel: "Report saved",
        tone: "success",
      };
    case "IN_PROGRESS":
      return {
        label: "Repair in progress",
        shortLabel: "In progress",
        tone: "info",
      };
    case "PENDING_CONFIRMATION":
      return {
        label: "Ready for your confirmation",
        shortLabel: "Confirm repair",
        tone: "warning",
      };
    case "COMPLETED":
      return {
        label: "Repair completed",
        shortLabel: "Completed",
        tone: "success",
      };
    case "DISPUTED":
      return {
        label: "Issue reported — funds paused",
        shortLabel: "Issue open",
        tone: "danger",
      };
    case "UNDER_CS_REVIEW":
      return {
        label: "Under support review",
        shortLabel: "Support review",
        tone: "warning",
      };
    case "REFUNDED":
      return {
        label: "Refunded to your account",
        shortLabel: "Refunded",
        tone: "neutral",
      };
    case "CANCELLED":
      return {
        label: "Booking cancelled",
        shortLabel: "Cancelled",
        tone: "neutral",
      };
    default:
      return {
        label: "No active booking",
        shortLabel: "Ready",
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
  ctx?: BookingRouteContext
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
      targetLabel: getBookingStatusMeta(dbStatus).label,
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
      targetLabel: getBookingStatusMeta(dbStatus).label,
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
        targetLabel: getBookingStatusMeta(dbStatus).label,
      };
    }
    if (allowed.includes(dbStatus)) {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getHomeownerBookingRoute(dbStatus, ctx);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus).label,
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
        targetLabel: getBookingStatusMeta(dbStatus).label,
      };
    }
    if (allowed.includes(dbStatus)) {
      return { mismatch: false, targetHref: pathname, targetLabel: "" };
    }
    const target = getHomeownerBookingRoute(dbStatus, ctx);
    return {
      mismatch: true,
      targetHref: target,
      targetLabel: getBookingStatusMeta(dbStatus).label,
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
      targetLabel: getBookingStatusMeta(dbStatus).label,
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
