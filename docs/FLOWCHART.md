# ToolMate Official Flowchart & Navigation Matrix (Batch 10B Final Pre-Freeze)

This document is the locked reference for ToolMate's booking state machine, 2-stage payment protection, Anti-Asal Handover Review, Dispute Resolution, Pre-Arrival Safety Chat, Safety-Gated Online Pro Consult, and BottomNav routing across Homeowner and Technician views.

---

## 1. End-to-End State Machine (Phases A–D)

```mermaid
flowchart TD
    %% Phase A: Entry & AI Triage
    Entry["/ (Login) | /login -> / | /signup | /demo"] --> Home["/home (Homeowner)"]
    Entry --> TechJobs["/tech/jobs (Technician)"]
    Home --> Scan["/scan (Photo + STT + Category Guard)"]
    Scan -->|"POST /api/triage"| Diag["/diagnosis (Safety Score + Rule Override)"]
    Diag -->|"On-Site (Rp 35k)"| Techs["/technicians (Depok Map + 3-Tier Trust + 2h Slot)"]
    Diag -->|"Low Risk Only: Online Pro Consult (Rp 15k)"| Consult["ProChatSheet (online_consult · Senior Pro)"]
    Consult -->|"Problem Solved (DIY)"| DIYDone["DIY Complete + 1–5 Star Rating"]
    Consult -->|"Still Need Tech (-Rp 15k Credit)"| Techs
    Techs --> Checkout["/checkout (Stage 1: Rp 35,000 or Rp 20,000 w/ Consult Credit)"]

    %% Phase B: Stage 1 Booking, SLA & Fallback
    Checkout -->|"POST /api/bookings + Midtrans / pay_inspection"| WT["WAITING_TECH (15m SLA, Address Masked)"]
    WT -->|"PATCH /api/bookings decline OR expire"| RR["REBOOK_REQUIRED (/bookings/fallback)"]
    RR -->|"PATCH /api/bookings rebook (Rp 0 extra)"| WT
    RR -->|"POST /api/escrow cancel_refund"| REF["REFUNDED (Rp 35k Refunded, Slot Unlocked)"]
    WT -->|"PATCH /api/bookings accept (30m buffer)"| ACC["ACCEPTED (Address Unlocked + Pre-Arrival Safety Chat)"]

    %% Phase C: Inspection, Quote & Anti-Asal Handover Review
    ACC -->|"POST /api/escrow submit_quote"| QS["QUOTE_SENT (/bookings/quote)"]
    QS -->|"POST /api/escrow decline_quote"| DPR["DECLINED_PENDING_REPORT (/tech/inspection-report)"]
    DPR -->|"POST /api/escrow submit_handover_report (Rp 35k stays HELD)"| HR["HANDOVER_REVIEW (/bookings/handover)"]
    HR -->|"POST /api/escrow confirm_handover (Homeowner Swipe)"| HC["HANDOVER_COMPLETED (Rp 35k PAID_OUT, Slot Unlocked)"]
    HC -->|"Carry-Forward Report (/technicians?carryReport=1)"| Techs
    HR -->|"POST /api/escrow report_issue"| DISP["DISPUTED (Escrow Frozen)"]

    %% Phase D: Repair Execution, Completion & Dispute Resolution
    QS -->|"Stage 2 Midtrans / approve_quote"| IP["IN_PROGRESS (/tech/active-job)"]
    IP -->|"PATCH /api/bookings mark_complete"| PC["PENDING_CONFIRMATION (48h Auto-Release)"]
    PC -->|"POST /api/escrow confirm_complete (Homeowner Swipe)"| COMP["COMPLETED (Full Escrow PAID_OUT, Slot Unlocked)"]
    PC -->|"POST /api/escrow report_issue"| DISP

    DISP -->|"POST /api/escrow withdraw_dispute (Homeowner)"| HR
    DISP -->|"POST /api/escrow withdraw_dispute (Homeowner)"| PC
    DISP -->|"POST /api/escrow accept_refund (Technician)"| REF
    DISP -->|"POST /api/escrow escalate_cs (Technician)"| CS["UNDER_CS_REVIEW (Support Mediation, Funds Frozen)"]

    COMP -->|"POST /api/escrow submit_review"| REV["Verified Review Logged"]
```

---

## 2. State Transition Table

