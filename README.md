# ToolMate (STACK 2026)

ToolMate is a mobile-first home repair marketplace PWA for renters, boarding-house residents, and homeowners across Jabodetabek, Bandung, and Cianjur. It covers AC Repair, Plumbing, and Electrical jobs with AI-assisted safety triage, 3-tier technician verification, 2-stage payment protection, and UU PDP address masking.

## Overview and live links

- Production app: https://toolmate-stack2026.vercel.app
- Repository: https://github.com/xvierpalopo/toolmate-stack2026
- Official state machine and routing matrix: [docs/FLOWCHART.md](docs/FLOWCHART.md)
- Verified codebase reference: [docs/PITCH_FACTS.md](docs/PITCH_FACTS.md)

Core stack:

- Frontend and API: `next@16.4.6` (App Router), `react@19.3.0`, `typescript@5`, `tailwindcss@4.3.3`, `lucide-react@1.82.0`
- Database, spatial search, auth, and storage: `@supabase/supabase-js@2.119.2` (PostgreSQL + PostGIS + Auth + Storage)
- Maps and routing: `leaflet@1.9.4`, Esri World Street Map tiles, OSRM driving routes, OSM Nominatim reverse geocoding
- Advisory AI triage: `@google/genai@3.6.1` (`gemini-3.5-flash` with fallback chain) paired with deterministic safety rules (`lib/safetyRules.ts`)
- Payments: Midtrans Core API v2 Sandbox (QRIS and BCA, Mandiri, BNI, BRI Virtual Accounts) with server-enforced escrow state transitions
- Automated guardrails: `vitest@3.2.7` (34 server and logic tests in `tests/guardrails.test.ts`)

One mobile shell (`max-w-[430px]` framed on desktop, edge-to-edge on `<= 480px`) serves both Homeowner and Technician workflows with Light and Dark Mode parity.

---

## Quick setup and environment variables

### Prerequisites

- Node.js 20+ and npm
- A Supabase project with the PostGIS extension enabled
- Optional keys for live Gemini triage and Midtrans Sandbox charges (the app includes deterministic fallbacks for offline testing)

### 1. Install dependencies

```bash
npm install
```

### 2. Run Supabase SQL migrations in order

Open the Supabase SQL Editor and run each file in `supabase/` in this sequence:

1. `supabase/schema.sql` (core tables, PostGIS index, `idx_bookings_active_slot`)
2. `supabase/storage.sql` (issue and proof photo buckets)
3. `supabase/seed.sql` (Rani demo homeowner + 6 Depok pilot technicians + 12 slots)
4. `supabase/migration_v2.sql` (escrow and quote extensions)
5. `supabase/migration_v3.sql` (3-tier verification columns, Midtrans audit fields, address masking, `get_technicians_nearby` RPC)
6. `supabase/migration_v4_auth.sql` (`auth.users` to `public.profiles` sync trigger)
7. `supabase/migration_v5_rls_sync.sql` (Row-Level Security policies)
8. `supabase/migration_v6_handover_review.sql` (`HANDOVER_REVIEW`, `UNDER_CS_REVIEW`, and `REFUNDED` status constraints)
9. `supabase/migration_v7_chat_consult.sql` (`booking_messages` table and `bookings.consult_credit_idr`)
10. `supabase/migration_v8_multi_region_pros.sql` (18 verified technicians and 36 slots across Bandung, Jabodetabek, and Cianjur)

### 3. Configure `.env.local`

Copy `.env.example` to `.env.local` and fill in your values. Never commit `.env.local`.

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public anon key for client auth |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key for Route Handlers and demo reset |
| `GEMINI_API_KEY` | Optional | Enables live Gemini multimodal triage and Handy chat |
| `RESEND_API_KEY` | Optional | Optional transactional email integration |
| `MIDTRANS_IS_PRODUCTION` | Optional | Set to `false` for Midtrans Sandbox |
| `MIDTRANS_SERVER_KEY` | Optional | Midtrans Sandbox server key for QRIS and VA charges |
| `MIDTRANS_SIGNATURE_SECRET_KEY` | Optional | Override key for SHA-512 webhook signature verification |

### 4. Run locally and verify

```bash
npm run dev
npm run test:guardrails
npx tsc --noEmit
npx eslint app components lib types
npm run build
```

---

## Demo access and walkthrough

### Instant demo entry (`/demo`)

