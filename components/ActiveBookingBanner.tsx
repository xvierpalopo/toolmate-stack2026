"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Wrench } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  getHomeownerBookingRoute,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import type { BookingStatus } from "@/types/database";

const ACTIVE_BANNER_STATUSES: readonly BookingStatus[] = [
  "WAITING_TECH",
  "REBOOK_REQUIRED",
  "ACCEPTED",
  "QUOTE_SENT",
  "DECLINED_PENDING_REPORT",
  "HANDOVER_REVIEW",
  "IN_PROGRESS",
  "PENDING_CONFIRMATION",
  "DISPUTED",
  "UNDER_CS_REVIEW",
];

interface ActiveBookingBannerProps {
  suppress?: boolean;
  className?: string;
}

export function ActiveBookingBanner({
  suppress = false,
  className = "",
}: ActiveBookingBannerProps) {
  const { liveBooking } = useDemoApp();

  if (suppress || !liveBooking) return null;
  if (!ACTIVE_BANNER_STATUSES.includes(liveBooking.status)) return null;

  const hasHandoverReport = Boolean(
    liveBooking.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const href = getHomeownerBookingRoute(liveBooking.status, {
    disputeOrigin: liveBooking.issue_report?.dispute_origin ?? null,
    issuePreviousStatus: liveBooking.issue_report?.previous_status ?? null,
    hasHandoverReport,
  });

  return (
    <Link
      href={href}
      data-testid="active-booking-banner"
      className={`tm-tactile flex items-center justify-between gap-2.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-left transition-opacity hover:opacity-95 ${className}`}
    >
      <span className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-[var(--accent-primary)]">
        <Wrench size={14} strokeWidth={2} className="shrink-0" />
        <span className="truncate">You have an active repair · View Status</span>
      </span>
      <ChevronRight
        size={15}
        strokeWidth={2.2}
        className="shrink-0 text-[var(--accent-primary)]"
      />
    </Link>
  );
}
