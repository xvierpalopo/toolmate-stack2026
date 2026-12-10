# ToolMate Session Handoff (Batch 10F Final Pre-Freeze Polish Complete)

Status: Batch 10F is complete on branch feat/ui-polish with zero new SQL migrations. Multi-layer 3D cloud HandyOrbitHero, roadside technician coordinates with OSRM polyline OTW and 2-second 0.0 km demo auto-advance, persistent technician chat with photo uploads and reusable Web Speech voice-to-text, privacy-safe Technicians Browse Mode with realistic certification badges and stale scan cleanup, Stage 2 3-second payment confirmation countdown, clean IN_PROGRESS proof photo, Demo pill anti-overlap, streamlined 0-to-5 star review without Quick Check-in, guardrail G40 (40/40 passing), synced Mermaid v11 flowchart (PASS:3, 0 syntax errors), all 4 CLI gates, and Live Browser QA (430x932 and 440x956, Light and Dark Mode, 0 console errors, 0 failed network requests, 0px horizontal overflow) passed. No git commit or git push was run.

## Summary of Changes in Batch 10F
- **1. Multi-Layer Floating 3D Cloud Hero (`components/HandyOrbitHero.tsx`, `app/globals.css`):**
  - Expanded HandyOrbitHero to 13 floating tools (6 sharp foreground tools 42-50px + 7 counter-orbiting mid/far tools 26-34px with depth-of-field blur/opacity) plus 6 micro accents, radial coral/ember glow, 2 tilted elliptical rings (-18deg and 22deg), enlarged hovering Handy mascot with synced floor shadow and tap micro-bounce, GPU-only transforms, and prefers-reduced-motion support.
- **2. Roadside Coordinates, OSRM Polyline OTW & 0.0 km Auto-Advance (`lib/geo.ts`, `lib/demoFallback.ts`, `app/api/demo/reset/route.ts`, `components/DemoAppProvider.tsx`, `components/DepokMap.tsx`, `components/InteractiveLeafletMap.tsx`, `app/bookings/page.tsx`):**
  - Moved Depok pilot center and technician pins onto real roads (Jl. Kukusan Raya and surrounding main roads).
  - Delayed OTW animation until real OSRM polyline resolves, smoothed movement to ~12 seconds along road vertices, and added 2-second "Arrived · Preparing on-site quote..." auto-advance to /bookings/quote in Demo Homeowner mode while preserving manual Technician quote submission.
- **3. Persistent Technician Chat, Photo Uploads & Reusable Voice-to-Text (`components/VoiceMicButton.tsx`, `app/api/chat/route.ts`, `components/ProChatSheet.tsx`, `components/ReportIssueModal.tsx`, `app/bookings/page.tsx`, `app/bookings/quote/page.tsx`, `app/bookings/handover/page.tsx`, `app/bookings/complete/page.tsx`, `app/tech/active-job/page.tsx`):**
  - Kept order chat active across all post-accept active states (ACCEPTED through DISPUTED) for both Low-Risk and High-Risk orders, with honest privacy copy "Encrypted in transit (TLS) · Private order chat", simplified /bookings chat card, persistent Chat pills on /bookings/quote, /bookings/complete, and /bookings/handover, inline photo uploads via Supabase Storage issue-photos bucket without SQL migrations, and reusable Web Speech VoiceMicButton on chat, review, and report-issue inputs.
- **4. Privacy-Safe Browse Mode, Stale Scan Cleanup & Realistic Certification Badges (`lib/bookingRoutes.ts`, `lib/technicianTrust.ts`, `components/TechnicianTrustSheet.tsx`, `components/DemoAppProvider.tsx`, `app/technicians/page.tsx`, `app/scan/page.tsx`, `app/diagnosis/page.tsx`):**
  - Cleared stale scan photo and requestId when orders finish (COMPLETED / HANDOVER_COMPLETED).
  - Added Browse Mode on /technicians when no active scan exists: deterministic ~180-220m privacy jitter on map pins, "~X.X km area" distance label, and "Scan Issue to Book {techName}" CTA routing to /scan?preferredTech={id} with pre-selection after triage.
  - Removed uniform "Verified Pro" badges in technician list and trust sheet, replacing list badges with specific BNSP Certified / BLK Certified / AKLI Certified credentials or leaving blank if uncertified.
- **5. Stage 2 Countdown, Clean IN_PROGRESS Photo, Anti-Overlap & Streamlined Review (`components/DemoToolsDrawer.tsx`, `components/MidtransPaymentSheet.tsx`, `components/CompletionProofCard.tsx`, `app/bookings/complete/page.tsx`):**
  - Removed DEMO MODE top-left badge and anchored Demo pill to AppShell header on non-payment routes so it never overlaps scrolled cards (including Payment Released); added safe bottom padding on /bookings/complete.
  - Added 3-second confirmation countdown plus "Continue Now" CTA on Stage 2 settlement in MidtransPaymentSheet.
  - Removed dark overlay badges over IN_PROGRESS photo in CompletionProofCard so "Original Issue Photo · Repair in progress" renders cleanly once below the photo.
  - Removed Quick Check-in pills and Smooth Fix badge from /bookings/complete, defaulted rating to 0 / 5 requiring at least 1 star to submit, kept Highlights and comment optional, and preserved reload persistence.
- **6. Guardrail G40 & Mermaid Flowchart Sync (`tests/guardrails.test.ts`, `docs/FLOWCHART.md`):**
  - Updated G32 for COMPLETED read-only chat and added G40 covering Browse Mode, realistic certification badges, and required >= 1 star review without Quick Check-in (40/40 passing).
  - Synced docs/FLOWCHART.md and validated all 3 Mermaid v11 diagrams in Chromium (PASS:3, errors [], 3 SVGs).

---

# ToolMate Session Handoff (Batch 10E Exhaustive Audit, Stress Hardening & Mermaid Flowchart Sync Complete)

Status: Batch 10E is complete on branch feat/ui-polish. All 226 buttons and 59 links across 67 TSX files were audited across Homeowner and Technician roles with 0 dead buttons, 0 broken internal routes, and 0 raw enum leaks. Three real edge cases discovered during audit and stress testing were patched minimally in place, guardrails G36-G39 were added (39/39 passing), docs/FLOWCHART.md was rebuilt into 3 Mermaid-visualizer-safe diagrams plus the Complete Button Matrix and validated with Mermaid.js v11 (PASS:3, 0 syntax errors), and all 4 CLI gates plus Live Browser QA (430x932 and 440x956, Light and Dark Mode) passed. No git commit or git push was run.

## Summary of Changes in Batch 10E
- **1. Server Review Guard & Idempotency Hardening (`app/api/escrow/route.ts`):**
  - Tightened `submit_review` to reject `IN_PROGRESS` with `409 INVALID_STATE_TRANSITION` (only `PENDING_CONFIRMATION` and `COMPLETED` allowed once Stage 2 is paid).
  - Made `submit_review` idempotent so rapid double-taps or API replays return the saved review with `duplicate: true` without appending duplicate `submit_review` rows to `webhook_event_log`.
- **2. Remaining Overlay Body Scroll Lock & Dynamic Copy Fixes (`components/NotificationCenter.tsx`, `app/tech/schedule/page.tsx`, `app/tech/active-job/page.tsx`):**
  - Wired ref-counted `useBodyScrollLock` plus `touch-none overscroll-contain` backdrops on `NotificationCenter` and the Technician `Edit Working Hours` modal so every fixed overlay in the app locks and restores body scroll cleanly.
  - Replaced remaining hardcoded homeowner name on `/tech/active-job` completion card with dynamic `{homeownerName}`.