1. Open `/demo` (or tap Instant Demo from `/`).
2. Tap **Reset Demo Data** (`POST /api/demo/reset`) to clear transient orders and restore all 24 verified technicians and 48 availability slots.
3. Choose **Homeowner (Rani)** or **Technician (Pak Budi)**.
4. While in Demo Mode, use the top-right **Demo** pill to open `DemoToolsDrawer`. It lets you switch roles, jump to specific booking stages with valid server state transitions, or reset pilot data at any time.

### Switching cities in 1 tap

Open the location bar on `/home` or `/technicians` to launch `LocationPickerModal`:

- Tap **Refresh GPS** to use browser geolocation (`navigator.geolocation`), or pick any of the 7 quick city presets: **Depok (UI/Kukusan)**, **Bandung (ITB/Dago)**, **Jakarta Selatan**, **Bogor**, **Tangerang**, **Bekasi**, and **Cianjur**.
- `GET /api/technicians` sorts by PostGIS `ST_Distance` and filters to local pros within 25 km so Bandung demos show local ITB/Dago technicians with short OSRM road routes. Locations outside all active hubs display a subtle banner ("Showing nearest service hub") without drawing inter-city polylines.

### Homeowner walkthrough

1. **Scan and triage (`/scan` -> `/diagnosis`):** Upload a photo or use the built-in sample photo (`Use Sample Photo (AC Leak)`), add voice or text symptoms, and review the Safety Risk Score and price range.
2. **Safety-gated Online Pro Consult (`Rp 15,000`):** On low-risk diagnoses (`is_hazard === false`), homeowners can chat with a senior pro. High-risk electrical, fire, or gas cases lock online consult on both client and server (`403 CONSULT_BLOCKED_HIGH_RISK`). Escalating to an on-site visit applies `-Rp 15,000` credit at `/checkout` (`Rp 20,000` Stage 1) while keeping the full `Rp 35,000` credit on approved repair quotes.
3. **Technician discovery (`/technicians`):** Inspect 3-tier verification credentials and verified reviews, pick a 2-hour slot (with 30-minute travel buffer), and continue to `/checkout`.
4. **Stage 1 payment (`/checkout`):** Pay the inspection fee via Midtrans Sandbox QRIS or VA (BCA, Mandiri, BNI, BRI).
5. **Pre-arrival safety chat and live tracking (`/bookings`):** Once the technician accepts (`ACCEPTED`), exact street address unlocks and 2-way Pre-Arrival Safety Chat opens.
6. **Quote approval or Anti-Asal Handover Review (`/bookings/quote`, `/bookings/handover`, `/bookings/complete`):** Approve the itemized quote (with automatic `-Rp 35,000` deduction) and swipe to release payment after completion proof, or decline the quote to require a structured Diagnostic Handover Report before releasing `Rp 35,000`.

### Technician walkthrough

1. Open `/tech/jobs` to view incoming orders with UU PDP masked areas (`masked_area` only until accepted).
2. Accept a job to unlock the full address, send 1-tap pre-arrival safety chips, and build an itemized Parts/Labor quote on `/tech/active-job`.
3. Block offline slots on `/tech/schedule` or submit a structured Diagnostic Handover Report on `/tech/inspection-report`.

### Testing payments with Midtrans Sandbox Simulator

In `MidtransPaymentSheet`, copy the generated QRIS URL or Virtual Account number (or Mandiri Biller Code and Bill Key), open the linked Midtrans Sandbox Simulator, settle the payment, and tap **Check Payment Status**. In Demo Mode, **Simulate Instant Pay** is also available inside `DemoToolsDrawer`.

---

## Semifinal to final development progress

### Before and after comparison

