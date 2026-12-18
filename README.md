# ToolMate: Safety-First Home Repairs (STACK 2026)

ToolMate is a mobile-first home repair marketplace PWA built by Team Bibit Sawit (Universitas Indonesia, Artificial Intelligence, Fasilkom '30) for Case 2: Stronger Communities and Everyday Services at STACK 2026 by GDGoC ITB.

The platform connects renters, boarding-house residents, and homeowners across Jabodetabek, Bandung, and Cianjur with multi-tier verified AC, plumbing, and electrical technicians. It separates advisory AI triage from deterministic safety rules, backs every on-site booking with two-stage payment protection, and includes a stateless operations console for technician vetting and dispute mediation.

## Links

- Live Deployment: https://toolmate-stack2026.vercel.app
- Repository: https://github.com/xvierpalopo/toolmate-stack2026
- User Flows & State Machine Diagrams: [docs/FLOWCHART.md](docs/FLOWCHART.md)

## Team Bibit Sawit

| Member | Role | Contribution |
| :--- | :--- | :--- |
| Jessica Mayta | Project Lead & Data | Project direction, user research and data analysis |
| Grivinie Gwynneth | Product & Visual Designer | Product flows, visual identity and UI design |
| Evans Kano | Full-Stack & UI Developer | Next.js app, API routes, Supabase schema and guardrail tests |
| Farabi Azzam | Backend & AI Engineer | AI triage backend and the 29-photo hazard benchmark that set `τ* = 0.60` |

## Architecture & Tech Stack (4-Tier)

1. Client PWA
   - Next.js 16.4.6 (App Router), React 19.3, TypeScript 5, Tailwind CSS 4.3, `lucide-react`.
   - Single responsive mobile shell (`max-w-[430px]` framed on desktop, edge-to-edge on mobile) for Homeowner and Technician flows with Light and Dark themes, plus instant bilingual EN/ID switching (English default) from entry screens and `/profile` settings (stored in `localStorage` and synced to Supabase Auth `user_metadata.preferred_language`); `/admin` breaks out to a desktop-first workspace.
   - Maps and location: Leaflet 1.9.4 (`ssr: false`) with ArcGIS World Street Tiles, OSRM Driving Route API (Haversine fallback), OpenStreetMap Nominatim (350 ms debounce, 4.5s timeout), and opt-in GPS.
   - Capture and offline shell: Web Camera API, Web Speech API with `sttNameMatcher.ts`, and a network-only Service Worker (`public/sw.js`).
   - Live sync: `lib/useLiveSync.ts` silent polling (3.5s active consult chat, 4.5s order/booking screens, 9s `/admin` console) with visibility refresh and exponential backoff up to 30s.

2. Application & API Layer (Next.js Route Handlers)
   - Server-enforced 14-state `BookingStatus` and 7-state `EscrowStatus` state machine, single-flight mutation locking, server-side quote recalculation, UU PDP address masking, and in-memory rate limiting (`lib/rateLimit.ts`).
   - Stateless `/admin` authentication: server-side Supabase Auth Email+Password (`persistSession: false`), strict `ADMIN_ALLOWED_EMAILS` allowlist (fails closed with HTTP 503 if unconfigured), and a 12-hour `HttpOnly` HMAC-SHA256 signed session cookie.

3. Data & Storage Layer (Supabase)
   - PostgreSQL + PostGIS (`GEOGRAPHY(POINT, 4326)`, GIST spatial index, `get_technicians_nearby` RPC, partial unique slot index `idx_bookings_active_slot`).
   - 6 core tables plus `booking_messages`, with non-destructive JSONB metadata for consultation sessions, handover reports, customer reviews, and 3-channel mediation chat.
   - Supabase Storage bucket `issue-photos` with strict MIME allowlists (JPG, PNG, WebP), pure-buffer magic-byte verification, and size caps (max 5 MB for issue/proof/handover/dispute photos, max 3 MB for admin avatars).

4. External Services
   - AI runtime: Google Gemini API (`@google/genai`).
   - Payments: Midtrans Core API v2 Sandbox for Dynamic QRIS and Bank Virtual Accounts (BCA, Mandiri e-channel, BNI, BRI), including `TM-CONS-...` order prefixes for Online Tech Consultant sessions and SHA-512 webhook signature verification (`timingSafeEqual`).
   - Email: Resend and custom SMTP via Supabase Auth for 6-digit signup OTP and password recovery.

## Core Flows, AI Separation & Safety Calibration

### Entry Doors & Handy AI Guardrails
Homeowners enter through two paths:
- Primary entry (`/scan`): photo upload, symptom chips, and text or voice description routed to server-side triage.
- Optional pre-triage link (`"Not sure yet? Ask Handy AI"`): governed by the 3-Zero Rule (Zero-Tool, Zero-Disassembly, Zero-Hazard), a strict No-DIY-Steps Guard, and a 3-layer guardrail reading `lib/safetyRules.ts` read-only. Handy AI handles app FAQs and initial guidance limited strictly to possible surface-level causes, what NOT to do, and safe stabilization precautions without tools or disassembly. It never gives step-by-step repair tutorials, never claims an issue is 100% safe, exits strictly as Info Only, and never bypasses `/scan` to reach human technicians.
- Bilingual AI responses: `/api/triage` and `/api/handy-chat` accept an optional sanitized `locale` (`"en"` default or `"id"`), returning natural English or Bahasa Indonesia guidance while keeping machine contract fields (`trade_category`, `hazard_score`, `is_hazard`, error codes) in standard format.

### AI Advisory Chain & Deterministic Policy Engine
The AI layer produces non-blocking advisory signals only (category, observations, local price range, and a numeric `hazard_score` on a 0 to 100 scale). It never locks slots, recalculates quotes, mutates escrow states, or blocks checkout directly.

- Model chain: `/api/triage` uses `[GEMINI_MODEL || "gemini-3.5-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]`; `/api/handy-chat` (`getHandyChatModels`) uses `[GEMINI_MODEL || "gemini-3.5-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.6-flash"]`.
- Timeout: uniform 4.5s (`4500 ms`) per model call, degrading to a local deterministic keyword fallback on timeout or API error.
- Deterministic policy engine (`lib/safetyRules.ts`): evaluates 15 critical symptom chip patterns, 24 description hazard keyword rules, and the calibrated threshold `τ*`. High-risk detections lock Online Tech Consultant on the server (`HTTP 403`) and surface one-tap emergency `tel:` links for `112` (Emergency), `113` (Fire Dept), and `PLN 123` (Electricity).

### Cost-Sensitive Safety Threshold Calibration
The hazard threshold `τ*` minimizes asymmetric safety cost:

```text
Total Cost(τ) = w_FP · FP(τ) + w_FN · FN(τ),  where w_FN >> w_FP
```

A False Negative risks physical harm by allowing a hazardous issue into remote chat. A False Positive creates bounded friction by routing a minor issue to an On-Site inspection (Rp 35,000). The evaluation script (`eval/run_eval.py`) sweeps `τ` from 0.10 to 0.90 with `w_FN = 5` and `w_FN = 10` against `w_FP = 1`.

**Result: `τ* = 0.60`**, shipped as `OPTIMAL_HAZARD_THRESHOLD = 60` in `lib/safetyRules.ts`. Farabi Azzam built and ran the benchmark on 29 labelled photos: AC 10 (5 hazard, 5 non-hazard), Electrical 9 (5, 4) and Plumbing 10 (2, 8), so 12 hazard and 17 non-hazard in total. Cost stays at its minimum across `τ` 0.55 to 0.65 under both weightings, so the choice does not hinge on one grid point.

| Threshold | TP | FN | FP | TN | Total cost (`w_FN = 10`) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Baseline AI-only, `τ = 0.50` | 12 | 0 | 3 | 14 | 3 |
| Previous provisional, `τ = 0.40` | 12 | 0 | 4 | 13 | 4 |
| **Calibrated, `τ* = 0.60`** | **12** | **0** | **1** | **16** | **1** |

At `τ* = 0.60`:
- Hazard recall 100.00% (no hazard missed), precision 92.31%, binary hazard accuracy 96.55% (28/29).
- Category accuracy 93.10% (27/29). Both misses (a shorted AC power socket read as Electrical, a leak next to a lamp read as Plumbing) were still flagged High Risk, so the error failed safe.
- Total cost falls from 3 to 1 against the 0.50 baseline (-66.67%) and from 4 to 1 against the old 0.40 setting (-75.00%).

![Cost sensitivity curve across τ for w_FN = 10 and w_FN = 5](eval/cost_sensitivity_curve.png)

Raw predictions, the full sweep and per-category tables are in [`eval/`](eval/README.md). The run targeted `gemini-3.5-flash` at `temperature = 0`; 20 of the 29 calls fell back to `gemini-3.1-flash-lite` through the same fallback chain production uses.

### Early User Survey & Pricing Validation (n = 22)
We surveyed 22 prospective users before the final build. It is a small, early sample, so treat these as direction, not proof.
- AC was the most-needed category (72.7%), and 95.5% said they worry about arbitrary on-the-spot pricing ("harga tembak").
- Van Westendorp price sensitivity analysis strongly supports the Rp 35,000 on-site visit deposit; more than 90% placed it inside their acceptable range.
- The Rp 15,000 Online Tech Consultant fee is an introductory pilot rate. Responses leave clear room to move it to Rp 20,000–25,000 later.
- 40.9% were unsure whether the deposit is deducted from the final bill. Checkout copy needs to make that deduction more obvious.

### Online Tech Consultant (Rp 15,000)
- 100% human-to-human live chat for Low-Risk issues only (zero AI auto-replies, Handy FAB hidden, 3.5s silent sync).
- Open queue / broadcast dispatch to verified technicians who toggled `accepts_online_consult = ON`, with race-safe claim locking (`HTTP 409`).
- Three explicit exit doors: `COMPLETED_DIY` (resolved remotely), `ESCALATED` (book on-site pro), or `HAZARD_FLAGGED` (technician catches a missed safety hazard, locks chat read-only, logs an AI False Negative Flag in `/admin`, and preserves the homeowner's credit).
- Full Rp 15,000 credit is validated on the server toward On-Site Stage 1 (reducing Stage 1 from Rp 35,000 to Rp 20,000), while Stage 2 remains `total_quote - 35,000` so homeowners are never double-charged.

### On-Site Multi-Tier Skill-Vetted Pro (Rp 35,000) & 2-Stage Escrow
- Multi-tier verification & 4-Step Individual Partner signup: Technicians register via a 4-step wizard covering Profile & Trade, Tier 1 Identity & Background documents (required KTP + Selfie with KTP, optional SKCK or Surat Domisili substitute, optional Family Card KK, plus community reference), optional Tier 2 Competency & Readiness (certificate photo or partner training opt-in, optional photo with work tools, and optional work portfolio or rating screenshot), and Payout Account (BCA preferred + required bank passbook photo) with UU PDP consent. All partner documents upload via `service_role` under `issue-photos/ktp-verification/` with magic-byte checks and appear in the `/admin` full-size document & certification gallery (with `DynamicKtpSpecimenCard` and `DynamicCertSpecimenCard` for demo profiles), while public `GET /api/technicians` strips all document URLs and payout details. Real unverified technician accounts display an "Under Verification" status banner until approved.
- Live Orders & History console in `/admin`: In addition to Technician Verification, Dispute Mediation, and Escrow & Transactions, `/admin` includes a live `Ongoing Orders` KPI card and an `Orders & History` tab (`GET /api/admin/orders`) unifying Online Tech Consultant and On-Site Verified Pro orders with category (`AC Repair`, `Plumbing`, `Electrical`), status, and service-line filters.
- Refund clarity: Cancelled bookings after a decline/timeout and refund-resolved disputes return funds directly to the original payment method rather than locking funds in a forced wallet balance, while still offering 1-Tap Backup Rebook.
- Scheduling: 7-day WIB weekly template and per-day overrides with a 3-layer anti double-booking guard (`idempotency_key`, 15-minute SLA lock + 30-minute travel buffer, and `idx_bookings_active_slot`). In Real Mode (authenticated Bearer JWT), Today slots within 30 minutes of start are hidden and rejected server-side with `409 SLOT_PASSED`.
- Two-stage escrow and Anti-Asal Handover Report: Stage 1 holds Rp 35,000 (or Rp 20,000 with consult credit). Approving an itemized quote holds Stage 2 (`total_quote - 35,000`) until completion confirmation or a 48-hour review window. Declining a quote requires a structured Verified Handover Report (fault photo, root cause >= 10 chars, parts list) before the inspection fee can be released.
- Dispute mediation: `/admin` provides side-by-side evidence and 3 isolated JSONB chat channels inside `bookings.issue_report.order_chat[]` (`order` read-only for Admin, `support_homeowner` blocking technicians with 403, `support_technician` blocking homeowners with 403).

## Local Setup & Environment

### Prerequisites
- Node.js LTS (20+) and npm
- Supabase project with PostGIS enabled

### 1. Install Dependencies
```bash
git clone https://github.com/xvierpalopo/toolmate-stack2026.git
cd toolmate-stack2026
npm install
```

### 2. Apply Supabase SQL Migrations
Run the SQL files in `supabase/` in order inside the Supabase SQL Editor:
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

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and supply your own credentials. Never commit `.env.local` or print live secrets.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (optional, defaults to `gemini-3.5-flash`)
- `RESEND_API_KEY`
- `MIDTRANS_IS_PRODUCTION` (set `false` for Sandbox)
- `MIDTRANS_SERVER_KEY`
- `MIDTRANS_CLIENT_KEY`
- `MIDTRANS_SIGNATURE_SECRET_KEY`
- `ADMIN_ALLOWED_EMAILS`
- `ADMIN_SESSION_SECRET`
- `NEXT_PUBLIC_SITE_URL` (public base URL used to build password-reset links)

Note: `/admin` authentication fails closed with HTTP 503 if `ADMIN_ALLOWED_EMAILS` or `ADMIN_SESSION_SECRET` is unset.

### 4. Run Dev Server & Quality Gates
```bash
npm run dev
```

Verify all 4 CLI quality gates:
```bash
npm run test:guardrails
npx tsc --noEmit
npx eslint app components lib types
npm run build
```

## Demo Access

- Instant Demo (`/demo`): Launch directly as Homeowner or Verified Technician without email OTP, switch roles anytime via the top-right Demo drawer, jump to specific lifecycle stages, or reset pilot data.
- Real Mode vs. Demo Mode scheduling: Authenticated real accounts enforce the 30-minute WIB past-slot cutoff (hiding passed Today slots and returning `409 SLOT_PASSED` on late submits). Unauthenticated Demo Mode keeps Today slots open so evaluators can test the booking flow at any hour.
- Payments: All QRIS and Bank VA checkouts run on Midtrans Core API v2 Sandbox with no real money movement.
- Admin Console (`/admin`): Accessed directly by URL (omitted from consumer navigation). Requires a Supabase Auth email+password account listed in `ADMIN_ALLOWED_EMAILS` on the deployment environment.

## Development Progress (Semifinal 30 Nov 2026 to Final 18 Dec 2026)

Per the official STACK 2026 Final Day Pocket Book, Final Day (19 Dec 2026) is an offline pitching-only session without a live Build Session.

| Area | Semifinal (30 Nov 2026) | Final Submission (18 Dec 2026) |
| :--- | :--- | :--- |
| Booking & Escrow State Machine | 11-state booking lifecycle | 14-state `BookingStatus` + 7-state `EscrowStatus` |
| Automated Server Guardrails | 14/14 passing | 126/126 passing |
| Pilot Supply & Coverage | 6 pilot pros, 12 slots (Kukusan, Depok) | 24 pilot pros, 48 initial slots across 7 cities |
| Admin & Mediation | No `/admin` console | Stateless `/admin` Email+Password auth, live `Ongoing Orders` KPI + `Orders & History` tab per category, full partner document & certification gallery, and 3-channel JSONB dispute chat |
| Partner Onboarding & Language | Single-page form, English only | 4-Step Individual Partner wizard (KTP, Selfie+KTP, SKCK/Domicile, KK, Cert/Training, Work Tools, Portfolio, Payout) + bilingual EN/ID switcher (`en` default) across UI and Handy AI |
| Online Tech Consultant | Concept only | End-to-end human-only Rp 15,000 consult + Rp 20,000 Stage 1 credit |
| Missed Safety Hazard Loop | Not implemented | 2-sided Missed Safety Hazard Flag (homeowner override + tech flag) |
| Scheduling | Fixed Today slots | Weekly template + 7-day WIB overrides + Real vs. Demo 30-min cutoff |
| Handy AI Pre-Triage & Runtime | Basic Q&A | 3-Zero Rule + 3-layer guardrail + one-tap `112` / `113` / `PLN 123` links + uniform `4.5s` AI model timeout |
| Hazard Threshold | Hand-picked provisional value, no benchmark | `τ* = 0.60` from a 29-photo cost-sensitive benchmark (recall 100%, total cost 4 → 1 vs the old setting) |
| Pricing Evidence | Assumed prices | Survey of 22 prospective users with Van Westendorp analysis |

## Simulated Data & Known Limitations

- Small, partly simulated hazard benchmark: `τ* = 0.60` comes from 29 photos. 26 are team photos, some edited with Gemini to simulate a hazard; 1 (`plumbing_h_1`) is fully synthetic; 2 are from Pexels. 20 of 29 calls ran on the fallback model `gemini-3.1-flash-lite`, not `gemini-3.5-flash`. The threshold should be recalibrated on real field photos before scale-up. The repo stores compressed, metadata-stripped copies (1024 px), while the cached predictions came from the originals.
- Small survey: pricing evidence rests on 22 respondents and is a pilot signal, not a market study.
- Synthetic pilot seed & Dynamic KTP Specimen: The 25 profiles, 24 pilot technicians, and 48 initial slots across 7 cities (Depok 6, Bandung 6, South Jakarta 2, Tangerang 2, Bekasi 2, Bogor 3, Cianjur 3), along with demo avatars, are labeled synthetic data created for hackathon demonstration. In `/admin`, pilot/demo profiles render a deterministic `DynamicKtpSpecimenCard` marked `SPECIMEN • DEMO ONLY`, while real technicians signing up through `/signup` and `/api/auth/upload-ktp` render their actual uploaded KTP image. No real person's identity or NIK is stored in the demo seed.
- Sandbox payments: Midtrans runs on Core API v2 Sandbox; no real funds are debited or disbursed.
- Local-only UI controls: Technician Online/Offline toggle, Profile / Payout Accounts / Preferences edits in `ProfileModals`, `NotificationCenter` read state, re-consent in `/profile`, `privacyHideAddress` toggle in `LocationPickerModal`, and in-memory sample records in `adminDemoStore.ts` are local UI state and are not persisted to PostgreSQL.
- Polling instead of WebSockets: Live updates use `lib/useLiveSync.ts` silent polling with visibility refresh and max 30s backoff rather than Supabase Realtime or WebSockets.
- In-memory rate limiting: `lib/rateLimit.ts` stores counters in process memory per serverless instance and resets on cold starts. Moving to a distributed store such as Upstash Redis is planned for multi-instance production.
- Zero new SQL migrations in the final iteration: Admin mediation messages, support chat threads, and consultation metadata are merged into existing JSONB columns and Supabase Auth `user_metadata` using read-modify-write updates without a row version column. Slot uniqueness across concurrent instances and including `DISPUTED` and `UNDER_CS_REVIEW` in `idx_bookings_active_slot` are enforced at the application layer until the next schema migration.
- Ledger-only sandbox cancellations and refunds: Cancelling an unpaid booking or refunding an escrow dispute updates ToolMate's database ledger and does not call live Midtrans `/cancel` or `/refund` endpoints yet.
- 48-hour auto-release cron roadmap: Completion writes the `auto_release_at` timestamp, while the scheduled background job that auto-releases funds after 48 hours is planned post-hackathon.
- Query pagination limits: Consultation queue and admin transaction lookups currently scan tables without cursor pagination, which hits Supabase's 1,000-row default cap at higher volume and will be paginated in production.
- Shared demo pilot state: Demo Mode visitors share the same pilot records in the live sandbox; per-session isolated demo sandboxes are planned on the roadmap.
- Post-hackathon hardening roadmap: Adding `ON DELETE CASCADE` and conflict handling to the `public.profiles` trigger, an Admin CRUD UI for staff accounts, and a dedicated Admin Login Audit Log table are planned for Q1 2027.
- Online Tech Consultant automation roadmap: Automatic 15-minute queue SLA expiration, automatic Rp 15,000 refunds, and separate consultant payout disbursement are not yet automated and are planned for post-hackathon hardening.

## Third-Party Resources & Material AI Assistance Disclosure

### Third-Party Libraries, APIs & Data Sources
- Frameworks and UI: Next.js, React, TypeScript, Tailwind CSS, `lucide-react`, Vitest.
- Backend and services: Supabase (PostgreSQL, PostGIS, Auth, Storage), Google Gemini API (`@google/genai`), Midtrans Core API v2 Sandbox, Resend.
- Mapping and routing: Leaflet, Esri/ArcGIS World Street Map tiles, OSRM public driving route API, OpenStreetMap Nominatim.
- Research references cited in product framing: BPS Statistik Perumahan (Aug 2026), BPS Ketenagakerjaan (Aug 2026), and UMN home-service trust study.
- Evaluation images (`eval/images/`, details in `eval/source.txt`): `plumbing_nh_3` by aamir dukanwala on Pexels and `electrical_nh_3` by Paul Seling on Pexels, used under the Pexels License. `plumbing_h_1` is a fully synthetic image generated with Google Gemini. The other 26 are the team's own photos.

### Material AI Assistance Disclosure
In accordance with STACK 2026 rules, we disclose three distinct uses of AI:
1. Runtime AI inside the product: Google Gemini API (`@google/genai`) powers advisory photo triage and the Handy AI pre-triage assistant, bounded by deterministic server rules in `lib/safetyRules.ts`.
2. AI-generated evaluation data: Google Gemini was used to edit some of the team's photos to simulate hazards and to generate one fully synthetic image (`plumbing_h_1`) for the 29-photo benchmark.
3. Development AI coding assistants: Google Antigravity, Claude Code, and Google Gemini were used during development for code scaffolding, UI iteration, refactoring, guardrail test drafting, and documentation review. Team Bibit Sawit designed the architecture, reviewed every change, and tested and verified the entire codebase.