- **3. Stress Test Guardrails G36-G39 (`tests/guardrails.test.ts`, `tests/mockSupabase.ts`):**
  - Enforced `idx_bookings_active_slot` (`23505`) in `tests/mockSupabase.ts` for faithful parallel slot concurrency testing.
  - Added `G36` (5x parallel `POST /api/bookings` slot race: 1x `201`, 4x `409`), `G37` (parallel `confirm_complete` + double-tap `submit_review` idempotency), `G38` (5x Midtrans pending poll non-auto-pay + signed webhook settlement replay), and `G39` (out-of-order state transitions returning `409`).
- **4. Mermaid-Safe Flowchart & Complete Button Matrix (`docs/FLOWCHART.md`):**
  - Rewrote `docs/FLOWCHART.md` with 3 modular `flowchart TD` diagrams using strict quoted labels and `<br/>` breaks (End-to-End Journey, Booking & 2-Stage Escrow State Machine, Route & `RouteStateGuard` Map) plus Complete Button, Visibility, and Action Matrix tables across all screens and sheets.
  - Verified all 3 diagrams render cleanly in Chromium using Mermaid.js v11 (`PASS:3`, `errors: []`, 3 SVGs), then removed the temporary validation HTML file.

---

# ToolMate Session Handoff (Batch 10D Production Smoke-Test Fixes & Visual Polish Complete)

Status: Batch 10D is complete on branch `feat/ui-polish`. Midtrans Stage 2 QRIS/VA sync and payment-method locking, top-most `z-[120]` cancel confirmation overlay, ref-counted body scroll lock across all bottom sheets and modals, 2-line `/bookings/quote` payment CTA, unified `/bookings/complete` photo and persistent single review flow, ultra-clean GoPay-style matte light switch, Grok-style orbiting Handy hero on Login and Onboarding Step 1, and guardrail `G35` (`35/35` passing) are shipped and verified via all 4 CLI gates plus Live Browser QA (`430px` and `440px`, Light and Dark Mode). No `git commit` or `git push` was run.

## Summary of Changes in Batch 10D
- **1. Midtrans Stage 2 Sync, VA Auto-Pay Fix & Payment Method Lock (`app/api/payments/midtrans/status/route.ts`, `lib/escrowSync.ts`, `app/checkout/page.tsx`, `app/bookings/quote/page.tsx`, `components/PaymentMethodSelector.tsx`, `components/DemoAppProvider.tsx`, `components/EscrowAuditTrail.tsx`):**
  - Removed false-positive settlement detection on `midtrans_status_poll` while `pending`, added early pending return without polluting `webhook_event_log`, added `(bookingId, stage)` fallback lookup in status/sync routes, and persisted `gateway_order_id` on sync so Stage 2 QRIS/VA settlements transition `QUOTE_SENT -> IN_PROGRESS` cleanly and VA never auto-approves.
  - Persisted active Stage 1 and Stage 2 invoices in `sessionStorage` with synchronized `PaymentMethodSelector` lock (`Locked for active invoice`) until cancelled or expired.
- **2. Top-Most Cancel Overlay & Strict Body Scroll Lock (`lib/useBodyScrollLock.ts`, `components/FloatingBottomSheet.tsx`, `components/MidtransPaymentSheet.tsx`, `components/HandyQuickChatSheet.tsx`, `components/ReportIssueModal.tsx`):**
  - Promoted `"Why are you cancelling?"` dialog in `MidtransPaymentSheet` to a top-most `z-[120]` centered modal overlay above the payment sheet.
  - Added ref-counted `useBodyScrollLock` (`overflow: hidden` + `overscroll-behavior: contain` + `touch-action: none` on backdrops) across `FloatingBottomSheet` (covering `MidtransPaymentSheet`, `DemoToolsDrawer`, `ProChatSheet`, `LocationPickerModal`), `HandyQuickChatSheet`, and `ReportIssueModal`, restoring scroll cleanly on close or route change.
- **3. Quote Payment CTA Wrapping (`app/bookings/quote/page.tsx`):**
  - Stacked `"Approve & Pay Remaining Balance"` on line 1 and `Rp ...` (`whitespace-nowrap`) on line 2 so currency never splits across lines on narrow mobile screens.
- **4. Unified `/bookings/complete` Flow (`components/CompletionProofCard.tsx`, `components/QuickStatusMorphPills.tsx`, `app/bookings/complete/page.tsx`, `app/api/escrow/route.ts`, `types/database.ts`):**
  - Rendered the original issue photo labeled `"Original Issue Photo · Repair in progress"` during `IN_PROGRESS` and hid the review form until `COMPLETED`.
  - Reordered Quick Check-in pills left-to-right (`Has Issue` → `Minor Note` → `Smooth Fix`) with all pills neutral by default until clicked.
  - Persisted `review_rating`, `review_quick_checkin`, `review_tags`, and `review_comment` in `POST /api/escrow` (`submit_review`) and restored `"Review Submitted"` state across reloads.
- **5. Ultra-Clean GoPay-Style Switch & Grok-Style Orbiting Handy Hero (`components/LightSwitchToggle.tsx`, `components/HandyOrbitHero.tsx`, `components/OnboardingModal.tsx`, `app/page.tsx`, `app/home/page.tsx`, `app/globals.css`):**
  - Simplified `LightSwitchToggle` to matte rounded square + plain vertical gradient/shadow lever (`Light or dark mode?` / `Flip the switch anytime`), removing `ON`/`OFF` labels, grip ribs, screw dots, and bottom caption while keeping the 135ms vertical slide and instant theme snap.
  - Added reusable `HandyOrbitHero` (centered floating Handy surrounded by 6 slowly orbiting 3D tools) on Onboarding Step 1 and Login (`/`), and refined `/home` header Handy proportions.
- **6. Guardrail `G35` (`tests/guardrails.test.ts`):**
  - Added `G35` verifying Stage 2 pending polls never auto-settle, settlement transitions `QUOTE_SENT -> IN_PROGRESS`, and `submit_review` persists `quick_checkin` + rating + tags + comment (`35/35` passing).

---

# ToolMate Session Handoff (Batch 10C Final Polish, Multi-City Expansion & README Complete)

Status: Batch 10C is complete on branch `feat/ui-polish`. Multi-region technician coverage (Jabodetabek, Bandung, Cianjur), Smart Nearest-Hub Filtering (`<= 25 km`), 1-tap city presets in `LocationPickerModal` and Technician signup, instant Dark/Light theme snap + zero-scale MCB switch polish, final `README.md`, and guardrail `G34` (`34/34` passing) are shipped and verified via all 4 CLI gates plus Live Browser QA (`430px` & `440px`, Light & Dark Mode). No `git commit` or `git push` was run.

> **Action Required in Supabase SQL Editor:** Run [migration_v8_multi_region_pros.sql](../supabase/migration_v8_multi_region_pros.sql) (idempotent) to seed the 18 multi-region verified technicians and 36 availability slots across Bandung (ITB/Dago/Coblong/Cihampelas), Jabodetabek (Jakarta Selatan, Tangerang, Bekasi, Bogor), and Cianjur while preserving all 6 original Depok pilot technicians and their 12 slots. (`POST /api/demo/reset` also restores all 24 technicians and 48 slots.)

