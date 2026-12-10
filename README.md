# ToolMate — Verified Home Repairs (STACK 2026)

Built by **Team Bibit Sawit** for **STACK 2026 (Case 2)**, ToolMate is a mobile-first home repair marketplace PWA for renters, boarding-house residents, and homeowners across Jabodetabek, Bandung, and Cianjur. It covers AC Repair, Plumbing, and Electrical jobs with safety-first triage, verified technicians, two-stage payment protection, and built-in dispute mediation.

## Live Links & Documentation

- **Live Deployment:** https://toolmate-stack2026.vercel.app
- **Repository:** https://github.com/xvierpalopo/toolmate-stack2026
- **State Machine & Button Matrix:** [docs/FLOWCHART.md](docs/FLOWCHART.md)
- **Verified Codebase Facts:** [docs/PITCH_FACTS.md](docs/PITCH_FACTS.md)

## Core Features

- **AI Photo Triage & Deterministic Safety Rules:** Homeowners upload a photo and describe symptoms by text or voice (`/scan`). Gemini Flash returns an advisory summary and price estimate, while deterministic server rules (`lib/safetyRules.ts`) override the score on electrical, gas, or fire hazards (`OPTIMAL_HAZARD_THRESHOLD = 35`) and lock low-risk Online Pro Consult (`Rp 15,000`) whenever a hazard is detected.
- **Spatial Matching & Enforced Service Radius:** PostGIS `ST_Distance` ranks nearby verified technicians within 25 km across 7 hubs (Depok, Bandung, Jakarta Selatan, Bogor, Tangerang, Bekasi, Cianjur). Technicians set a draggable GPS/pin base location, a private base address (masked under UU PDP), and a strict maximum service radius (`5`, `10`, `15`, or `25 km`) enforced on `GET /api/technicians`.
- **Two-Stage Payment Protection (QRIS & Virtual Account):** Stage 1 holds the `Rp 35,000` flat inspection fee (`Rp 20,000` after Online Consult credit) via Midtrans Core API v2 Sandbox. Stage 2 automatically credits `-Rp 35,000` when the homeowner approves an itemized Parts/Labor quote, holding the remaining repair balance until completion proof is confirmed or the 48-hour auto-release window ends.
- **Verified Inspection Handover Report (Anti-Asal):** If a homeowner declines a quote, the `Rp 35,000` fee stays held in escrow until the technician uploads a structured diagnostic report (fault photo, root cause, checked components, recommended parts) and the homeowner swipes to release it.
- **Dynamic Ratings & 5-to-1 Star Distribution:** Completed orders accept a single verified review that updates the technician's live average score, total review count, 5-to-1 star distribution bars, and sortable review list (`Latest`, `Highest`, `Lowest`) inside `TechnicianTrustSheet`.
- **Dedicated Cross-Role Order Chat:** Active bookings (`ACCEPTED` through `DISPUTED`) include a private order chat drawer (`GET/POST /api/bookings/chat`) with photo uploads and voice dictation, kept strictly separate from the Handy AI assistant FAB.
- **Server-Gated Admin Console (`/admin`):** Desktop-first operations console (automatically stacking into mobile cards at `390px`) protected by server-side PIN verification and `HttpOnly` signed cookies for technician KTP verification (`Approve` / `Reject` with reason), side-by-side dispute mediation (`Send Mediation Note`, `Release to Technician`, `Refund to Homeowner`), and escrow transaction monitoring.

## Architecture & Tech Stack

ToolMate uses a 4-tier architecture designed for strict server authority and zero client-side price or state tampering:

