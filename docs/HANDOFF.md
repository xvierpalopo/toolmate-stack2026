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
