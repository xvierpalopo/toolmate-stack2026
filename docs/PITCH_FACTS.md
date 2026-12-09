# ToolMate Pitch Facts (Verified Codebase Reference — STACK 2026 Final)

Every number, route, API endpoint, and architectural claim in this document comes directly from the ToolMate repository on branch `feat/ui-polish`. Use this file as the single factual source for the Final Pitch Deck and `README.md`.

## 1. Product Summary & Pilot Scope

ToolMate is a mobile-first home repair marketplace PWA built for renters, boarding-house residents, and homeowners across Jabodetabek, Bandung, and Cianjur (AC Repair, Plumbing, and Electrical).

- **Multi-Region Pilot Coverage:** 24 seeded 3-tier verified technicians (48 two-hour availability slots) across 3 trades (`ac`, `plumbing`, `electrical`) covering Depok (6 original pilot pros), Bandung (6 pros around ITB Ganesha, Dago, Coblong, Cihampelas, Dipatiukur, Cisitu, Tamansari), Jakarta Selatan, Tangerang, Bekasi, Bogor, and Cianjur (Solokpandan, Cipanas, Pamoyanan). Smart nearest-hub filtering (`<= 25 km`) keeps maps and OSRM road routes local.
- **Core Stack:** `next@16.4.6` (App Router), `react@19.3.0`, `typescript@5`, `tailwindcss@4.3.3`, `@supabase/supabase-js@2.119.2` (PostgreSQL + PostGIS + Auth + Storage), `@google/genai@3.6.1`, `leaflet@1.9.4`, `vitest@3.2.7`.
- **Single-Codebase Dual Role:** One responsive mobile shell (`max-w-[430px]` desktop framing, edge-to-edge `<= 480px`) serves both Homeowner and Technician workflows with zero cross-role navigation leaks and full Light/Dark Mode parity.

## 2. Shipped Feature Inventory

### Homeowner Experience
- **AI Photo & Voice Triage (`/scan`, `/diagnosis`):** Camera/gallery/sample upload, Web Speech API voice input with dynamic Depok/technician name correction (`components/sttNameMatcher.ts`), category mismatch guard, and Gemini multimodal triage backed by deterministic safety rules (`lib/safetyRules.ts`).
- **Safety-Gated Online Pro Consult (`Rp 15,000`):** Enabled only on low-risk diagnoses (`is_hazard === false`). High-risk electrical, fire, or gas issues lock online consult automatically and direct homeowners to a verified on-site technician. Escalating from online consult to an on-site booking applies `-Rp 15,000` credit at `/checkout`, reducing Stage 1 to `Rp 20,000` while preserving the full `Rp 35,000` credit toward approved repair quotes.
- **3-Tier Verified Technician Discovery (`/technicians`):** Live Leaflet map with OSRM road routing, PostGIS distance sorting, 3-tier trust sheet (Identity KTP, Competency & Tool-Kit, Track Record & Verified Reviews), and 2-hour arrival slots with 30-minute travel buffers.
- **2-Stage Payment Protection (`/checkout`, `/bookings/quote`, `/bookings/complete`):** Midtrans Core API v2 Sandbox pay-in (QRIS + BCA, Mandiri, BNI, BRI Virtual Accounts) paired with a server-enforced escrow state machine. Stage 1 holds `Rp 35,000` (or `Rp 20,000` after consult credit) and deducts `Rp 35,000` from the itemized repair quote on Stage 2.
- **15-Minute SLA & 1-Tap Rebook (`/bookings/fallback`):** Missed or declined bookings transfer the held inspection fee to a replacement specialist at `Rp 0` extra charge, or issue an instant full refund (`cancel_refund`).
- **Anti-Asal Diagnostic Handover Review (`/bookings/handover`):** If a homeowner declines a repair quote, the technician must submit a structured report (fault photo, root cause, checked components, parts spec). The `Rp 35,000` inspection fee stays held in escrow until the homeowner reviews and swipes to release it, or opens a dispute. Approved reports carry forward to another technician via `/technicians?carryReport=1`.
- **Pre-Arrival Safety Chat (`components/ProChatSheet.tsx`):** Active once the technician accepts (`ACCEPTED`) so both sides coordinate breaker shutoffs and access safely; switches to read-only history once quoting or repair starts.
- **Dispute Resolution & 48-Hour Protection:** Homeowners can report an issue (pausing payout) or withdraw the report to restore the exact prior state (`HANDOVER_REVIEW` or `PENDING_CONFIRMATION`).
- **Light/Dark Mode MCB Breaker Switch (`components/LightSwitchToggle.tsx`):** Tactile 2.5D circuit breaker lever (`ON` up in Light Mode, `OFF` down in Dark Mode) persisted in `localStorage`.

### Technician Experience
- **Technician Signup Parity & 3-Step Guided Tour (`/signup`, `/tech/jobs`, `components/TechGuidedTourModal.tsx`):** Trade category and Depok service area selection at signup, plus a first-visit 3-step workflow tour that stays out of the way during demo stage jumps.
- **Job Queue & Address Privacy (`/tech/jobs`):** Street addresses stay masked (`masked_area`) until the technician accepts the job, locking the slot and adjacent 30-minute travel buffer.
- **Active Job, Safety Chips & Itemized Quote Builder (`/tech/active-job`):** 1-tap pre-arrival safety chips, Parts/Labor quote builder locked strictly to `ACCEPTED` status, completion proof upload, and dispute actions (`Accept Refund` or `Escalate to Support`).
- **Schedule Blocks & Handover Report (`/tech/schedule`, `/tech/inspection-report`):** 1-tap slot blocking for offline jobs and structured handover submission.

## 3. Semifinal to Final Progress