| Area | Semifinal Baseline | Final Submission (Batch 10C) |
| :--- | :--- | :--- |
| Automated server guardrails | 14 tests (`G01` to `G14`) | 34 tests (`G01` to `G34`) covering multi-region nearest-hub filtering, chat, consult credit, handover review, disputes, webhooks, and auth |
| Midtrans payments and webhooks | Basic Sandbox QRIS/VA pay-in | Core API v2 Sandbox + SHA-512 `crypto.timingSafeEqual` webhook verification + anti-downgrade guard + idempotent status polling + unique order IDs on re-charge |
| Auth and data security | Demo identity only | Supabase Auth Bearer JWT verification (`lib/authGuard.ts`), participant ownership checks, `migration_v5_rls_sync.sql`, and UU PDP server-side address masking |
| Chaos resilience | None | Single-flight mutation lock (`runSingleFlight`), automatic 409 conflict self-healing sync, `RouteStateGuard` stale-URL redirects, clean modal teardown, and terminal "Book a New Repair" escape hatch |
| Pre-arrival and online consult | None | 2-way Pre-Arrival Safety Chat (`ACCEPTED` active, read-only after) + Safety-Gated Online Pro Consult (`Rp 15,000`, server-blocked when `is_hazard === true`, `-Rp 15,000` Stage 1 credit) |
| Regional map and technician pool | Depok only (6 pros, 12 slots) | Jabodetabek + Bandung + Cianjur (24 verified pros, 48 slots), PostGIS `ST_Distance`, 25 km nearest-hub filtering, and 7 quick city presets |
| UI and theme parity | Light Mode draft | Full Light and Dark Mode semantic CSS tokens, 2.5D MCB circuit breaker theme switch, edge-to-edge mobile shell (`<= 480px`), and Technician signup + 3-step guided tour |
| Safety threshold calibration (`tau*`) | Default `tau = 50` | Calibrated `OPTIMAL_HAZARD_THRESHOLD = 35` in `lib/safetyRules.ts`, 15 critical symptom patterns + 24 ID/EN hazard keywords, and offline cost-sensitivity harness (`eval/run_eval.py`, sweeping `tau = 10..90` at `w_FN = 5, 10`; empirical dataset metrics write to `eval/summary_metrics.json` when run) |

### Flowchart comparison: Semifinal (11-State) vs Final (14-State)

In the semifinal build, declining a quote allowed technicians to release the `Rp 35,000` inspection fee immediately upon report upload, disputes lacked explicit refund/CS resolution branches, and there was no pre-arrival safety chat or low-risk online consult path.

The final state machine adds three explicit states and two safety-gated communication paths:

- **`HANDOVER_REVIEW`:** Submitting a Diagnostic Handover Report keeps `Rp 35,000` held in escrow until the homeowner reviews the evidence and swipes to release it (`confirm_handover`), preventing low-effort reports.
- **`UNDER_CS_REVIEW` and `REFUNDED`:** Technicians can resolve disputes by issuing an instant refund (`accept_refund` -> `REFUNDED`, unlocking the slot) or escalating to support mediation (`escalate_cs` -> `UNDER_CS_REVIEW`, keeping funds frozen). Homeowners can also withdraw a dispute (`withdraw_dispute`) to restore the exact prior state (`HANDOVER_REVIEW` or `PENDING_CONFIRMATION`), or cancel during `REBOOK_REQUIRED` (`cancel_refund` -> `REFUNDED`).
- **Pre-Arrival Safety Chat and Safety-Gated Online Pro Consult:** Pre-arrival chat opens only during `ACCEPTED` and locks read-only once quoting or repair begins. Online Pro Consult is strictly blocked whenever `is_hazard === true`.

See the full Mermaid diagram, transition table, and BottomNav routing matrix in [docs/FLOWCHART.md](docs/FLOWCHART.md).

---

## Known limitations and AI disclosure

### Known limitations

- **Midtrans Sandbox pay-in only:** Midtrans Sandbox handles QRIS and Virtual Account pay-in while ToolMate's server enforces escrow hold states. Commercial launch requires connecting `PAID_OUT` transitions to Midtrans Iris Disbursement or a Bank Indonesia-licensed split-payment partner (such as Xendit xenPlatform). ToolMate does not hold user e-wallet balances.
- **Multi-region pilot seed scope:** The seeded directory covers 24 verified technicians across Jabodetabek, Bandung, and Cianjur. Coordinates outside those hubs fall back to the nearest service hub without inter-city OSRM road polylines.
- **Web Speech API browser support:** Voice symptom dictation on `/scan` relies on browser Web Speech API support (Chrome, Edge, Safari). Unsupported browsers degrade cleanly to text input.
- **Demo Mode coexistence:** Unauthenticated 1-tap Demo Mode remains active alongside real Supabase Auth accounts so judges can test all flows quickly. A commercial release would gate Demo Mode behind an environment flag.

### AI disclosure

- **Runtime AI usage:** ToolMate calls the Gemini API (`gemini-3.5-flash` with fallback models) strictly in an advisory role for photo/symptom triage, price range estimation, and Handy Q&A. Deterministic rules in `lib/safetyRules.ts` always override AI scores on hazard triggers, and AI never mutates booking states, schedule locks, or escrow balances.
- **Development tooling:** AI coding assistants were used during development for implementation acceleration, test scaffolding, and documentation drafting. Every architectural decision, SQL migration, security guardrail, and live browser QA verification was reviewed and validated by the team.