1. **Client PWA:** `next@16.4.6` (App Router), `react@19.3.0`, `typescript@5`, `tailwindcss@4.3.3`, `lucide-react@1.82.0`. One responsive mobile shell (`max-w-[430px]` framed on desktop, edge-to-edge on mobile) serves Homeowner and Technician flows with full Light and Dark Mode parity, while `/admin` breaks out into a desktop-first `max-w-6xl` workspace.
2. **Application & API Layer (Next.js Route Handlers):** Server-enforced 14-state booking and escrow state machine, single-flight mutation locking, PostGIS spatial queries, server-side quote recalculation, UU PDP address masking, constant-time admin PIN verification (`crypto.timingSafeEqual`), and HMAC-SHA256 session cookies. Verified by **55 automated guardrails** (`vitest@3.2.7` in `tests/guardrails.test.ts`).
3. **Data & Storage Layer:** `@supabase/supabase-js@2.119.2` backed by Supabase PostgreSQL, PostGIS (`get_technicians_nearby` RPC and partial unique slot lock `idx_bookings_active_slot`), Supabase Auth (6-digit email OTP), and Supabase Storage (`issue-photos` bucket for issue, proof, KTP verification, and profile avatar uploads).
4. **External Services:**
   - **AI:** `@google/genai@3.6.1` (`gemini-3.5-flash` with fallback chain) for advisory photo triage and Handy Q&A.
   - **Maps & Routing:** `leaflet@1.9.4`, Esri/ArcGIS World Street Map tiles, OSRM road polylines, and OpenStreetMap Nominatim reverse geocoding.
   - **Payments:** Midtrans Core API v2 Sandbox (QRIS and BCA, Mandiri, BNI, BRI Virtual Accounts) with SHA-512 webhook signature verification.
   - **Email Delivery:** Custom SMTP via Supabase Auth for 6-digit signup OTP and password reset flows.

## Local Setup Instructions

### Prerequisites

- Node.js 20+ and npm
- A Supabase project with the PostGIS extension enabled

### 1. Clone and install dependencies

```bash
git clone https://github.com/xvierpalopo/toolmate-stack2026.git
cd toolmate-stack2026
npm install
```

### 2. Apply Supabase SQL migrations

Open the Supabase SQL Editor and run the files inside `supabase/` in order:

1. `supabase/schema.sql`
2. `supabase/storage.sql`
3. `supabase/seed.sql`
4. `supabase/migration_v2.sql`
5. `supabase/migration_v3.sql`
6. `supabase/migration_v4_auth.sql`
7. `supabase/migration_v5_rls_sync.sql`
8. `supabase/migration_v6_handover_review.sql`
9. `supabase/migration_v7_chat_consult.sql`
10. `supabase/migration_v8_multi_region_pros.sql`

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and populate your own project credentials. Never commit `.env.local` or real secrets to version control.

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public anon key for client auth |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only service role key for Route Handlers and demo reset |
| `ADMIN_ACCESS_PIN` | Recommended | Server-side PIN verified via `timingSafeEqual` for `/admin` access |
| `GEMINI_API_KEY` | Optional | Enables live Gemini Flash photo triage and Handy assistant |
| `RESEND_API_KEY` | Optional | Optional transactional email provider key |
| `MIDTRANS_IS_PRODUCTION` | Optional | Set to `false` for Midtrans Sandbox |
| `MIDTRANS_SERVER_KEY` | Optional | Midtrans Sandbox server key for QRIS and VA charges |
| `MIDTRANS_SIGNATURE_SECRET_KEY` | Optional | Override key for Midtrans SHA-512 webhook verification |

### 4. Start the development server and run checks

```bash
npm run dev
```

Run the full verification suite before building or deploying:

```bash
npm run test:guardrails
npx tsc --noEmit
npx eslint app components lib types
npm run build
```

## Demo Access Guide

### 1. Instant 1-Tap Demo (`/demo`)

No account creation is needed for judging or quick walkthroughs:

1. Open `/demo` (or tap **Try Instant Demo** on `/`).
2. Optionally tap **Reset Demo Data** (`POST /api/demo/reset`) to restore a clean slate with all 24 verified technicians and 48 time slots.
3. Choose **Rani (Homeowner)** or **Pak Budi (Technician)**.
4. Use the top-right **Demo** button (`DemoToolsDrawer`) to switch roles, jump directly to any booking stage (Waiting for Match, 15m Timeout Fallback, Tech Accepted, Itemized Quote, Handover Review, Completion & Review), simulate instant payment on `/checkout` or `/bookings/quote`, or reset pilot data.
5. Open the location pill on `/home` or `/technicians` to switch across 7 cities (`Kukusan, Depok`, `Dago, Bandung`, `Kemang, Jakarta Selatan`, `Pajajaran, Bogor`, `Bintaro, Tangerang`, `Galaxy, Bekasi`, `Solokpandan, Cianjur`) or drag the map pin.