## Summary of Changes in Batch 10C
- **1. Multi-Region Seed & Nearest-Hub Filtering (`lib/geo.ts`, `lib/multiRegionPros.ts`, `supabase/migration_v8_multi_region_pros.sql`, `app/api/demo/reset/route.ts`, `app/api/technicians/route.ts`, `lib/technicianTrust.ts`, `lib/demoFallback.ts`, `components/InteractiveLeafletMap.tsx`, `components/DemoAppProvider.tsx`, `app/technicians/page.tsx`, `app/bookings/page.tsx`, `app/tech/schedule/page.tsx`):**
  - Added 18 verified multi-region technicians (6 Bandung around ITB Ganesha/Dago/Coblong/Cihampelas/Dipatiukur/Cisitu/Tamansari, 9 Jabodetabek across Jakarta Selatan/Tangerang/Bekasi/Bogor, 3 Cianjur across Solokpandan/Cipanas/Pamoyanan) and 36 two-hour slots while keeping all 6 original Depok pilot technicians (`2222...2201`..`2206`) and 12 slots untouched.
  - Added 25 km Smart Nearest-Hub Filtering in `GET /api/technicians` (with `?scope=all` for `/tech/schedule`), suppressing inter-city OSRM polylines when `> 25 km` and showing a subtle `"Showing nearest service hub"` banner only when outside all active hubs.
  - Keyed `/technicians` category cache by coordinates so switching cities never flashes stale pros from a previous city.
- **2. Multi-City Location Picker & Technician Signup (`components/depokAreaGuard.ts`, `components/LocationPickerModal.tsx`, `components/OnboardingModal.tsx`, `app/signup/page.tsx`, `components/sttNameMatcher.ts`):**
  - Replaced hidden Depok-only fallback in `LocationPickerModal` with 7 always-visible 1-tap city presets (`Depok (UI/Kukusan)`, `Bandung (ITB/Dago)`, `Jakarta Selatan`, `Bogor`, `Tangerang`, `Bekasi`, `Cianjur`) alongside `Refresh GPS`.
  - Expanded Technician signup service areas in `app/signup/page.tsx` to cover Jabodetabek, Bandung, and Cianjur.
- **3. Instant MCB Switch Polish (`components/LightSwitchToggle.tsx`, `components/ThemeProvider.tsx`, `app/globals.css`):**
  - Removed `tm-tactile` scale/squish effect from the MCB switch housing and added `tm-theme-snap` root class on toggle so Dark/Light colors switch instantaneously while `.tm-mcb-lever` slides vertically in `135ms` (`transform` only).
- **4. Final Documentation & Guardrail `G34` (`README.md`, `docs/PITCH_FACTS.md`, `tests/mockSupabase.ts`, `tests/guardrails.test.ts`):**
  - Rewrote `README.md` for STACK 2026 submission grounded in `docs/PITCH_FACTS.md` and `docs/FLOWCHART.md`.
  - Added `rpc("get_technicians_nearby")` support in `tests/mockSupabase.ts` and guardrail `G34` (`34/34` passing).

---

# ToolMate Session Handoff (Batch 10B Final Pre-Freeze Sprint Complete)

Status: Batch 10B is complete on branch `feat/ui-polish`. All 5 flowchart audit gaps are closed, the lightweight shared chat engine (`Pre-Arrival Safety Chat` + safety-gated `Online Pro Consult` with `-Rp 15,000` credit -> `Rp 20,000` Stage 1) is shipped, `LightSwitchToggle` is redesigned as a 2.5D MCB circuit breaker lever switch, Technician signup parity and the 3-step `TechGuidedTourModal` are wired, `docs/FLOWCHART.md` and `docs/PITCH_FACTS.md` are updated, live Supabase `migration_v6` transitions are verified (`200 HANDOVER_REVIEW`, `200 DISPUTED`, `200 REFUNDED`), and all 4 CLI gates (`33/33` guardrails, `tsc`, `eslint`, `build`) plus Live Browser QA passed. No `git commit` or `git push` was run.

> **Action Required in Supabase SQL Editor:** Run [migration_v7_chat_consult.sql](../supabase/migration_v7_chat_consult.sql) (idempotent) to create `public.booking_messages` and add `bookings.consult_credit_idr`. Until executed, `/api/chat` automatically uses a server in-memory fallback and consult credit persists in `service_requests.ai_triage_json`.

## Summary of Changes in Batch 10B
- **1. Flowchart Audit Patches (`lib/bookingRoutes.ts`, `components/ActiveBookingBanner.tsx`, `components/DemoAppProvider.tsx`, `app/bookings/{page,quote,fallback,complete,handover}/page.tsx`, `app/scan/page.tsx`, `app/technicians/page.tsx`, `app/checkout/page.tsx`):**
  - Tightened `RouteStateGuard` so `/bookings/quote` guards and auto-redirects on all post-quote states (`IN_PROGRESS`, `PENDING_CONFIRMATION`, `COMPLETED`, `DECLINED_PENDING_REPORT`, `HANDOVER_REVIEW`, `HANDOVER_COMPLETED`, `REFUNDED`), and `/bookings/fallback` + `/bookings/complete` guard on `REFUNDED`.
  - Added `startNewRepair` terminal escape hatch (`"Book a New Repair"`) on `COMPLETED`, `REFUNDED`, and `UNDER_CS_REVIEW` without deleting DB records, fresh `idempotency_key` generation for `?carryReport=1` at `/checkout`, and non-blocking `ActiveBookingBanner` on `/scan` and `/technicians`.
- **2. Shared Lightweight Chat Engine (`supabase/migration_v7_chat_consult.sql`, `lib/consultSafety.ts`, `lib/proChatStore.ts`, `app/api/chat/route.ts`, `components/ProChatSheet.tsx`):**
  - Built `GET/POST /api/chat` supporting `pre_arrival` (active in `ACCEPTED`, read-only in `QUOTE_SENT`/`IN_PROGRESS`) and `online_consult` (server-enforced `403 CONSULT_BLOCKED_HIGH_RISK` when `is_hazard === true`).
  - Wired 2-way Pre-Arrival Safety Chat in `app/bookings/page.tsx` and `app/tech/active-job/page.tsx` (with 4 one-click technician safety chips).
  - Wired Safety-Gated Online Pro Consult (`Rp 15,000`) on `app/diagnosis/page.tsx`, crediting `-Rp 15,000` toward Stage 1 (`Rp 20,000` payable at `/checkout`, `/api/bookings`, `/api/payments/midtrans/charge`, `/api/escrow`) while preserving the full `Rp 35,000` credit on approved repair quotes.
- **3. 2.5D MCB Circuit Breaker Theme Switch (`components/LightSwitchToggle.tsx`, `app/globals.css`):**
  - Redesigned rocker switch into a tactile 2.5D MCB breaker lever (`ON` up with illuminated green window in Light Mode; `OFF` down with crimson window in Dark Mode; `0px` horizontal overflow at 430px & 440px).
- **4. Technician Signup Parity & 3-Step Guided Tour (`app/signup/page.tsx`, `components/onboardingStorage.ts`, `components/TechGuidedTourModal.tsx`, `components/DemoToolsDrawer.tsx`, `app/tech/jobs/page.tsx`, `app/profile/page.tsx`):**
  - Upgraded Technician signup with trade category pills and Depok service area chips, and added first-visit 3-step `TechGuidedTourModal` suppressed automatically during `DemoToolsDrawer` stage jumps.
- **5. Documentation & Guardrails (`docs/FLOWCHART.md`, `docs/PITCH_FACTS.md`, `tests/mockSupabase.ts`, `tests/guardrails.test.ts`):**
  - Updated `docs/FLOWCHART.md`, created grounded `docs/PITCH_FACTS.md`, and added guardrails `G31`–`G33` (`33/33` passing).

---