| From State | Endpoint & Action | Actor | To State | Escrow & Slot Effect | UI Entrypoint |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `(none)` | `POST /api/bookings` + Midtrans / `POST /api/escrow` (`pay_inspection`) | Homeowner | `WAITING_TECH` | `INSPECTION_FEE` -> `HELD_IN_ESCROW` (Rp 35,000); slot active | `/checkout` |
| `WAITING_TECH` | `PATCH /api/bookings` (`accept`) | Technician | `ACCEPTED` | Slot locked + 30m travel buffer; full address unlocked | `/tech/jobs`, `/tech/active-job` |
| `WAITING_TECH` | `PATCH /api/bookings` (`decline` / `expire`) | Tech / System | `REBOOK_REQUIRED` | Rp 35,000 stays `HELD_IN_ESCROW`; slot unlocked | `/tech/jobs`, 15m SLA expiry |
| `REBOOK_REQUIRED` | `PATCH /api/bookings` (`rebook`) | Homeowner | `WAITING_TECH` | Rp 35,000 carried over (Rp 0 extra); new +15m SLA | `/bookings/fallback`, `/technicians?rebook=1` |
| `REBOOK_REQUIRED` | `POST /api/escrow` (`cancel_refund`) | Homeowner | `REFUNDED` | `INSPECTION_FEE` -> `REFUNDED`; slot unlocked | `/bookings/fallback` (`Cancel & Instant Full Refund`) |
| `ACCEPTED` | `POST /api/escrow` (`submit_quote`) | Technician | `QUOTE_SENT` | Server recalculates `total_quote` and `remaining_amount` | `/tech/active-job` (Quote Builder locked to `ACCEPTED`) |
| `QUOTE_SENT` | Stage 2 Midtrans / `POST /api/escrow` (`approve_quote`) | Homeowner | `IN_PROGRESS` | `REPAIR_BALANCE` -> `HELD_IN_ESCROW` | `/bookings/quote` |
| `QUOTE_SENT` | `POST /api/escrow` (`decline_quote`) | Homeowner | `DECLINED_PENDING_REPORT` | `INSPECTION_FEE` stays `HELD_IN_ESCROW` | `/bookings/quote` (`Decline Quote`) |
| `DECLINED_PENDING_REPORT` | `POST /api/escrow` (`submit_handover_report`) | Technician | `HANDOVER_REVIEW` | Structured report saved; `INSPECTION_FEE` stays `HELD_IN_ESCROW` | `/tech/inspection-report` (`Submit Report for Homeowner Review`) |
| `HANDOVER_REVIEW` | `POST /api/escrow` (`confirm_handover`) | Homeowner | `HANDOVER_COMPLETED` | `INSPECTION_FEE` -> `PAID_OUT` (Rp 35,000); slot unlocked | `/bookings/handover` (`Swipe to Release Rp 35,000`) |
| `HANDOVER_REVIEW` | `POST /api/escrow` (`report_issue`) | Homeowner | `DISPUTED` | `INSPECTION_FEE` -> `DISPUTED` (frozen); stores `previous_status: HANDOVER_REVIEW` | `/bookings/handover` (`Report an Issue`) |
| `IN_PROGRESS` | `PATCH /api/bookings` (`mark_complete`) | Technician | `PENDING_CONFIRMATION` | Sets `auto_release_at` (+48h) and `completion_photo_url` | `/tech/active-job` (`Mark Repair Complete`) |
| `PENDING_CONFIRMATION` | `POST /api/escrow` (`confirm_complete`) | Homeowner | `COMPLETED` | All `HELD_IN_ESCROW` txs -> `PAID_OUT`; slot unlocked | `/bookings/complete` (`Swipe to Release Payment`) |
| `PENDING_CONFIRMATION` | `POST /api/escrow` (`report_issue`) | Homeowner | `DISPUTED` | All `HELD_IN_ESCROW` txs -> `DISPUTED` (frozen); stores `previous_status: PENDING_CONFIRMATION` | `/bookings/complete` (`Report an Issue`) |
| `DISPUTED` | `POST /api/escrow` (`withdraw_dispute`) | Homeowner | `HANDOVER_REVIEW` or `PENDING_CONFIRMATION` | Restores `DISPUTED` txs -> `HELD_IN_ESCROW` and previous booking state | `/bookings/handover`, `/bookings/complete` (`Withdraw Issue Report`) |
| `DISPUTED` | `POST /api/escrow` (`accept_refund`) | Technician | `REFUNDED` | Disputed/held txs -> `REFUNDED`; slot unlocked | `/tech/jobs`, `/tech/active-job`, `/tech/inspection-report` |
| `DISPUTED` | `POST /api/escrow` (`escalate_cs`) | Technician | `UNDER_CS_REVIEW` | Escrow stays `DISPUTED` (frozen); audit event logged | `/tech/jobs`, `/tech/active-job`, `/tech/inspection-report` |
| `IN_PROGRESS` / `PENDING_CONFIRMATION` / `COMPLETED` | `POST /api/escrow` (`submit_review`) | Homeowner | *(unchanged)* | Requires Stage 2 paid (`409 REPAIR_BALANCE_UNPAID` otherwise) | `/bookings/complete` (`Submit Review`) |