### 2. Real Authentication & Technician Onboarding (`/signup`)

- **Homeowner Sign Up:** Register with name, email, password, and consent, then confirm the 6-digit OTP code at `/auth/verify-email`.
- **Technician Sign Up:** Register with trade category, GPS/draggable pin base location, private base address, max service radius (`5`–`25 km`), WhatsApp number, experience, optional certification (`BNSP`, `BLK`, `AKLI`), KTP photo upload (`public/assets/demo-ktp/ktp-specimen-arman.jpg` is available for testing), and community recommender details.
- New real technician accounts start with `is_verified: false` and remain gated at `/tech/pending-verification` (server-enforced `403 TECHNICIAN_NOT_VERIFIED` on job acceptance) until approved in `/admin`.

### 3. Admin Operations & Mediation Console (`/admin`)

- Navigate directly to `/admin` (intentionally omitted from Homeowner and Technician bottom navigation).
- Enter the PIN configured in the server-side `ADMIN_ACCESS_PIN` environment variable. Authentication issues an HMAC-SHA256 signed `HttpOnly` session cookie; all `/api/admin/**` endpoints return `HTTP 401` without a valid session.
- Use **Tab 1 (Technician Verification)** to inspect KTP specimens, private addresses, and radius settings, then approve or reject applicants with a reason.
- Use **Tab 2 (Dispute & Mediation)** to compare Homeowner and Technician evidence side by side, read Order Chat, post official Admin mediation notes (synced live to both parties), and resolve disputes by releasing payout or issuing a refund.
- Use **Tab 3 (Escrow & Transactions)** to search and filter Stage 1 and Stage 2 escrow records.

## Known Limitations & Production Hardening Roadmap

- **Dual Auth & Instant Demo Trade-Off (`resolveOptionalAuth`):** API routes use `lib/authGuard.ts` (`resolveOptionalAuth`) so signed-in real users receive strict Bearer JWT and participant ownership checks (`401`/`403`), while unauthenticated Demo Mode requests continue working smoothly during live judging without login friction. **Production Hardening (Q1 2027):** Disable unauthenticated demo fallbacks behind a build-time feature flag, require mandatory JWT authentication on all write routes, and enforce full Supabase Row-Level Security (RLS) and role-based access control (RBAC) across every table.
- **Midtrans Sandbox Pay-In Scope:** Midtrans Core API v2 Sandbox handles QRIS and Virtual Account pay-ins while ToolMate enforces escrow state transitions on the server. **Production Hardening (Q1 2027):** Connect `PAID_OUT` and `REFUNDED` transitions to a Bank Indonesia-licensed disbursement or split-payment provider (such as Midtrans Iris or Xendit xenPlatform) so ToolMate never custodies user balances directly.
- **Seeded Regional Coverage:** The pilot seed covers 24 verified technicians across Jabodetabek, Bandung, and Cianjur. Coordinates outside active hubs fall back to the nearest service hub without drawing cross-city OSRM polylines.
- **Browser Voice Input Support:** Voice symptom dictation and chat dictation rely on the browser Web Speech API (supported in Chrome, Edge, and Safari) and degrade cleanly to standard text input on unsupported browsers.

## AI & Synthetic Asset Disclosure

- **Synthetic Demo Portraits & KTP Specimen:** All demo user avatars (`public/assets/avatars/*`) and the technician KTP specimen (`public/assets/demo-ktp/ktp-specimen-arman.jpg`) included in this repository are **AI-generated synthetic assets** created solely for demonstration purposes. No real individual's face, NIK, or personal identity data is stored or displayed.
- **Runtime AI Role:** ToolMate calls the Gemini Flash API (`@google/genai`) strictly in an advisory capacity for photo triage summaries, rough cost ranges, and the Handy Q&A assistant. Deterministic rules in `lib/safetyRules.ts` always override AI hazard scores on critical triggers, and AI never mutates booking states, schedule locks, or escrow balances.
- **Development Tooling:** In line with the STACK 2026 Declaration of Originality, AI coding assistants were used to accelerate implementation, test scaffolding, and documentation drafting. Every architectural decision, SQL migration, security guardrail, and live browser QA check was reviewed, tested, and validated by Team Bibit Sawit.