| Metric | Semifinal Baseline | Final Submission (Batch 10C) |
| :--- | :--- | :--- |
| Automated Server Guardrail Tests (`tests/guardrails.test.ts`) | 14 tests (`G01`–`G14`) | 34 tests (`G01`–`G34`) |
| SQL Schema Migrations (`supabase/`) | `schema.sql` + `migration_v2`–`v3` | `v4_auth`, `v5_rls_sync`, `v6_handover_review`, `v7_chat_consult`, `v8_multi_region_pros` |
| API Route Handlers (`app/api/**`) | 8 endpoints | 13 endpoints (added Auth Sync, Forgot Password, Midtrans Charge/Status/Webhook, Chat) |
| Booking Lifecycle States | 11 states | 14 explicit states (added `HANDOVER_REVIEW`, `UNDER_CS_REVIEW`, `REFUNDED`, plus Pre-Arrival Chat & Safety-Gated Online Consult) |
| Pilot Coverage | 6 Depok pros | 24 verified pros across Jabodetabek, Bandung, and Cianjur + 25 km nearest-hub filtering |
| UI Resilience & Polish | Light Mode desktop/mobile draft | Full Light/Dark parity + 2.5D MCB switch, `RouteStateGuard`, single-flight locks, 409 self-healing sync, clean overlay teardown |

## 4. Complete API Endpoint Directory (`app/api/**`)

| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/triage` | `POST` | Multimodal Gemini triage + deterministic safety rule override (`lib/safetyRules.ts`) |
| `/api/handy-chat` | `POST` | Context-aware Handy AI assistant with offline fallback |
| `/api/chat` | `GET`, `POST` | Pre-Arrival Safety Chat (`pre_arrival`) and Safety-Gated Online Pro Consult (`online_consult`) |
| `/api/technicians` | `GET` | Verified Depok technician directory with PostGIS distance & live slot availability |
| `/api/bookings` | `GET`, `POST`, `PATCH` | Booking creation (idempotent + double-booking lock), role-scoped address masking, accept/decline/expire/rebook/complete |
| `/api/escrow` | `POST` | 2-stage escrow state machine (`pay_inspection`, `submit_quote`, `approve_quote`, `decline_quote`, `submit_handover_report`, `confirm_handover`, `confirm_complete`, `submit_review`, `report_issue`, `withdraw_dispute`, `accept_refund`, `escalate_cs`, `cancel_refund`) |
| `/api/schedule` | `GET`, `POST` | Technician availability slot management and offline job blocking |
| `/api/payments/midtrans/charge` | `POST` | Server-authoritative Midtrans Core API v2 QRIS / VA charge creation (with consult credit support) |
| `/api/payments/midtrans/status` | `GET` | Idempotent Midtrans transaction status polling & escrow sync |
| `/api/webhooks/midtrans` | `POST` | SHA-512 signature-verified Midtrans webhook processor with anti-downgrade protection |
| `/api/auth/sync-profile` | `POST` | Verified Bearer-token sync from Supabase Auth to `public.profiles` |
| `/api/auth/forgot-password` | `POST` | Non-enumerating password reset request via Supabase Auth + Gmail Custom SMTP |
| `/api/demo/reset` | `POST` | Clean pilot data reset for live judging demos |

## 5. Security, UU PDP Privacy & Escrow Architecture

- **UU PDP Data Minimization (`lib/bookingPrivacy.ts`):** `GET /api/bookings` strips `full_address` server-side for technician requests until status reaches `ACCEPTED`, exposing only `masked_area`.
- **Deterministic Safety Override (`lib/safetyRules.ts`):** 15 critical symptom patterns and 24 ID/EN hazard keywords force `is_hazard = true` regardless of LLM output, and block Online Pro Consult both in UI and `POST /api/chat` (`403 CONSULT_BLOCKED_HIGH_RISK`).
- **Database-Level Anti-Double-Booking:** PostgreSQL partial unique index `idx_bookings_active_slot` rejects concurrent slot claims with `23505` -> HTTP `409`.
- **Payment Integrity:** Midtrans webhook signatures are verified with SHA-512 and `crypto.timingSafeEqual`; all Stage 1 and Stage 2 amounts are calculated server-side; repeated status polls are idempotent; late `expire`/`cancel`/`deny` webhooks cannot downgrade `HELD_IN_ESCROW` or `PAID_OUT` records.
- **Auth & RLS:** Authenticated requests carry `Authorization: Bearer <token>` verified via `admin.auth.getUser(token)` and participant ownership checks (`lib/authGuard.ts`), alongside Supabase Row-Level Security policies (`migration_v5_rls_sync.sql`, `migration_v7_chat_consult.sql`).

## 6. Honest Known Limitations & Next-Stage Production Plan

- **Payment Disbursement:** Midtrans Sandbox handles pay-in (QRIS & VA) while ToolMate's server enforces escrow hold states. Commercial launch requires connecting `PAID_OUT` transitions to Midtrans Iris Disbursement or a Bank Indonesia-licensed split-payment partner (such as Xendit xenPlatform). ToolMate does not hold e-wallet balances.
- **Pilot Geography:** Seeded technician inventory covers 24 verified pilot specialists across Jabodetabek, Bandung, and Cianjur. Users outside those hubs see the nearest service hub without inter-city OSRM road polylines.
- **Optional Migration v7 Fallback:** `booking_messages` and `bookings.consult_credit_idr` are defined in `supabase/migration_v7_chat_consult.sql`. Until that SQL runs in Supabase, `/api/chat` falls back cleanly to a server in-memory store and consult credit persists inside `service_requests.ai_triage_json`.
- **Demo Mode Coexistence:** Unauthenticated 1-tap Demo Mode remains enabled for judges alongside real Supabase Auth accounts; production deployment would disable unauthenticated demo bypasses behind an environment flag.