# ToolMate Session Handoff (Batch 10A Flowchart Lock, Anti-Asal Handover Review & Chaos Resilience Complete)

Status: Batch 10A is complete on branch `feat/ui-polish`. All P0, P1, and P2 findings from `docs/FLOWCHART_AUDIT.md` are resolved, official `docs/FLOWCHART.md` is locked, Anti-Asal `HANDOVER_REVIEW` and Dispute Resolution (`accept_refund`, `escalate_cs`, `withdraw_dispute`, `cancel_refund`) are implemented end-to-end, and all 4 CLI gates plus 6-scenario Live Browser Chaos QA passed. No `git commit` or `git push` was run.

> **Action Required in Supabase SQL Editor:** Run [migration_v6_handover_review.sql](../supabase/migration_v6_handover_review.sql) (idempotent) to extend `bookings.status` CHECK constraint and `idx_bookings_active_slot` with `HANDOVER_REVIEW`, `UNDER_CS_REVIEW`, and `REFUNDED`.

## Summary of Changes in Batch 10A
- **1. Supabase Schema Migration (`supabase/migration_v6_handover_review.sql`, `types/database.ts`, `lib/supabase.ts`, `lib/bookingPrivacy.ts`):**
  - Added idempotent SQL migration v6 extending `bookings_status_check` and `idx_bookings_active_slot` for `HANDOVER_REVIEW`, `UNDER_CS_REVIEW`, and `REFUNDED`.
- **2. Anti-Asal `HANDOVER_REVIEW` & Dispute Resolution Backend (`app/api/escrow/route.ts`):**
  - `submit_handover_report` now transitions `DECLINED_PENDING_REPORT -> HANDOVER_REVIEW` while keeping Rp 35,000 `HELD_IN_ESCROW` and storing structured `checked_components` + `safety_notes`.
  - Added `confirm_handover` (`HANDOVER_REVIEW -> HANDOVER_COMPLETED`, `PAID_OUT`, slot unlocked), `accept_refund` (`DISPUTED -> REFUNDED`, slot unlocked), `escalate_cs` (`DISPUTED -> UNDER_CS_REVIEW`, funds frozen), and `cancel_refund` (`REBOOK_REQUIRED -> REFUNDED`, slot unlocked).
  - Extended `report_issue` to work from `HANDOVER_REVIEW` and `PENDING_CONFIRMATION` (recording `previous_status`), and updated `withdraw_dispute` to restore the exact prior state and `HELD_IN_ESCROW`.
  - Updated `INVALID_ACTION` error message dynamically from `VALID_ESCROW_ACTIONS`.
