import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockSupabase, type MockSupabaseStore } from "./mockSupabase";

let mockDb = createMockSupabase();

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    createSupabaseAdmin: () => mockDb.client,
  };
});

import {
  GET as getBookings,
  PATCH as patchBooking,
  POST as createBooking,
} from "@/app/api/bookings/route";
import { POST as postEscrow } from "@/app/api/escrow/route";
import { POST as postMidtransCharge } from "@/app/api/payments/midtrans/charge/route";
import { PATCH as patchSchedule } from "@/app/api/schedule/route";
import { POST as postMidtransWebhook } from "@/app/api/webhooks/midtrans/route";
import {
  DEFAULT_MASKED_AREA,
  maskBookingAddressForRole,
} from "@/lib/bookingPrivacy";
import { syncMidtransTransactionUpdate } from "@/lib/escrowSync";
import { verifyMidtransSignature } from "@/lib/midtrans";
import {
  OPTIMAL_HAZARD_THRESHOLD,
  evaluateDeterministicSafety,
  resolveFinalHazardDecision,
} from "@/lib/safetyRules";
import { resolveTechnicianVerification } from "@/lib/technicianTrust";

const IDS = {
  homeowner: "11111111-1111-4111-8111-111111111101",
  techAUser: "11111111-1111-4111-8111-111111111201",
  techA: "22222222-2222-4222-8222-222222222201",
  techB: "22222222-2222-4222-8222-222222222202",
  slot1: "33333333-3333-4333-8333-333333333301",
  slotAdjacent: "33333333-3333-4333-8333-333333333302",
  slotFar: "33333333-3333-4333-8333-333333333303",
  slotB: "33333333-3333-4333-8333-333333333304",
  request1: "44444444-4444-4444-8444-444444444401",
  booking1: "55555555-5555-4555-8555-555555555501",
  booking2: "55555555-5555-4555-8555-555555555502",
  escrowInsp: "66666666-6666-4666-8666-666666666601",
  escrowRepair: "66666666-6666-4666-8666-666666666602",
} as const;

const savedServerKey = process.env.MIDTRANS_SERVER_KEY;
const savedSigKey = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;

