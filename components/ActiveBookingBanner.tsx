"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, MessageSquare, Wrench } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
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
  const { tr } = useLanguage();
  const { liveBooking, selectedTechName, triageResult } = useDemoApp();
  const [chatOpen, setChatOpen] = useState(false);

  const unreadCount = useOrderChatUnreadCount(
    liveBooking?.id,
    "homeowner",
    liveBooking?.issue_report?.order_chat
  );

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
  const canChat = canOpenOrderChatForStatus(liveBooking.status);

  return (
    <>
      <div
        data-testid="active-booking-banner"
        className={`flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-2 text-left ${className}`}
      >
        <Link
          href={href}
          className="tm-tactile flex min-w-0 flex-1 items-center justify-between gap-2 py-0.5 transition-opacity hover:opacity-95"
        >
          <span className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-[var(--accent-primary)]">
            <Wrench size={14} strokeWidth={2} className="shrink-0" />
            <span className="truncate">{tr("Active repair · View Status", "Perbaikan aktif · Lihat Status")}</span>
          </span>
          {!canChat && (
            <ChevronRight
              size={15}
              strokeWidth={2.2}
              className="shrink-0 text-[var(--accent-primary)]"
            />
          )}
        </Link>
        {canChat && (
          <button
            type="button"
            data-testid="active-banner-chat-btn"
            onClick={() => setChatOpen(true)}
            className="tm-tactile inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 text-[11.5px] font-bold text-white"
          >
            <MessageSquare size={12} strokeWidth={2.1} />
            <span>Chat</span>
            {unreadCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9.5px] font-extrabold text-[var(--accent-primary)]">
                {unreadCount}
              </span>
            )}
          </button>
        )}
      </div>
      {canChat && (
        <ProChatSheet
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          mode="pre_arrival"
          bookingId={liveBooking.id}
          peerName={liveBooking.technician?.full_name || selectedTechName}
          bookingStatus={liveBooking.status}
          hasHazardFlag={Boolean(
            extractBookingHazardFlag(liveBooking.issue_report)?.flagged
          )}
          isHighRisk={Boolean(
            liveBooking.service_request?.ai_triage_json?.is_hazard ??
              triageResult.is_hazard ??
              triageResult.safety_alert
          )}
        />
      )}
    </>
  );
}