- **3. Dedicated Homeowner Handover UI & Chaos Protections (`app/bookings/handover/page.tsx`, `lib/bookingRoutes.ts`, `components/RouteStateGuard.tsx`, `components/DemoAppProvider.tsx`, `components/BottomNav.tsx`):**
  - Built `/bookings/handover` for homeowners (Swipe to Release Rp 35,000, Report an Issue, Withdraw Issue Report, Support Review, Refunded, and "Book Another Tech with This Report" -> `/technicians?carryReport=1`) with zero role-switching to technician.
  - Wired `withdrawIssueReport` in `DemoAppProvider` to `POST /api/escrow` (`withdraw_dispute`) + server refresh (closing P0 #1).
  - Added central `lib/bookingRoutes.ts` (`getHomeownerBookingRoute`, `getTechBookingRoute`, `getRouteMismatchRedirect`), `RouteStateGuard` across booking/tech pages, `authFetch` Bearer header attachment, single-flight `runSingleFlight` mutation lock, automatic 409 conflict self-healing sync toast, and clean modal/overlay teardown on route/role change.
  - Added 4-tab Technician BottomNav (`Jobs`, `Active Job`, `Schedule`, `Profile`) with role persistence on `/profile`.
- **4. Remaining P1/P2 Fixes (`app/home/page.tsx`, `app/bookings/page.tsx`, `app/bookings/quote/page.tsx`, `app/bookings/fallback/page.tsx`, `app/bookings/complete/page.tsx`, `app/technicians/page.tsx`, `app/tech/inspection-report/page.tsx`, `app/tech/jobs/page.tsx`, `app/tech/active-job/page.tsx`, `components/MidtransPaymentSheet.tsx`, `components/EscrowAuditTrail.tsx`, `app/login/page.tsx`):**
  - Locked Quote Builder on `/tech/active-job` strictly to `ACCEPTED`; added technician Dispute alert + Accept Refund / Escalate to Support on `/tech/jobs`, `/tech/active-job`, and `/tech/inspection-report`; replaced hardcoded tech/homeowner metadata with dynamic values.
  - Added "Cancel & Instant Full Refund" on `/bookings/fallback` and `?rebook=1` zero-extra-fee rebook flow + `?carryReport=1` banner on `/technicians`.
  - Replaced "Report an Issue" after `COMPLETED` on `/bookings/complete` with "Need Help? Ask Handy", fixed `IN_PROGRESS` copy to `balanceAfterCredit`, added Midtrans retry button on expired/failed status, added `/login -> /` redirect, and completed `EscrowAuditTrail` labels.
- **5. Official Flowchart & Guardrails (`docs/FLOWCHART.md`, `tests/guardrails.test.ts`):**
  - Locked `docs/FLOWCHART.md` with Mermaid state machine (Phases A–D), transition table, and BottomNav routing matrix.
  - Updated `G08` and added `G27`–`G30` (`30/30` passing).

---

# ToolMate Session Handoff (Batch 9 Full-Stack Polish & Bug Fixes Complete)

Status: Batch 9 (Full-Stack Polish & Bug Fixes) is complete on branch `feat/ui-polish`. All 4 CLI verification gates and Live Browser QA on `http://localhost:3000` (430px and 440px viewports) passed with 0 errors and zero edits in forbidden zones. No `git commit` or `git push` was run.

## Summary of Changes in Batch 9
- **A. GoPay-Style 2.5D Wall Light Switch at Very Bottom (`components/LightSwitchToggle.tsx`, `app/globals.css`, `app/home/page.tsx`, `app/tech/jobs/page.tsx`):**
  - Replaced horizontal card + red dot/LED with standalone centered block (`Light or dark mode?` / `Flip the switch anytime`) and a centered `112×112` `rounded-[28px]` matte off-white/charcoal plate with 1 vertical 2.5D rocker paddle (`perspective` + `rotateX`).
  - Placed at the very bottom of `/home` (above support footer) and moved to the very bottom of `/tech/jobs` (after Technician Tools).
- **B. Edge-to-Edge Mobile Shell (`<= 480px`) & Desktop Framing (`> 480px`) (`app/globals.css`, `components/AppShell.tsx`, `components/BottomNav.tsx`, fixed overlays):**
  - Added `--tm-shell-w` (`100vw` on `<= 480px`, `430px` on `>= 481px`) and `.tm-shell-outer` / `.tm-shell-frame` / `.tm-shell-bordered` so `440px` viewports render full edge-to-edge with zero left/right white gaps in Light Mode while `> 480px` uses theme-matched backdrop framing.
- **C. Locked `Pre-Visit Job Brief` Thumbnail (`app/diagnosis/page.tsx`):**
  - Locked thumbnail to a constant `w-24 h-24 aspect-square shrink-0 rounded-2xl overflow-hidden` container with `w-full h-full object-cover`.
- **D. Official Local Bank SVGs (`public/assets/banks/{bca,mandiri,bni,bri}.svg`, `components/BankLogo.tsx`):**
  - Saved official BCA, Bank Mandiri, BNI, and BRI vector logos locally in `public/assets/banks/` and rendered them inside crisp white pill badges for Light & Dark Mode legibility.
- **E. Midtrans Simulator URLs + Idempotent Status Polling (`lib/midtrans.ts`, `lib/escrowSync.ts`, `app/api/payments/midtrans/status/route.ts`, `components/MidtransPaymentSheet.tsx`, `components/EscrowAuditTrail.tsx`, `app/checkout/page.tsx`, `app/bookings/quote/page.tsx`):**
  - Updated Sandbox simulator URLs (`v2/qris/index`, `bca/va/index`, `openapi/va/index?bank=mandiri`, `bni/va/index`, `bri/va/index`) and added 1-line single-simulation QRIS guidance.
  - Added backend idempotency fast-path in `GET /api/payments/midtrans/status` and `syncMidtransTransactionUpdate` plus frontend `isChecking` / `hasSettledRef` locks so repeated status checks never duplicate `Payment confirmed` rows.
- **F & G. `QUOTE_SENT` Flow Fix, Quote Preview & Split Demo Drawer (`components/DemoAppProvider.tsx`, `components/DemoToolsDrawer.tsx`, `app/bookings/page.tsx`, `app/bookings/quote/page.tsx`, `app/tech/active-job/page.tsx`):**
  - Added `prepareDemoStage` in `DemoAppProvider` so Demo shortcuts always advance real DB state through valid transitions and populate `quote_items`, `total_quote`, and `remaining_amount`.
  - Split `DemoToolsDrawer` into **Homeowner Flow** (1–5) and **Technician Flow (Pak Budi)** (1–4) with auto role-switch and route hints.
  - Added `Itemized Quote Ready` preview card + `Review & Pay Quote` CTA on `/bookings`, and Parts/Labor badges + full-width `Approve & Pay Remaining Balance` CTA on `/bookings/quote`.
- **H. Payment-Before-Review Guard, 2×2 Tags & Auto-Grow Textarea (`lib/completionProof.ts`, `app/api/escrow/route.ts`, `components/QuickStatusMorphPills.tsx`, `app/bookings/complete/page.tsx`):**
  - Added `isRepairBalancePaid` guard and `submit_review` action in `POST /api/escrow` returning `409 REPAIR_BALANCE_UNPAID` before Stage 2 is paid (also enforced on `confirm_complete`).
  - Blocked review form on `/bookings/complete` before Stage 2 payment (`Complete your repair payment first` + `Go to Quote & Pay`), aligned Quick Check-in to a 3-column single row, balanced Quick Tags to a 2×2 grid (`On time`, `Clean work`, `Transparent price`, `Clear explanation`) with generous spacing, and made the review textarea auto-grow (`resize-none`, `72px–140px`).
- **I. Dynamic STT Name Dictionary (`components/sttNameMatcher.ts`, `app/scan/page.tsx`):**
  - Added phonetic + fuzzy post-processor fed by active user name, `GET /api/technicians` names, and Depok area names while preserving `baseTextRef` anti-spam logic.

## Batch 9 Verification Results
1. `npm run test:guardrails`: **26 passed (26)** (G01–G23 existing + G24–G26 new).
2. `npx tsc --noEmit`: **0 errors**.
3. `npx eslint app/ components/ types/ lib/`: **0 errors**.
4. `npm run build`: **Passed** (Next.js 16.4.6 Turbopack, 38/38 static pages, 0 errors).
5. `git status --short`: Zero modifications in forbidden zones (`design/`, `video-demo/Voice/`, `eslint.config.mjs`, `.env.local`, `eval/**`). No `git commit` or `git push`.
6. Live Browser QA (`http://localhost:3000` via `browser-use` CDP at `440px` and `430px`): **Passed** — `440px` `/home` & `/tech/jobs` edge-to-edge (`headerWidth: 440`, `overflowX: 0`), `112×112` GoPay-style switch at very bottom of both pages, Dark Mode persists across reload (`rgb(22, 18, 17)`), `/diagnosis` thumbnail locked square (`94×94`), `/checkout` all 4 local bank SVGs loaded (`bca.svg`, `mandiri.svg`, `bni.svg`, `bri.svg`), Demo Drawer split verified, `4. Itemized Quote Received (Pay Stage 2)` opens `/bookings/quote` with Parts/Labor + `-Rp 35,000` credit + enabled Stage 2 payment sheet, `/bookings` shows `Itemized Quote Ready` + `Review & Pay Quote`, `/bookings/complete` blocks review when unpaid and unlocks 4 tags with `0px` overflow when paid.

---

# ToolMate Session Handoff (Batch 8A + 3D Complete & Live Browser QA Verified)

Status: Batch 8A (Theme System + 2.5D Light Switch + Full Light/Dark Parity) and Section 3D (Onboarding, Scan, Diagnosis, Location Picker, Checkout/Midtrans, and Technician Parity) are complete on branch `feat/ui-polish`. All 4 CLI verification gates and Live Browser QA on `http://localhost:3000` (430px mobile shell) passed with 0 errors and zero edits in forbidden zones. No `git commit` or `git push` was run.

## Summary of Changes in Batch 8A + 3D
- **A. Semantic Theme System & Anti-FOUC (`app/globals.css`, `components/ThemeProvider.tsx`, `app/layout.tsx`):**
  - Defined complete semantic CSS variables for `:root` (Light Mode, pixel-identical to Flat V3) and `html[data-theme="dark"]` (Warm Obsidian / Deep Espresso `#161211`, `#211B19`, `#2A2220`, `#F6F2F0`, `#B5A9A4`, `#352B28`, `#F25448`, `#4ADE80`).
  - Added `components/ThemeProvider.tsx` (`useSyncExternalStore` + `localStorage` key `toolmate-theme`, default `"light"`) and inline anti-FOUC `<script>` + `suppressHydrationWarning` in `app/layout.tsx`.
- **B. 2.5D Tactile Wall Light Switch (`components/LightSwitchToggle.tsx`, `app/home/page.tsx`, `app/tech/jobs/page.tsx`):**
  - Built pure HTML/CSS 2.5D rocker switch (`perspective` + `rotateX`, warm LED indicator, `role="switch"`, GPU-only, `prefers-reduced-motion` compliant) with natural `Lights On` / `Night Mode` copy.
  - Placed directly below Active Booking on `/home` and below the KPI summary on `/tech/jobs`.
- **C. Full-Page Light/Dark Mode Parity & Critical QRIS Exception:**
  - Migrated all active pages and components to semantic CSS variables.
  - Preserved pure `#FFFFFF` quiet-zone surface (`.qris-safe-surface` + inline `#FFFFFF`) around the QRIS code in `components/MidtransPaymentSheet.tsx` in Dark Mode.
  - Fixed top-right `Demo` pill clearance on `/bookings/fallback`, `/tech/active-job`, and `/tech/schedule`.
- **3D.1 Onboarding Step 1 (`components/OnboardingModal.tsx`):**
  - Replaced 6 fast-orbiting tools with 11 organically scattered 3D tools (`24px–52px`, varied rotation/opacity) drifting slowly (`7.4s–9.6s` GPU-only `tm-tool-drift`).
- **3D.2 Scan Page (`app/scan/page.tsx`):**
  - Renamed header title to `Scan Issue`; fixed Speech-to-Text spam via `baseTextRef` + clean `finalTranscript`/`interimTranscript` rebuild; added smooth CSS grid-row transition to `TriageLoadingCard`; labeled sample photo `Use Sample Photo (AC Leak)` using `/demo/ac-leaking.jpg` and converting it to base64 data URL before `POST /api/triage`; added Category Mismatch confirmation sheet (`Switch to [Detected]` / `Keep [Selected]`).
- **3D.3 Diagnosis Page (`app/diagnosis/page.tsx`):**
  - Centered proportional Handy (`76px`, `self-center`) with startled wiggle animation (`tm-handy-startle`); aligned 3 red bullet dots (`mt-[6px]`); enlarged `Pre-Visit Job Brief` thumbnail (`w-24 self-stretch min-h-[108px]`); renamed badge to `Safety Risk Score: XX/100` and kept it visible in both hazard and safe (`Low Safety Risk`) states; added `pb-28` FAB clearance.
- **3D.4 Location Picker & Technicians (`components/LocationPickerModal.tsx`, `components/OnboardingModal.tsx`, `app/technicians/page.tsx`, `app/bookings/page.tsx`):**
  - Removed Address Privacy toggle in favor of static always-on UU PDP trust card; removed Turn Off Live GPS toggle in favor of `Refresh GPS`; hid Depok chips when already inside Depok behind `"Demo outside Depok? Pick area"` while auto-showing them when outside Depok.
- **3D.5 Checkout, Bank Logos, 3D Loader & Cancel Flow (`components/BankLogo.tsx`, `components/ToolParadeLoader.tsx`, `components/PaymentMethodSelector.tsx`, `components/MidtransPaymentSheet.tsx`, `app/checkout/page.tsx`, `app/bookings/quote/page.tsx`):**
  - Added inline SVG official-color wordmarks for `BCA`, `Mandiri`, `BNI`, `BRI`; replaced old spinners with reusable `ToolParadeLoader`; locked payment method selection while an invoice is active; added `"Why are you cancelling?"` 4-option confirmation pop-up (`Switch payment method`, `Change technician or time slot`, `Cancel and return to bookings`, `Continue paying`).
- **3D.6 & 3D.7 2-Stage Payment & Technician Parity (`components/DemoToolsDrawer.tsx`, `app/bookings/page.tsx`, `app/tech/*`):**
  - Removed duplicate `Simulate Instant Pay` in `DemoToolsDrawer` and ordered stage shortcuts (`1. Quote Sent (Pay Stage 2)` before `2. Repair Complete (Confirm)`).
  - Updated all `/tech/*` pages with `ToolParadeLoader`, `pb-28` clearance, humanized copy (zero raw enums), and full Light/Dark parity.

## Batch 8A Verification Results
1. `npm run test:guardrails`: **19 passed (19)**.
2. `npx tsc --noEmit`: **0 errors**.
3. `npx eslint app/ components/ types/ lib/`: **0 errors** (20 pre-existing `@next/next/no-img-element` warnings).
4. `npm run build`: **Passed** (Next.js 16.4.6 Turbopack, 38/38 static pages generated, 0 errors).
5. Scope check (`git status --short`): Zero modifications in forbidden zones (`app/api/**`, `lib/**`, `supabase/**`, `tests/**`, `eval/**`, `types/database.ts`, `components/DemoAppProvider.tsx`, `design/`, `video-demo/Voice/`, `eslint.config.mjs`, `.env.local`).
6. Live Browser QA (`http://localhost:3000` at 430px via `browser-use` CDP): **Passed** — Onboarding Step 1 (11 tools, `24px–52px`, `0px` overflow); 2.5D Light Switch on `/home` and `/tech/jobs` persists `dark` across reload (`rgb(22, 18, 17)` body bg); Location Picker (`Refresh GPS` present, no Turn Off Live GPS, no privacy switch, Always On UU PDP card, `"Demo outside Depok? Pick area"` link); 14-route Dark & Light Mode sweep (`0px` overflow, zero raw enums, `/scan` titled `Scan Issue`); `/checkout` VA SVG logos (`BCA`, `mandiri`, `BNI`, `BRI`), Dark Mode QRIS box `rgb(255, 255, 255)`, payment method locked, `"Why are you cancelling?"` pop-up with all 4 options; `/diagnosis` `Safety Risk Score` + `.tm-handy-startle`.

---

# ToolMate Session Handoff (Batch 7 Complete & Live Browser QA Verified)

Status: Batch 7 frontend polish, flow fixes, and 60fps GPU micro-animations are complete on branch `feat/ui-polish`. All 4 CLI verification gates and the full live browser QA sweep on `http://localhost:3000` passed with 0 errors and zero edits in forbidden zones. No `git commit` or `git push` was run.

## Summary of Changes in Batch 7
- **Global 60fps Micro-Animations (`app/globals.css`, `components/FloatingBottomSheet.tsx`):**
  - GPU-only `transform`/`opacity` animations (`tm-tactile` `active:scale-[0.97] 150ms ease-out`, `tm-tab-morph` `200ms cubic-bezier(0.22, 1, 0.36, 1)`, `tm-fade-up` `220ms` stagger `35ms`, bottom sheet enter `260ms cubic-bezier(0.22, 1, 0.36, 1)` & exit `180ms ease-in`).
  - Added `tm-onboarding-orbit-ring` / `tm-onboarding-orbit-item` (`20s linear infinite`), `tm-handy-float` (`3.2s ease-in-out infinite`), `tm-tool-parade-item` (`4.8s linear infinite`), `tm-mic-pulse`, and tightened `tm-cred-check` (`320ms`). Wrapped all looping/entrance animations in both `@media (prefers-reduced-motion: reduce)` and `.reduce-motion-mode`.
  - Added `zIndexClass` prop to `FloatingBottomSheet` (default `z-[65]`).
- **A. Onboarding Step 1 (`components/OnboardingModal.tsx`, `components/HandyMascot.tsx`):**
  - Removed white circle behind Handy; centered `268×268` stage with `144×144` floating Handy (`drop-shadow-[0_14px_24px_rgba(48,36,33,0.16)]`) and 6 eager-loaded 3D tools (`pipe-wrench` 56px, `hammer` 54px, `screwdriver` 44px, `pliers` 42px, `tape-measure` 34px, `bolt-nut` 32px) orbiting continuously in 1 ring with upright counter-rotation at `0°..300°`.
- **B. Onboarding Step 2 & Location Picker (`components/depokAreaGuard.ts`, `components/LocationMiniMap.tsx`, `components/LocationMiniMapInner.tsx`, `components/OnboardingModal.tsx`, `components/LocationPickerModal.tsx`):**
  - Ordered vertically: 6 Quick Area Chips (`Kukusan`, `Margonda`, `Beji`, `Pondok Cina`, `UI Campus Area`, `Kelapa Dua`) + privacy micro-caption, prominent centered `Allow Live Location (GPS)` action, `144px` live Leaflet mini-map preview, editable Street Address Detail (preserving GPS active state while editing), and non-blocking amber distance mismatch warning (`> 3 km` or different Depok area).
- **C. Demo Pill Trigger & Layering (`components/DemoToolsDrawer.tsx`, `app/home/page.tsx`, `app/technicians/page.tsx`):**
  - Upgraded trigger to compact `h-8 px-2.5` `Demo` pill (`FlaskConical` 14px + `Demo`) at `z-[90]` and drawer at `z-[100]`, cleanly aligned beside header icons with zero overlap and hidden during Onboarding / real accounts. Added `Simulate Instant Pay` shortcut inside the drawer on `/checkout` and `/bookings/quote`.
- **D & E. `/scan`, `/home` Category Flow & `/technicians` (`app/scan/page.tsx`, `components/TriageLoadingCard.tsx`, `app/home/page.tsx`, `app/technicians/page.tsx`):**
  - Removed `"AI Photo Triage"` red badge from upload sheet; added static `SAMPLE_ISSUE_PHOTOS` `"Use Sample Photo"` option that survives Reset Demo; replaced `IssueHighlightGuide` with clean helper copy, untruncated multi-line placeholder, and `36×36` Web Speech API Mic button with GPU pulse and graceful disabled fallback; replaced 2-dot loader in `TriageLoadingCard` with 6-tool 3D conveyor parade.
  - Routed `/home` category cards to `/scan?category=AC|Plumbing|Electrical` with case-insensitive pre-selection in `/scan`. Removed `"Syncing live slots..."` header swap in `/technicians` so the 3-Tier trust bar stays stable.
- **F. Checkout & `MidtransPaymentSheet.tsx` (`components/MidtransPaymentSheet.tsx`, `components/SwipeToConfirm.tsx`, `app/checkout/page.tsx`, `app/bookings/quote/page.tsx`):**
  - Removed top-left `"Protected Payment"` / floating confirmation pills and removed `Swipe to Pay` from QRIS/VA in favor of solid primary `"Check Payment Status"`.
  - Added `~900ms` auto-redirect after `320ms` SVG checkmark confirmation (plus immediate `"View Booking"` CTA), redirected to `/bookings` when closing `X` after confirmation, and handled `STAGE_ALREADY_PAID` / already-paid responses with friendly redirect. Fixed `SwipeToConfirm` lock-reset on validation error.
- **G. Bookings, Handover, Complete & Batch 6 Polish (`components/EscrowAuditTrail.tsx`, `app/bookings/page.tsx`, `app/tech/inspection-report/page.tsx`, `app/bookings/complete/page.tsx`, `components/GuidedTourCoachmark.tsx`, `app/bookings/quote/page.tsx`):**
  - Humanized UI copy (`"Payment Timeline"`, `"Rp 35,000 held safely"`, `"Payment released"`, `"Under review"`).
  - Wired `"Swipe to Release Rp 35,000"` in `/tech/inspection-report` and kept `"Swipe to Release Payment"` in `/bookings/complete`.
  - Added **Itemized Repair Summary** (`Parts` & `Labor`, `Subtotal`, green `Inspection Fee Credited (-Rp 35,000)`, `Total`, with default pilot fallback) in `/bookings/complete`.
  - Fixed `GuidedTourCoachmark` Step 3 spotlight alignment on `handy-fab` and added `pb-28` clearance on `/bookings/quote`.

## Batch 7 Verification Results
1. `npm run test:guardrails`: **18 passed (18)**, 17ms.
2. `npx tsc --noEmit`: **0 errors**.
3. `npx eslint app/ components/ types/ lib/`: **0 errors** (20 pre-existing `@next/next/no-img-element` warnings).
4. `npm run build`: **Passed** (Next.js 16.4.6 Turbopack, 38/38 static pages generated, 0 errors).
5. Scope check (`git status --short`): Zero modifications in forbidden zones (`app/api/**`, `lib/**`, `supabase/**`, `tests/**`, `eval/**`, `types/database.ts`, `components/DemoAppProvider.tsx`, `design/`, `video-demo/Voice/`, `eslint.config.mjs`, `.env.local`).
6. Live Browser QA (`http://localhost:3000` via `browser-use` CDP): **Passed** — 0 horizontal shell overflow (`0px`) across all tested routes; Onboarding Step 1 (no white circle, `144×144` Handy, 6 eager orbiting tools loaded at `opacity: 1`, Demo pill hidden), Step 2 (6 Depok chips incl. `Kelapa Dua`, privacy micro-caption, centered GPS action, `144px` mini-map preview, amber mismatch warning triggered on `Sawangan`), Guided Tour Step 3 (`deltaCx: 0`, `deltaCy: 0` centered on `Ask Handy` FAB), `/home` (Demo pill `z-90`, `11px` gap from NotificationBell, `AC Repair` -> `/scan?category=AC`), `/scan` (clean placeholder + `36×36` Mic, no wireframe preview, no `"AI Photo Triage"` badge, `"Use Sample Photo"` persists after Reset Demo), `/technicians` (stable 3-Tier trust bar without `"Syncing live slots"`), `/checkout` `MidtransPaymentSheet` (no top-left pills, no Swipe on QRIS, solid `"Check Payment Status"`, Demo pill clickable above overlay, `Simulate Instant Pay` auto-redirected to `/bookings`), `/bookings` (`"Payment Timeline"` + `"Rp 35,000 held safely"`, zero raw enum text), `/tech/inspection-report` (`"Swipe to Release Rp 35,000"`), `/bookings/complete` (`"Itemized Repair Summary"` with Parts/Labor, Subtotal, green `-Rp 35,000` credit, Total), and `/bookings/quote` (`pb-28` clearance).

---

# ToolMate Session Handoff (Batch 6 Complete & Browser QA Verified)

Status: Batch 6 is complete, live-browser QA verified at `430x932`, and all 4 verification gates passed. No `git commit` or `git push` was run.

## Summary of Changes in Batch 6
- **A. Demo Control Drawer (`components/DemoToolsDrawer.tsx` & `components/AppShell.tsx`):**
  - Added compact `28x28` top-right `FlaskConical` trigger button (`top: 0.35rem`, zero header overlap) visible only in Demo Mode (`!authUser`, hidden on auth/splash routes and real accounts).
  - Consolidated all demo controls into 3 groups inside `FloatingBottomSheet`: Switch Role, Jump / Simulate Stage (`Simulate 15m Timeout`, `Quote (08B)`, `Rebook (08C)`, `Done (09)`, `Tech Active Job`, `Handover Report`), and Reset Pilot Data.
  - Removed inline demo/role-switcher buttons from `app/bookings/page.tsx`, `app/bookings/complete/page.tsx`, `app/bookings/quote/page.tsx`, and `app/tech/active-job/page.tsx`.
- **B. Forgot & Reset Password (`app/api/auth/forgot-password/route.ts`, `app/auth/forgot-password/page.tsx`, `app/auth/reset-password/page.tsx`):**
  - Updated `redirectTo` to `${origin}/auth/reset-password` for Supabase Auth Gmail Custom SMTP.
  - Added 60-second resend cooldown button to `/auth/forgot-password` while keeping non-enumerating success copy.
  - Created Flat V3 `/auth/reset-password` page handling PKCE `?code=` exchange, hash recovery tokens, `PASSWORD_RECOVERY` auth event, invalid/expired link recovery UI, and `supabase.auth.updateUser({ password })` with min-8-char and live match validation.
- **C. Tech Stack Rationale (`docs/TECH_STACK_RATIONALE.md`):**
  - Created grounded, judge-ready rationale covering Next.js App Router PWA, Route Handlers vs FastAPI (noting offline Python `eval/run_eval.py`), Supabase PostgreSQL + PostGIS, Gemini 3.5 Flash + deterministic safety rules, Leaflet/OSRM/Nominatim, Midtrans Core API v2 vs Server Escrow State Machine, Supabase Auth + Gmail Custom SMTP, Vitest guardrails, and 7 final Q&A cheat-sheet answers.
- **Live Browser QA (`http://localhost:3000` at `430x932`):**
  - Verified 0 JS console errors and zero horizontal overflow (`<= 430px`) across all tested routes (`/`, `/auth/forgot-password`, `/auth/reset-password`, `/home`, `/bookings`, `/bookings/quote`, `/bookings/complete`, `/profile`, `/technicians`, `/tech/active-job`).
  - Caught and fixed initial `FlaskConical` button vertical overlap with the notification bell badge (re-verified at `3.41px` clearance on `/home` and `6.91px` on `/bookings`).
  - Minor polish notes for future pass: Guided Tour Step 3 highlight ring slightly high above Ask Handy FAB; Ask Handy FAB slightly overlaps helper text on `/bookings/quote`.

## Pre-Push Audit & Team Split Summary
- **Git & Worktree Status:** Active branch `main` is ahead of `origin/main` by 3 commits (`3e9c65c`, `30e20fd`, `f527134`) plus uncommitted Batch 4/5 + audit files. `feat/ui-ux-onboarding` is already merged into `main`. `git worktree list` shows only the main repo (`../ToolMate-ui` no longer exists).
- **Large Files & Secrets:** Largest tracked blob in Git history is `design/exports/final-asset-pack.zip` (17.58 MB); zero blobs exceed 50 MB or 100 MB (no `git filter-repo` required). Zero `.env.local` or secret files are tracked (`git ls-files` only tracks `.env.example`).
- **`.gitignore` Updated:** Added `video-demo/`, `design/perkakas-export/`, `design/exports/*.zip`, `*.mp4`, `*.mov`, `*.wav`, and generated `eval/` outputs so teammates never commit heavy media/exports while preserving all local files.
- **Collaboration Guide Added:** Created `docs/TEAM_SPLIT.md` with branch rules (`feat/ui-polish` vs `feat/backend-logic`), anti-conflict folder ownership, shared-zone rules (`types/database.ts`, `components/DemoAppProvider.tsx`), local `.env.local` setup checklist, active `app/api/` map, and concrete Frontend vs Backend backlogs (including moving inline demo controls to a top-right `FlaskConical` Demo Control Drawer in Demo Mode and adding `/auth/reset-password`).

## Summary of Changes in Batch 5

### A. Real Supabase Authentication & Forgot Password
- `lib/auth.ts` (new): Pure email/password/role validation helpers and `AuthUserView` type.
- `app/api/auth/sync-profile/route.ts` (new): Verifies `Authorization: Bearer <token>` via `admin.auth.getUser(token)` and upserts `full_name`, `role`, `phone`, `consent_at` into `public.profiles`.
- `app/api/auth/forgot-password/route.ts` (new): Non-enumerating password reset endpoint ready for Resend email integration.
- `app/auth/forgot-password/page.tsx` (new): Flat V3 reset password flow.
- `supabase/migration_v4_auth.sql` (new): Optional idempotent trigger to sync `auth.users` to `public.profiles` while preserving seeded Depok pilot profiles.
- `components/DemoAppProvider.tsx`, `app/page.tsx`, `app/signup/page.tsx`, `app/profile/page.tsx`, `components/AppShell.tsx`: Wired real `signInWithPassword`, `signUpWithPassword`, and `signOut` while keeping 1-tap Instant Demo and `/api/demo/reset` intact.

### B. Midtrans QRIS Simulator Fix & Debug Copy Cleanup
- `lib/midtrans.ts`: Extracted `extractMidtransChargeDetails` and `getMidtransSimulatorCopyPayload` so QRIS copies `generate-qr-code` URL (or space-preserved `qr_string`) instead of Gateway Order ID; VA copies VA number or separate Mandiri Biller Code and Bill Key.
- `components/MidtransPaymentSheet.tsx`: Primary `Copy QRIS URL` button with 1-line simulator guidance, Order ID demoted to secondary reference, removed `"Midtrans Sandbox Live"` debug badge, and kept `Open Midtrans Simulator`, `Check Payment Status`, and `Simulate Instant Pay`.

### C & D. Onboarding Step 1 & Step 2 Redesign
- `public/assets/tools/` (new): Copied 6 remove-bg 3D tool PNGs from `design/perkakas-export/` (read-only) as `bolt-nut.png`, `hammer.png`, `pipe-wrench.png`, `pliers.png`, `screwdriver.png`, and `tape-measure.png`.
- `components/OnboardingModal.tsx` & `app/globals.css`:
  - Clean top header with `LogoLockup` left and `Skip` right (removed step pill).
  - Step 1: Floating 3D tools around zero-gravity floating Handy (`prefers-reduced-motion` compliant), balanced spacing above CTAs, auto-scrolling looping carousel (3.2s interval, pauses on interaction) with locked identical `172px` card heights.
  - Step 2: 5 Depok pilot areas (`Kukusan`, `Margonda`, `Beji`, `Pondok Cina`, `UI Campus Area`), inline `Street Address Detail` input, contextual privacy note directly underneath, integrated `Allow Live Location (GPS)`, and `Continue with Selected Area`.

### E. Guided Tour Coachmark Fix
- `components/GuidedTourCoachmark.tsx` & `app/globals.css`: Replaced full-screen dimming button with a true SVG `<mask>` spotlight cutout so highlighted elements stay bright and sharp, and extended highlight animation duration so the border stays visible.

### F. Unified Profile Bottom Sheets, Swipe-Down & Unsaved Changes Guard
- `components/FloatingBottomSheet.tsx`: Removed side gaps for flush `max-w-[430px]` alignment, added 60fps pointer swipe-down drag on the top handle, and added built-in `hasUnsavedChanges` confirmation dialog.
- `components/LocationPickerModal.tsx`, `components/ProfileModals.tsx`, `components/PrivacyEthicsModal.tsx`: Unified all Profile overlays onto `FloatingBottomSheet` with draft state and unsaved-changes protection.

### G. Technician Cards & Humanized Trust Sheet + Reviews
- `app/technicians/page.tsx`: Split each card into separate tap zones (avatar/name/verified badge opens `TechnicianTrustSheet`; price/slots/choose button selects technician).
- `components/TechnicianTrustSheet.tsx` & `lib/technicianTrust.ts`: Humanized headings (`Identity Verified`, `Skills & Tool-Kit`, `Track Record`, `Verified Jobs`) while keeping all 3-tier verification proof, and added per-technician `Customer Reviews`.

### H, I & J. Quote Toggle, Completion Fixes & Copy Sweep
- `lib/quote.ts` (new) & `app/tech/active-job/page.tsx`: Replaced native `<select>` with a Flat V3 segmented `Parts | Labor` pill toggle.
- `app/checkout/page.tsx` & `app/bookings/quote/page.tsx`: Disabled rapid 2.2s auto-redirect after payment confirmation in favor of the manual CTA button.
- `lib/completionProof.ts` (new), `components/CompletionProofCard.tsx` (new), `components/QuickStatusMorphPills.tsx`, `app/bookings/complete/page.tsx`, `app/bookings/page.tsx`: Category-dynamic completion proof (AC / Plumbing / Electrical), interactive 1-5 star rating, fixed Quick Check-in layout clearance, `PENDING_CONFIRMATION` guard with friendly status actions, and `Done (09)` shortcut advancing through valid server states.
- Replaced repetitive `"escrow"` consumer UI copy with `"Payment Protection"` / `"Held safely"` while keeping `"Escrow"` in `EscrowAuditTrail`.

## Verification Results
1. `npm run test:guardrails`: **18 passed (18)** (G01-G14 existing + G15-G18 new), 14ms.
2. `npx tsc --noEmit`: **0 errors**.
3. `npx eslint app/ components/ types/ lib/`: **0 errors** (19 pre-existing `@next/next/no-img-element` warnings).
4. `npm run build`: **Passed** (Next.js 16.4.6 Turbopack, 37/37 static pages generated, 0 errors).
5. Scope check (`git status --short`): Zero modifications in `design/`, `video-demo/Voice/`, or `eslint.config.mjs`.