function jsonReq(url: string, method: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function seedDb(seed?: Partial<MockSupabaseStore>) {
  mockDb = createMockSupabase(seed);
  return mockDb;
}

function futureIso(minutes: number): string {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function signMidtrans(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string
): string {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest("hex");
}

beforeEach(() => {
  mockDb = createMockSupabase();
  delete process.env.MIDTRANS_SERVER_KEY;
  delete process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
});

afterEach(() => {
  if (savedServerKey === undefined) {
    delete process.env.MIDTRANS_SERVER_KEY;
  } else {
    process.env.MIDTRANS_SERVER_KEY = savedServerKey;
  }
  if (savedSigKey === undefined) {
    delete process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
  } else {
    process.env.MIDTRANS_SIGNATURE_SECRET_KEY = savedSigKey;
  }
});

describe("ToolMate Server Guardrails (G01-G14)", () => {
  it("G01: Idempotent Booking Creation returns existing booking without duplicating", async () => {
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      service_requests: [
        {
          id: IDS.request1,
          homeowner_id: IDS.homeowner,
          description: "AC tidak dingin",
          photo_url: null,
          ai_triage_json: null,
        },
      ],
    });

    const payload = {
      idempotency_key: "idem-g01-001",
      technician_id: IDS.techA,
      slot_id: IDS.slot1,
      request_id: IDS.request1,
      full_address: "Jl. Kukusan Teknik No. 12, Kukusan, Depok",
    };

    const firstRes = await createBooking(
      jsonReq("http://localhost/api/bookings", "POST", payload)
    );
    const firstJson = await firstRes.json();
    expect(firstRes.status).toBe(201);
    expect(firstJson.ok).toBe(true);
    expect(firstJson.data.status).toBe("WAITING_TECH");

    const secondRes = await createBooking(
      jsonReq("http://localhost/api/bookings", "POST", payload)
    );
    const secondJson = await secondRes.json();
    expect(secondRes.status).toBe(200);
    expect(secondJson.ok).toBe(true);
    expect(secondJson.data.idempotent).toBe(true);
    expect(secondJson.data.id).toBe(firstJson.data.id);
    expect(mockDb.store.bookings).toHaveLength(1);
  });

  it("G02: Active Slot Double-Booking Guard returns HTTP 409 on active slot or 23505 race", async () => {
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      service_requests: [
        { id: IDS.request1, homeowner_id: IDS.homeowner, description: "AC bocor" },
      ],
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "WAITING_TECH",
          idempotency_key: "idem-existing",
        },
      ],
    });

    const conflictRes = await createBooking(
      jsonReq("http://localhost/api/bookings", "POST", {
        idempotency_key: "idem-new-attempt",
        technician_id: IDS.techA,
        slot_id: IDS.slot1,
        request_id: IDS.request1,
      })
    );
    const conflictJson = await conflictRes.json();
    expect(conflictRes.status).toBe(409);
    expect(conflictJson.code).toBe("SLOT_ALREADY_BOOKED");

    // Simulate concurrent insert race hitting PG unique index idx_bookings_active_slot (23505)
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      service_requests: [
        { id: IDS.request1, homeowner_id: IDS.homeowner, description: "AC bocor" },
      ],
    });
    mockDb.setNextInsertError("bookings", {
      code: "23505",
      message: 'duplicate key value violates unique constraint "idx_bookings_active_slot"',
    });

    const raceRes = await createBooking(
      jsonReq("http://localhost/api/bookings", "POST", {
        idempotency_key: "idem-race-23505",
        technician_id: IDS.techA,
        slot_id: IDS.slot1,
        request_id: IDS.request1,
      })
    );
    const raceJson = await raceRes.json();
    expect(raceRes.status).toBe(409);
    expect(raceJson.code).toBe("SLOT_ALREADY_BOOKED");
  });

  it("G03: Active Slot Schedule Edit Lock rejects PATCH /api/schedule with HTTP 409", async () => {
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: true,
          travel_buffer_minutes: 30,
        },
        {
          id: IDS.slotFar,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T06:00:00.000Z",
          slot_end: "2026-12-10T08:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "ACCEPTED",
          idempotency_key: "idem-g03",
        },
      ],
    });

    const lockedRes = await patchSchedule(
      jsonReq("http://localhost/api/schedule", "PATCH", {
        slot_id: IDS.slot1,
        technician_id: IDS.techA,
        is_locked: false,
      })
    );
    const lockedJson = await lockedRes.json();
    expect(lockedRes.status).toBe(409);
    expect(lockedJson.code).toBe("SLOT_HAS_ACTIVE_BOOKING");
    expect(mockDb.store.availability_slots[0].is_locked).toBe(true);

    const freeRes = await patchSchedule(
      jsonReq("http://localhost/api/schedule", "PATCH", {
        slot_id: IDS.slotFar,
        technician_id: IDS.techA,
        is_locked: true,
      })
    );
    expect(freeRes.status).toBe(200);
    expect(mockDb.store.availability_slots[1].is_locked).toBe(true);
  });

  it("G04: 15-Min SLA Expiry & 1-Tap Backup Rebook preserves Rp 35,000 HELD_IN_ESCROW", async () => {
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: true,
          travel_buffer_minutes: 30,
        },
        {
          id: IDS.slotB,
          technician_id: IDS.techB,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "WAITING_TECH",
          idempotency_key: "idem-g04",
          expires_at: futureIso(-1),
        },
      ],
      escrow_transactions: [
        {
          id: IDS.escrowInsp,
          booking_id: IDS.booking1,
          stage: "INSPECTION_FEE",
          amount: 35000,
          status: "HELD_IN_ESCROW",
        },
      ],
    });

    const expireRes = await patchBooking(
      jsonReq("http://localhost/api/bookings", "PATCH", {
        booking_id: IDS.booking1,
        action: "expire",
      })
    );
    const expireJson = await expireRes.json();
    expect(expireRes.status).toBe(200);
    expect(expireJson.data.booking.status).toBe("REBOOK_REQUIRED");
    expect(expireJson.data.escrow_preserved).toBe(true);
    expect(mockDb.store.availability_slots[0].is_locked).toBe(false);
    expect(mockDb.store.escrow_transactions[0].status).toBe("HELD_IN_ESCROW");

    const rebookRes = await patchBooking(
      jsonReq("http://localhost/api/bookings", "PATCH", {
        booking_id: IDS.booking1,
        action: "rebook",
        new_technician_id: IDS.techB,
        new_slot_id: IDS.slotB,
      })
    );
    const rebookJson = await rebookRes.json();
    expect(rebookRes.status).toBe(200);
    expect(rebookJson.data.booking.status).toBe("WAITING_TECH");
    expect(rebookJson.data.booking.technician_id).toBe(IDS.techB);
    expect(rebookJson.data.booking.slot_id).toBe(IDS.slotB);
    expect(rebookJson.data.inspection_fee_carried_over).toBe(true);
    expect(mockDb.store.escrow_transactions).toHaveLength(1);
    expect(mockDb.store.escrow_transactions[0].amount).toBe(35000);
    expect(mockDb.store.escrow_transactions[0].status).toBe("HELD_IN_ESCROW");
  });

  it("G05: 30-Minute Travel Buffer on Accept locks adjacent slot and blocks conflicts", async () => {
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
        {
          id: IDS.slotAdjacent,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T04:15:00.000Z",
          slot_end: "2026-12-10T06:15:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
        {
          id: IDS.slotFar,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T05:00:00.000Z",
          slot_end: "2026-12-10T07:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "WAITING_TECH",
          idempotency_key: "idem-g05-1",
          expires_at: futureIso(15),
        },
        {
          id: IDS.booking2,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slotAdjacent,
          status: "WAITING_TECH",
          idempotency_key: "idem-g05-2",
          expires_at: futureIso(15),
        },
      ],
    });

    const acceptRes = await patchBooking(
      jsonReq("http://localhost/api/bookings", "PATCH", {
        booking_id: IDS.booking1,
        action: "accept",
      })
    );
    const acceptJson = await acceptRes.json();
    expect(acceptRes.status).toBe(200);
    expect(acceptJson.data.booking.status).toBe("ACCEPTED");
    expect(acceptJson.data.travel_buffer_minutes).toBe(30);
    expect(acceptJson.data.buffer_locked_slot_ids).toEqual([IDS.slotAdjacent]);
    expect(mockDb.store.availability_slots[0].is_locked).toBe(true);
    expect(mockDb.store.availability_slots[0].travel_buffer_minutes).toBe(30);
    expect(mockDb.store.availability_slots[1].is_locked).toBe(true);
    expect(mockDb.store.availability_slots[2].is_locked).toBe(false);

    const conflictAccept = await patchBooking(
      jsonReq("http://localhost/api/bookings", "PATCH", {
        booking_id: IDS.booking2,
        action: "accept",
      })
    );
    const conflictJson = await conflictAccept.json();
    expect(conflictAccept.status).toBe(409);
    expect(conflictJson.code).toBe("TRAVEL_BUFFER_CONFLICT");
  });

  it("G06: Server-Side Quote Recalculation & Invalid Item Guard (400)", async () => {
    seedDb({
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "ACCEPTED",
          idempotency_key: "idem-g06",
        },
        {
          id: IDS.booking2,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slotFar,
          status: "ACCEPTED",
          idempotency_key: "idem-g06-small",
        },
      ],
    });

    const emptyRes = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking1,
        action: "submit_quote",
        items: [],
      })
    );
    expect(emptyRes.status).toBe(400);

    const negativeRes = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking1,
        action: "submit_quote",
        items: [{ label: "Isi Freon", amount: -50000 }],
      })
    );
    expect(negativeRes.status).toBe(400);

    const validRes = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking1,
        action: "submit_quote",
        total_quote: 1,
        remaining_amount: 0,
        items: [
          { label: "Kapasitor Kompresor", amount: 120000, section: "parts" },
          { label: "Jasa Pemasangan", amount: 65000, section: "labor" },
        ],
      })
    );
    const validJson = await validRes.json();
    expect(validRes.status).toBe(200);
    expect(validJson.data.total_quote).toBe(185000);
    expect(validJson.data.remaining_amount).toBe(150000);
    expect(validJson.data.booking.status).toBe("QUOTE_SENT");

    const smallRes = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking2,
        action: "submit_quote",
        items: [{ label: "Seal Karet", amount: 20000 }],
      })
    );
    const smallJson = await smallRes.json();
    expect(smallRes.status).toBe(200);
    expect(smallJson.data.total_quote).toBe(20000);
    expect(smallJson.data.remaining_amount).toBe(0);
  });

  it("G07: Declined Quote Handover Report Gate rejects incomplete reports (400)", async () => {
    seedDb({
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "DECLINED_PENDING_REPORT",
          idempotency_key: "idem-g07",
        },
      ],
      escrow_transactions: [
        {
          id: IDS.escrowInsp,
          booking_id: IDS.booking1,
          stage: "INSPECTION_FEE",
          amount: 35000,
          status: "HELD_IN_ESCROW",
        },
      ],
    });

    const invalidPayloads = [
      {
        photo_url: "",
        root_cause: "Kapasitor kompresor lemah dan perlu diganti",
        recommended_parts: "Kapasitor 35uF",
      },
      {
        photo_url: "https://cdn.toolmate.id/damage.jpg",
        root_cause: "rusak",
        recommended_parts: "Kapasitor 35uF",
      },
      {
        photo_url: "https://cdn.toolmate.id/damage.jpg",
        root_cause: "Kapasitor kompresor lemah dan perlu diganti",
        recommended_parts: [],
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await postEscrow(
        jsonReq("http://localhost/api/escrow", "POST", {
          booking_id: IDS.booking1,
          action: "submit_handover_report",
          ...payload,
        })
      );
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.code).toBe("INCOMPLETE_HANDOVER_REPORT");
    }

    expect(mockDb.store.bookings[0].status).toBe("DECLINED_PENDING_REPORT");
    expect(mockDb.store.escrow_transactions[0].status).toBe("HELD_IN_ESCROW");
  });

  it("G08: Valid Handover Report unlocks Rp 35,000 inspection payout", async () => {
    seedDb({
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: true,
          travel_buffer_minutes: 30,
        },
      ],
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "DECLINED_PENDING_REPORT",
          idempotency_key: "idem-g08",
        },
      ],
      escrow_transactions: [
        {
          id: IDS.escrowInsp,
          booking_id: IDS.booking1,
          stage: "INSPECTION_FEE",
          amount: 35000,
          status: "HELD_IN_ESCROW",
          webhook_event_log: [],
        },
      ],
    });

    const res = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking1,
        action: "submit_handover_report",
        photo_url: "https://cdn.toolmate.id/diag-01.jpg",
        root_cause: "Kapasitor outdoor drop ke 12uF sehingga kompresor gagal start",
        recommended_parts: ["Kapasitor 35uF", "Skun Kabel Tahan Panas"],
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.booking.status).toBe("HANDOVER_COMPLETED");
    expect(json.data.transaction.status).toBe("PAID_OUT");
    expect(json.data.released_amount).toBe(35000);
    expect(json.data.transaction.diagnostic_handover_report.root_cause).toContain(
      "Kapasitor"
    );
    expect(mockDb.store.availability_slots[0].is_locked).toBe(false);
  });

  it("G09: 48-Hour Dispute Freeze & Post-Payout Block (409)", async () => {
    seedDb({
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "PENDING_CONFIRMATION",
          auto_release_at: futureIso(48 * 60),
          idempotency_key: "idem-g09-active",
        },
        {
          id: IDS.booking2,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slotFar,
          status: "COMPLETED",
          idempotency_key: "idem-g09-done",
        },
      ],
      escrow_transactions: [
        {
          id: IDS.escrowInsp,
          booking_id: IDS.booking1,
          stage: "INSPECTION_FEE",
          amount: 35000,
          status: "HELD_IN_ESCROW",
        },
        {
          id: IDS.escrowRepair,
          booking_id: IDS.booking1,
          stage: "REPAIR_BALANCE",
          amount: 150000,
          status: "HELD_IN_ESCROW",
        },
        {
          id: "66666666-6666-4666-8666-666666666603",
          booking_id: IDS.booking2,
          stage: "REPAIR_BALANCE",
          amount: 150000,
          status: "PAID_OUT",
        },
      ],
    });

    const freezeRes = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking1,
        action: "report_issue",
        reason: "Unit AC masih menetes air setelah 2 jam dinyalakan",
      })
    );
    const freezeJson = await freezeRes.json();
    expect(freezeRes.status).toBe(200);
    expect(freezeJson.data.booking.status).toBe("DISPUTED");
    expect(freezeJson.data.frozen_transactions).toHaveLength(2);
    expect(
      freezeJson.data.frozen_transactions.every(
        (tx: { status: string }) => tx.status === "DISPUTED"
      )
    ).toBe(true);

    const blockedRes = await postEscrow(
      jsonReq("http://localhost/api/escrow", "POST", {
        booking_id: IDS.booking2,
        action: "report_issue",
        reason: "Komplain setelah dana cair",
      })
    );
    const blockedJson = await blockedRes.json();
    expect(blockedRes.status).toBe(409);
    expect(blockedJson.code).toBe("ALREADY_SETTLED");
  });

  it("G10: Midtrans Webhook Signature Guard (403) & Idempotent Settlement", async () => {
    const serverKey = "SB-Mid-server-test-guardrail-key";
    process.env.MIDTRANS_SERVER_KEY = serverKey;

    const orderId = "TM-REPR-55555555-1700000000000";
    seedDb({
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "QUOTE_SENT",
          total_quote: 185000,
          remaining_amount: 150000,
          idempotency_key: "idem-g10",
        },
      ],
      escrow_transactions: [
        {
          id: IDS.escrowRepair,
          booking_id: IDS.booking1,
          stage: "REPAIR_BALANCE",
          amount: 150000,
          status: "PENDING",
          gateway_order_id: orderId,
          webhook_event_log: [],
        },
      ],
    });

    const forgedRes = await postMidtransWebhook(
      jsonReq("http://localhost/api/webhooks/midtrans", "POST", {
        order_id: orderId,
        status_code: "200",
        gross_amount: "150000.00",
        signature_key: "0".repeat(128),
        transaction_status: "settlement",
      })
    );
    const forgedJson = await forgedRes.json();
    expect(forgedRes.status).toBe(403);
    expect(forgedJson.code).toBe("INVALID_SIGNATURE");
    expect(mockDb.store.escrow_transactions[0].status).toBe("PENDING");

    const validSig = signMidtrans(orderId, "200", "150000.00", serverKey);
    expect(
      verifyMidtransSignature({
        order_id: orderId,
        status_code: "200",
        gross_amount: "150000.00",
        signature_key: validSig,
      })
    ).toBe(true);

    const validPayload = {
      order_id: orderId,
      status_code: "200",
      gross_amount: "150000.00",
      signature_key: validSig,
      transaction_status: "settlement",
      transaction_id: "midtrans-tx-001",
    };

    const firstRes = await postMidtransWebhook(
      jsonReq("http://localhost/api/webhooks/midtrans", "POST", validPayload)
    );
    const firstJson = await firstRes.json();
    expect(firstRes.status).toBe(200);
    expect(firstJson.data.settled).toBe(true);
    expect(firstJson.data.escrow.status).toBe("HELD_IN_ESCROW");
    expect(firstJson.data.booking.status).toBe("IN_PROGRESS");
    expect(firstJson.data.escrow.webhook_event_log).toHaveLength(1);

    // Replay same settlement webhook -> idempotent
    const replayRes = await postMidtransWebhook(
      jsonReq("http://localhost/api/webhooks/midtrans", "POST", validPayload)
    );
    const replayJson = await replayRes.json();
    expect(replayRes.status).toBe(200);
    expect(replayJson.data.escrow.status).toBe("HELD_IN_ESCROW");
    expect(replayJson.data.booking.status).toBe("IN_PROGRESS");
    expect(replayJson.data.escrow.webhook_event_log).toHaveLength(2);

    // Terminal PAID_OUT status must never be downgraded by late webhook
    mockDb.store.escrow_transactions[0].status = "PAID_OUT";
    const terminalSync = await syncMidtransTransactionUpdate(mockDb.client, {
      orderId,
      transactionStatus: "settlement",
      source: "midtrans_webhook",
    });
    expect(terminalSync.escrow?.status).toBe("PAID_OUT");
  });

  it("G11: Authoritative Payment Amount Enforcement ignores client amount tampering", async () => {
    seedDb({
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "WAITING_TECH",
          idempotency_key: "idem-g11-insp",
        },
        {
          id: IDS.booking2,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slotFar,
          status: "QUOTE_SENT",
          total_quote: 250000,
          remaining_amount: 215000,
          idempotency_key: "idem-g11-repr",
        },
      ],
    });

    const inspRes = await postMidtransCharge(
      jsonReq("http://localhost/api/payments/midtrans/charge", "POST", {
        bookingId: IDS.booking1,
        stage: "INSPECTION_FEE",
        method: "QRIS",
        amount: 1000,
        gross_amount: 1,
      })
    );
    const inspJson = await inspRes.json();
    expect(inspRes.status).toBe(200);
    expect(inspJson.mode).toBe("local_fallback");
    expect(inspJson.payment.amount).toBe(35000);

    const reprRes = await postMidtransCharge(
      jsonReq("http://localhost/api/payments/midtrans/charge", "POST", {
        bookingId: IDS.booking2,
        stage: "REPAIR_BALANCE",
        method: "VA",
        bank: "BCA",
        amount: 5000,
      })
    );
    const reprJson = await reprRes.json();
    expect(reprRes.status).toBe(200);
    expect(reprJson.payment.amount).toBe(215000);

    const persistedInsp = mockDb.store.escrow_transactions.find(
      (tx) => tx.booking_id === IDS.booking1
    );
    const persistedRepr = mockDb.store.escrow_transactions.find(
      (tx) => tx.booking_id === IDS.booking2
    );
    expect(persistedInsp?.amount).toBe(35000);
    expect(persistedRepr?.amount).toBe(215000);
  });

  it("G12: Deterministic Safety Override forces is_hazard=true even when Gemini score is 0", () => {
    const chipRule = evaluateDeterministicSafety(
      ["water_near_electrical"],
      "AC menetes pelan"
    );
    const chipDecision = resolveFinalHazardDecision(0, null, chipRule);
    expect(chipDecision.is_hazard).toBe(true);
    expect(chipDecision.decision_source).toBe("deterministic_rule_override");
    expect(chipDecision.safety_alert).toBeTruthy();
    expect(chipDecision.matched_safety_rules).toContain(
      "chip:water_near_electrical"
    );

    const gasRule = evaluateDeterministicSafety([], "Ada bau gas di dapur");
    const gasDecision = resolveFinalHazardDecision(0, null, gasRule);
    expect(gasDecision.is_hazard).toBe(true);
    expect(gasDecision.decision_source).toBe("deterministic_rule_override");
    expect(gasDecision.safety_alert?.toLowerCase()).toContain("gas");

    const benignRule = evaluateDeterministicSafety(
      [],
      "Pipa rapi tapi air menetes pelan di bawah wastafel"
    );
    expect(benignRule.triggered).toBe(false);
  });

  it("G13: Cost-Sensitive Threshold Calibration (tau*) applies OPTIMAL_HAZARD_THRESHOLD", () => {
    expect(OPTIMAL_HAZARD_THRESHOLD).toBe(35);
    const cleanRule = evaluateDeterministicSafety([], "AC kurang dingin");
    expect(cleanRule.triggered).toBe(false);

    const below = resolveFinalHazardDecision(
      OPTIMAL_HAZARD_THRESHOLD - 1,
      null,
      cleanRule
    );
    expect(below.is_hazard).toBe(false);
    expect(below.decision_source).toBe("ai_threshold");
    expect(below.safety_alert).toBeNull();

    const atThreshold = resolveFinalHazardDecision(
      OPTIMAL_HAZARD_THRESHOLD,
      null,
      cleanRule
    );
    expect(atThreshold.is_hazard).toBe(true);
    expect(atThreshold.decision_source).toBe("ai_threshold");
    expect(atThreshold.threshold_used).toBe(OPTIMAL_HAZARD_THRESHOLD);
    expect(atThreshold.safety_alert).toBeTruthy();
  });

  it("G14: UU PDP Server-Side Address Masking hides full_address until ACCEPTED", async () => {
    const fullAddress = "Jl. Kukusan Teknik No. 12, Kukusan, Depok";

    for (const status of ["WAITING_TECH", "REBOOK_REQUIRED", "CANCELLED"]) {
      const masked = maskBookingAddressForRole(
        { status, masked_area: DEFAULT_MASKED_AREA, full_address: fullAddress },
        "technician"
      );
      expect(masked.full_address).toBeNull();
      expect(masked.address_masked).toBe(true);
      expect(masked.masked_area).toBe(DEFAULT_MASKED_AREA);
    }

    const acceptedForTech = maskBookingAddressForRole(
      {
        status: "ACCEPTED",
        masked_area: DEFAULT_MASKED_AREA,
        full_address: fullAddress,
      },
      "technician"
    );
    expect(acceptedForTech.full_address).toBe(fullAddress);
    expect(acceptedForTech.address_masked).toBe(false);

    const waitingForHomeowner = maskBookingAddressForRole(
      {
        status: "WAITING_TECH",
        masked_area: DEFAULT_MASKED_AREA,
        full_address: fullAddress,
      },
      "homeowner"
    );
    expect(waitingForHomeowner.full_address).toBe(fullAddress);
    expect(waitingForHomeowner.address_masked).toBe(false);

    // End-to-end check on GET /api/bookings + 3-tier trust metadata
    const trust = resolveTechnicianVerification(IDS.techA);
    expect(trust.verification_tier).toBe(3);

    seedDb({
      profiles: [
        {
          id: IDS.techAUser,
          full_name: "Pak Budi",
          email: "budi@toolmate.id",
          phone: "08123456789",
        },
      ],
      technicians: [
        {
          id: IDS.techA,
          user_id: IDS.techAUser,
          trade_category: "ac",
          is_verified: true,
          rating: 4.9,
          base_inspection_fee: 35000,
          area: "Margonda, Depok",
        },
      ],
      service_requests: [
        { id: IDS.request1, homeowner_id: IDS.homeowner, description: "AC bocor" },
      ],
      availability_slots: [
        {
          id: IDS.slot1,
          technician_id: IDS.techA,
          slot_start: "2026-12-10T02:00:00.000Z",
          slot_end: "2026-12-10T04:00:00.000Z",
          is_locked: false,
          travel_buffer_minutes: 30,
        },
      ],
      bookings: [
        {
          id: IDS.booking1,
          request_id: IDS.request1,
          technician_id: IDS.techA,
          slot_id: IDS.slot1,
          status: "WAITING_TECH",
          masked_area: "Kukusan, Depok",
          full_address: fullAddress,
          idempotency_key: "idem-g14",
          created_at: "2026-12-09T01:00:00.000Z",
        },
      ],
    });

    const techRes = await getBookings(
      new Request(
        `http://localhost/api/bookings?role=technician&userId=${IDS.techAUser}`
      )
    );
    const techJson = await techRes.json();
    expect(techRes.status).toBe(200);
    expect(techJson.data[0].full_address).toBeNull();
    expect(techJson.data[0].address_masked).toBe(true);
    expect(techJson.data[0].technician.verification_tier).toBe(3);

    const ownerRes = await getBookings(
      new Request(
        `http://localhost/api/bookings?role=homeowner&userId=${IDS.homeowner}`
      )
    );
    const ownerJson = await ownerRes.json();
    expect(ownerRes.status).toBe(200);
    expect(ownerJson.data[0].full_address).toBe(fullAddress);
    expect(ownerJson.data[0].address_masked).toBe(false);
  });
});