---

## 3. BottomNav & Active Order Routing Matrix (`lib/bookingRoutes.ts`)

### Homeowner Navigation (Zero Cross-Role Leaks)

| Live `dbStatus` | Home Tab | Techs Tab | Scan Tab | Bookings Tab & `/home` Active Card | Profile Tab | Stale URL Guard (`RouteStateGuard`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `(idle)` / `CANCELLED` | `/home` | `/technicians` | `/scan` | `/bookings` (`/scan` on `/home` card) | `/profile` | — |
| `WAITING_TECH` | `/home` | `/technicians` | `/scan` | `/bookings` | `/profile` | Redirects `/bookings/quote`, `/handover`, `/complete`, `/fallback` -> `/bookings` |
| `REBOOK_REQUIRED` | `/home` | `/technicians` | `/scan` | `/bookings/fallback` | `/profile` | Redirects `/bookings/quote`, `/handover`, `/complete` -> `/bookings/fallback` |
| `ACCEPTED` | `/home` | `/technicians` | `/scan` | `/bookings` | `/profile` | Redirects `/bookings/quote`, `/handover`, `/complete`, `/fallback` -> `/bookings` |
| `QUOTE_SENT` | `/home` | `/technicians` | `/scan` | `/bookings/quote` | `/profile` | Redirects `/bookings/handover`, `/complete`, `/fallback` -> `/bookings/quote` |
| `DECLINED_PENDING_REPORT` | `/home` | `/technicians` | `/scan` | `/bookings/handover` | `/profile` | Redirects `/bookings/quote`, `/complete`, `/fallback` -> `/bookings/handover` |
| `HANDOVER_REVIEW` | `/home` | `/technicians` | `/scan` | `/bookings/handover` | `/profile` | Redirects `/bookings/quote`, `/complete`, `/fallback` -> `/bookings/handover` |
| `HANDOVER_COMPLETED` | `/home` | `/technicians` | `/scan` | `/bookings/handover` | `/profile` | Redirects `/bookings/quote`, `/complete`, `/fallback` -> `/bookings/handover` |
| `IN_PROGRESS` | `/home` | `/technicians` | `/scan` | `/bookings/complete` | `/profile` | Redirects `/bookings/quote`, `/handover`, `/fallback` -> `/bookings/complete` |
| `PENDING_CONFIRMATION` | `/home` | `/technicians` | `/scan` | `/bookings/complete` | `/profile` | Redirects `/bookings/quote`, `/handover`, `/fallback` -> `/bookings/complete` |
| `DISPUTED` | `/home` | `/technicians` | `/scan` | `/bookings/handover` (from handover) or `/bookings/complete` (from repair) | `/profile` | Redirects `/bookings/quote`, `/fallback` -> dispute origin route |
| `UNDER_CS_REVIEW` | `/home` | `/technicians` | `/scan` | `/bookings/handover` or `/bookings/complete` | `/profile` | Redirects `/bookings/quote`, `/fallback` -> dispute origin route |
| `REFUNDED` | `/home` | `/technicians` | `/scan` | `/bookings/handover` (from handover) or `/bookings` | `/profile` | Redirects `/bookings/quote`, `/fallback`, `/complete` -> `/bookings` (or handover origin) |
| `COMPLETED` | `/home` | `/technicians` | `/scan` | `/bookings/complete` | `/profile` | Redirects `/bookings/quote`, `/handover`, `/fallback` -> `/bookings/complete` |

### Technician Navigation (4-Tab BottomNav, Zero Cross-Role Leaks)

| Live `dbStatus` | Jobs Tab | Active Job Tab | Schedule Tab | Profile Tab |
| :--- | :--- | :--- | :--- | :--- |
| `WAITING_TECH` / `REBOOK_REQUIRED` / `(idle)` | `/tech/jobs` | `/tech/active-job` (shows Accept/Queue status, Quote Builder hidden) | `/tech/schedule` | `/profile` |
| `ACCEPTED` | `/tech/jobs` | `/tech/active-job` (Quote Builder unlocked) | `/tech/schedule` | `/profile` |
| `QUOTE_SENT` | `/tech/jobs` | `/tech/active-job` (Quote sent summary, waiting approval) | `/tech/schedule` | `/profile` |
| `DECLINED_PENDING_REPORT` | `/tech/jobs` | `/tech/inspection-report` (Handover checklist & submit for review) | `/tech/schedule` | `/profile` |
| `HANDOVER_REVIEW` | `/tech/jobs` | `/tech/active-job` (Waiting for homeowner review) | `/tech/schedule` | `/profile` |
| `HANDOVER_COMPLETED` | `/tech/jobs` | `/tech/active-job` (Handover approved · Rp 35,000 released) | `/tech/schedule` | `/profile` |
| `IN_PROGRESS` | `/tech/jobs` | `/tech/active-job` (Upload Completion Proof & Mark Complete) | `/tech/schedule` | `/profile` |
| `PENDING_CONFIRMATION` | `/tech/jobs` | `/tech/active-job` (Proof uploaded · Waiting homeowner confirmation) | `/tech/schedule` | `/profile` |
| `DISPUTED` | `/tech/jobs` (Dispute alert + Accept Refund / Escalate CS) | `/tech/active-job` (Dispute alert + Accept Refund / Escalate CS) | `/tech/schedule` | `/profile` |
| `UNDER_CS_REVIEW` | `/tech/jobs` (Support mediation banner) | `/tech/active-job` (Support mediation banner) | `/tech/schedule` | `/profile` |
| `REFUNDED` | `/tech/jobs` | `/tech/active-job` (Order refunded · Slot unlocked) | `/tech/schedule` | `/profile` |
| `COMPLETED` | `/tech/jobs` | `/tech/active-job` (Completed · Payout released) | `/tech/schedule` | `/profile` |

---

## 4. Chaos Resilience Protections

1. **Single-Flight Mutation Lock:** Every booking and escrow mutation runs through `runSingleFlight` in `DemoAppProvider`, disabling concurrent triggers during in-flight requests.
2. **Self-Healing on 409 Conflict:** Out-of-state client requests receiving HTTP 409 trigger an automatic server refresh (`refreshBookings`) and show a non-blocking status toast (`"Booking status updated — syncing latest view"`).
3. **Route-State Guard:** Stale detail URLs reached via Browser Back or direct entry render `RouteStateGuard` (with auto-redirect on `/bookings/quote` and `REFUNDED` mismatches) instead of stale action forms.
4. **Clean Overlay Teardown:** Switching routes or roles automatically closes `HandyQuickChatSheet`, `ProChatSheet`, `TechGuidedTourModal`, `LocationPickerModal`, `DemoToolsDrawer`, and page-level modals.
5. **Terminal Escape Hatch & Active Repair Banner:** Terminal states (`COMPLETED`, `REFUNDED`, `UNDER_CS_REVIEW`) always expose **"Book a New Repair"** (clears local active session without deleting DB rows), `?carryReport=1` generates a fresh `idempotency_key` at `/checkout`, and `/scan` + `/technicians` show a non-blocking *"You have an active repair · View Status"* banner when an order is active.
6. **Pre-Arrival Safety Chat & Safety-Gated Online Pro Consult:** Pre-Arrival Safety Chat (`POST/GET /api/chat`, `mode: "pre_arrival"`) is active in `ACCEPTED` (with 4 one-tap technician safety chips) and read-only in `QUOTE_SENT` / `IN_PROGRESS`. Online Pro Consult (`mode: "online_consult"`, Rp 15,000) is strictly locked when `is_hazard === true`, and credits `-Rp 15,000` toward Stage 1 (`Rp 20,000` payable; full `Rp 35,000` credit preserved on repair quote) if the homeowner escalates to an on-site technician.
