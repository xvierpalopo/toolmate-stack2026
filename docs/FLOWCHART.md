# ToolMate Architecture and User Flowcharts

Status: synced with the code after Batch 13C (104 of 104 automated guardrails in `tests/guardrails.test.ts`).

Bilingual preference: UI and Handy AI (`/api/triage`, `/api/handy-chat`) default to English (`en`) and support Bahasa Indonesia (`id`) via the `EN | ID` toggle on entry screens and `/profile` settings. Service names stay distinct in both languages: **Online Tech Consultant** / **Konsultan Teknis Online** (Rp 15,000) vs **On-Site Verified Pro** / **Teknisi Kunjungan Terverifikasi** (Rp 35,000).

ToolMate sells two different human services. Keep the names apart everywhere:

| Product | Price | Who | Purpose |
| --- | --- | --- | --- |
| Online Tech Consultant | Rp 15,000 | Skill-vetted human over chat | Remote advice for Low Risk issues. No AI inside the chat. |
| On-Site Verified Pro | Rp 35,000 inspection fee, then repair balance | Multi-Tier Skill-Vetted Pro who visits the home | Inspection, quote, repair. Mandatory for High Risk issues. |

The consult fee is credited 100% to the on-site inspection fee. Neither product is "the consultant" of the other.

## 0. Two-Layer Design (answers Judge 1)

| Layer | What it does | What it may never do |
| --- | --- | --- |
| AI Advisory Layer | Gemini produces category, local price range, observations and a non-blocking `hazard_score` from 0 to 100. Handy AI answers FAQs. | Lock slots, change a quote, move an escrow state, or approve a payment. |
| Deterministic Policy Engine | Server code decides the safety gate, slot locks, quote math and the escrow state machine. Same input always gives the same result. | Trust any price, status or credit flag sent by the client. |

The "Multi-Tier Skill-Vetted Pro" label (answers Judge 2) means three tiers: identity (KTP), competency (trade skill and portfolio review in `/admin`), and track record (handover reports and completion ratings). KTP proves identity only.

## 1. System Architecture and Security Boundaries

```mermaid
flowchart LR
    subgraph T1["Tier 1 - Client (Next.js App Router)"]
        C_HOME["/home, /scan, /diagnosis"]
        C_HANDY["Handy AI sheet and FAB"]
        C_BOOK["/technicians, /checkout, /bookings/*"]
        C_TECH["/tech/* technician console"]
        C_ADMIN["/admin console"]
    end

    subgraph T2["Tier 2 - API Route Handlers (server only)"]
        GUARDS["Boundary guards<br/>authGuard (Bearer or pilot scope)<br/>adminAuth (allowlist + HMAC cookie)<br/>rateLimit (in-memory)<br/>imageValidation (magic bytes)"]
        API_AI["/api/triage<br/>/api/handy-chat"]
        API_CONSULT["/api/online-consult<br/>/api/chat"]
        API_BOOK["/api/bookings<br/>/api/schedule<br/>/api/technicians"]
        API_PAY["/api/escrow<br/>/api/payments/midtrans/charge"]
        API_HOOK["/api/webhooks/midtrans"]
        API_ADMIN["/api/admin/*"]
    end

    subgraph T3["Tier 3 - External Services"]
        GEMINI["Gemini models<br/>4.5 s timeout per model"]
        MIDTRANS["Midtrans Core API v2 Sandbox"]
        OSRM["OSRM road ETA<br/>Haversine fallback"]
    end

    subgraph T4["Tier 4 - Supabase"]
        PG["Postgres + PostGIS<br/>bookings, escrow_transactions,<br/>service_requests, availability_slots"]
        STORE["Storage bucket issue-photos"]
    end

    C_HOME --> GUARDS
    C_HANDY --> GUARDS
    C_BOOK --> GUARDS
    C_TECH --> GUARDS
    C_ADMIN --> GUARDS
    GUARDS --> API_AI
    GUARDS --> API_CONSULT
    GUARDS --> API_BOOK
    GUARDS --> API_PAY
    GUARDS --> API_ADMIN
    API_AI --> GEMINI
    API_BOOK --> OSRM
    API_PAY --> MIDTRANS
    MIDTRANS -.->|"signed webhook"| API_HOOK
    API_AI --> PG
    API_CONSULT --> PG
    API_BOOK --> PG
    API_PAY --> PG
    API_HOOK --> PG
    API_ADMIN --> PG
    GUARDS --> STORE
```

Security boundaries (verified in code):
- **Server-only privilege.** Routes use the Supabase `service_role` client. The browser never gets it.
- **Demo Mode AuthZ Isolation.** A request with no `Authorization` header is Demo Mode. It may touch only the pilot account UUIDs in `lib/demoPilot.ts`. Any real-account resource needs a Bearer token and returns `401 AUTH_REQUIRED` otherwise. A malformed Bearer header is `401` too. Instant-pay style actions (for example `pay_inspection`) return `403 DEMO_ONLY_ACTION` for real accounts.
- **Admin boundary.** `/admin` needs an email on the allowlist and an HMAC-signed HttpOnly cookie (12 hour TTL). The allowlist is checked again on every request, so removing an email revokes access immediately.
- **Magic Bytes Upload Guard.** `validateImageBuffer` checks JPG, PNG or WebP signatures, not only the MIME header, with a 5 MB cap. Guardrail G93 covers all 6 upload endpoints.
- **Rate limits.** `429` with `Retry-After` on forgot-password, uploads, booking chat, demo reset, and Handy AI input bounds. The limiter is an in-memory `Map`, so it resets on restart and is per server instance.

## 2. Homeowner Flow, AI Safety Gate and Online Consult

### 2A. Scan-First triage, Handy AI and the safety gate

```mermaid
flowchart TD
    START(["Homeowner opens /home<br/>EN default or ID via toggle"]) --> SCAN["Primary path: /scan<br/>Photo + symptom chips + description + locale<br/>Target under 2 min"]
    START -->|"Secondary link"| HANDY_OPEN["Not sure yet? Ask Handy AI<br/>CustomEvent toolmate:open-handy-ai"]

    subgraph SG_HANDY["Handy AI - Zero Bypass & No-DIY-Steps Guard"]
        HANDY_OPEN --> H_RULE{"Layer 1: deterministic<br/>keyword screen<br/>before any LLM call"}
        H_RULE -->|"Hazard cue"| H_EMERG["Passive stabilization notice<br/>Active Emergency CTAs<br/>tel:112, tel:113, tel:123<br/>Prominent Scan CTA"]
        H_RULE -->|"FAQ or initial guidance"| H_LLM["Layer 2: LLM prompt rules<br/>3-Zero Rule + No-DIY-Steps Guard<br/>Only: possible causes, what NOT to do,<br/>and safe stabilization precautions<br/>Bilingual EN or ID"]
        H_LLM --> H_CTA["Layer 3: CTA sanitizer<br/>Only /scan is offered for repair intent<br/>Never a direct link to a technician<br/>or Online Tech Consultant"]
    end

    H_EMERG -->|"Mandatory safety check"| SCAN
    H_CTA -->|"Info only, not a safety clearance"| DONE_INFO(["Exit: info only"])
    H_CTA -->|"Needs repair or a human"| SCAN

    subgraph SG_AI["AI Advisory Layer - non-blocking"]
        AI_CALL["Gemini triage<br/>gemini-3.5-flash then fallback chain<br/>4500 ms per model"]
        AI_OUT["Advisory output<br/>category, price range,<br/>observations, hazard_score 0-100"]
        AI_LOCAL["Local deterministic<br/>keyword fallback<br/>on timeout or API error"]
        AI_CALL -->|"Success"| AI_OUT
        AI_CALL -->|"Timeout or error"| AI_LOCAL
    end

    subgraph SG_POLICY["Deterministic Policy Engine - server"]
        GATE{"resolveFinalHazardDecision<br/>Critical chip (15 patterns)<br/>OR keyword rule (24 rules)<br/>OR hazard_score at or above tau"}
    end

    SCAN --> AI_CALL
    AI_OUT --> GATE
    AI_LOCAL --> GATE

    GATE -->|"No: Low Risk"| DIAG_LOW["/diagnosis Low Risk<br/>Summary + price range + pre-visit brief"]
    GATE -->|"Yes: High Risk"| DIAG_HIGH["/diagnosis High Risk<br/>Stabilization steps + Active Emergency CTAs<br/>Online consult locked by server, HTTP 403"]

    DIAG_LOW -->|"One-way override: feels unsafe"| DIAG_HIGH
    DIAG_LOW -->|"Option 1"| GO_ONLINE(["Online Tech Consultant<br/>Rp 15,000 - see 2B"])
    DIAG_LOW -->|"Option 2"| GO_ONSITE(["On-Site Verified Pro<br/>Rp 35,000 - see section 3"])
    DIAG_HIGH -->|"On-Site only"| GO_ONSITE
```

Facts behind the diagram:
- **Timeout.** Each Gemini model gets 4500 ms (`4.5s`) in `/api/triage` and `/api/handy-chat`. Primary is `gemini-3.5-flash`. Fallbacks are `gemini-2.0-flash` and `gemini-3.1-flash-lite`. If all fail, the local keyword rules still run. There is no blanket High Risk lock on timeout.
- **Threshold.** `OPTIMAL_HAZARD_THRESHOLD = 60` (`tau* = 0.60`), calibrated by Farabi Azzam on a 29-photo set with `eval/run_eval.py`. Cost is flat at its minimum across `tau` 0.55 to 0.65 for both `w_FN = 10` and `w_FN = 5`. At 60: TP 12, FN 0, FP 1, TN 16. Full numbers live in `eval/eval_summary.md`.
- **Cost model.** `Total Cost(tau) = w_FP * FP(tau) + w_FN * FN(tau)` with `w_FP = 1` and `w_FN` of 5 and 10, tau swept from 10 to 90. A false negative can put a hazard into chat. A false positive only sends the user to On-Site.
- **Rule override.** If any deterministic rule fires, the result is High Risk with source `deterministic_rule_override`, whatever the AI score says.
- **Scan-First.** The under 2 minute figure is a product target. It is not enforced in code.

### 2B. Online Tech Consultant (Rp 15,000), human to human

```mermaid
flowchart TD
    C_START(["From /diagnosis Low Risk"]) --> INIT{"action init<br/>Server-verified request_id<br/>evaluateDeterministicSafety<br/>and stored triage not High Risk?"}
    INIT -->|"No"| BLOCK["HTTP 403<br/>CONSULT_BLOCKED_HIGH_RISK"]
    BLOCK --> ONSITE_FULL(["On-Site Verified Pro<br/>Stage 1: Rp 35,000"])
    INIT -->|"Yes"| SANITIZE["Client JSON sanitized<br/>online_consult, consult_credit_idr,<br/>credit_redeemed, credit_reserved_booking_id<br/>are dropped"]
    SANITIZE --> AVAIL{"Any verified pro with<br/>accepts_online_consult ON?"}
    AVAIL -->|"None"| NO_PRO["No consultant available<br/>User is not charged"]
    NO_PRO --> ONSITE_FULL
    AVAIL -->|"Available"| CHARGE["Midtrans Sandbox charge<br/>Amount fixed on server: Rp 15,000<br/>Order prefix TM-CONS-"]
    CHARGE --> PEND["PENDING_PAYMENT"]
    PEND -->|"Webhook SHA-512 verified"| WAIT["WAITING_TECH<br/>payment_status = PAID"]

    subgraph SG_QUEUE["Open queue (verified pros only)"]
        WAIT --> TECH_ACT{"Technician action"}
        TECH_ACT -->|"skip"| SKIP["Tech ID added to declined_by<br/>Request stays open"]
        SKIP --> WAIT
        TECH_ACT -->|"accept"| ACC_CHK{"payment_status PAID<br/>and trade_category matches<br/>technician?"}
        ACC_CHK -->|"No"| ACC_ERR["409 CONSULT_NOT_PAID<br/>or 403 category mismatch"]
        ACC_CHK -->|"Yes"| RACE{"Conditional JSONB update<br/>status still WAITING_TECH?"}
        RACE -->|"No"| ERR409["409 CONSULT_ALREADY_TAKEN"]
        RACE -->|"Yes"| ACTIVE["ACTIVE<br/>technician assigned"]
    end

    ACTIVE --> CHAT["/api/chat mode online_consult<br/>Ownership check + PAID required<br/>Human to human only, 0 AI replies"]
    CHAT --> EXIT{"3 exits"}
    EXIT -->|"Exit 1: solved"| DIY["COMPLETED_DIY<br/>END: resolved remotely"]
    EXIT -->|"Exit 2: tech flags hazard"| HAZ["HAZARD_FLAGGED<br/>Chat read-only, red banner<br/>Logged in /admin as AI false negative<br/>Credit stays intact"]
    EXIT -->|"Exit 3: book On-Site"| ESC["ESCALATED<br/>Job brief carried forward"]
    HAZ --> CREDIT
    ESC --> CREDIT

    subgraph SG_CREDIT["Credit: Rp 15,000 to On-Site"]
        CREDIT{"isConsultCreditEligible<br/>PAID, not redeemed,<br/>reservation free or same booking"}
        CREDIT -->|"Yes"| RESERVE["credit_reserved_booking_id set<br/>Stage 1 = Rp 35,000 - Rp 15,000 = Rp 20,000<br/>Stage 2 = total_quote - Rp 35,000"]
        RESERVE --> REDEEM["credit_redeemed = true<br/>when Stage 1 settles"]
    end

    REDEEM --> ONSITE_CRED(["On-Site Verified Pro<br/>Stage 1: Rp 20,000"])
```

Facts behind the diagram:
- **Human to human.** Once the session is `ACTIVE`, `/api/chat` has no AI reply path for `online_consult`.
- **Anti double redemption.** `credit_reserved_booking_id` ties the credit to one booking. A second booking cannot use it unless the first reservation is released or its booking is gone.
- **Price integrity.** Rp 15,000, Stage 1 and Stage 2 are computed on the server. The client never sends an amount that counts.
- **Not automated yet.** The 15 minute queue expiry, automatic Rp 15,000 refund and a separate payout for consult sessions are roadmap items.

## 3. On-Site Verified Pro: Booking and 2-Stage Escrow

### 3A. Discovery, checkout, payment and webhook

```mermaid
flowchart TD
    S_FULL(["From 2A: Stage 1 Rp 35,000"]) --> DISCOVER
    S_CRED(["From 2B: Stage 1 Rp 20,000"]) --> DISCOVER

    subgraph SG_DISC["Discovery and 7-day WIB schedule"]
        DISCOVER["GET /api/technicians<br/>Only is_verified = true<br/>PostGIS distance + radius 5/10/15/25 km<br/>OSRM ETA, Haversine fallback"]
        DISCOVER --> SLOT["Pick pro and 2-hour WIB slot"]
        SLOT --> MODE{"Bearer JWT?"}
        MODE -->|"Real Mode"| REAL["Hide Today slots within 30 min of start<br/>Late submit: 409 SLOT_PASSED"]
        MODE -->|"Demo Mode"| DEMO["Today slots stay open<br/>Pilot accounts only"]
    end

    REAL --> LOCK
    DEMO --> LOCK

    subgraph SG_LOCK["3-Layer Anti Double-Booking"]
        LOCK["1. idempotency_key, retry-safe<br/>2. 15-min SLA + 30-min travel buffer<br/>kept when templates or day overrides are saved<br/>3. Partial unique index idx_bookings_active_slot"]
    end

    LOCK --> BOOKED["Booking created: WAITING_TECH<br/>Stage 1 escrow: PENDING<br/>full_address stored, masked from technician"]
    BOOKED --> PAY1["POST /api/payments/midtrans/charge<br/>Amount computed on server<br/>QRIS or VA: BCA, MANDIRI, BNI, BRI"]
    PAY1 -->|"Cancel before paid"| CANCEL(["CANCELLED<br/>409 if already paid"])

    subgraph SG_HOOK["Midtrans Webhook Hardening"]
        HOOK_SIG{"SHA-512 signature<br/>timingSafeEqual valid?"}
        HOOK_SIG -->|"No"| H403["403 INVALID_SIGNATURE"]
        HOOK_SIG -->|"Yes"| HOOK_FIND{"order_id found?<br/>tx row or webhook_event_log fallback"}
        HOOK_FIND -->|"No"| H200["200 ignored"]
        HOOK_FIND -->|"Yes"| HOOK_AMT{"gross_amount equals<br/>stored tx.amount?"}
        HOOK_AMT -->|"No"| ANOM["Anomaly logged<br/>escrow not settled"]
        HOOK_AMT -->|"Yes"| HOOK_REV{"EXPIRED tx on CANCELLED<br/>or REFUNDED booking?"}
        HOOK_REV -->|"Yes"| BLOCKREV["Revive blocked"]
        HOOK_REV -->|"No"| SETTLE["Stage 1 HELD_IN_ESCROW"]
    end

    PAY1 -->|"Signed webhook"| HOOK_SIG
    SETTLE --> ACCEPT_GATE

    ACCEPT_GATE{"Technician accept<br/>INSPECTION_FEE is<br/>HELD_IN_ESCROW or PAID_OUT?"}
    ACCEPT_GATE -->|"No"| UNPAID["409 INSPECTION_UNPAID<br/>full_address stays masked (UU PDP)"]
    ACCEPT_GATE -->|"Yes, within 15 min"| ACCEPTED(["ACCEPTED<br/>Address unmasked for technician<br/>Slot + 30-min buffer locked"])
    ACCEPT_GATE -->|"Decline or SLA expired"| REBOOK(["REBOOK_REQUIRED<br/>Stage 1 stays safe<br/>1-tap rebook to backup pro"])
```

### 3B. Booking state machine, quote math and handover report

```mermaid
stateDiagram-v2
    [*] --> WAITING_TECH: booking created
    WAITING_TECH --> ACCEPTED: accept, Stage 1 paid
    WAITING_TECH --> REBOOK_REQUIRED: decline or 15 min SLA expiry
    REBOOK_REQUIRED --> WAITING_TECH: rebook
    WAITING_TECH --> CANCELLED: cancel_unpaid or Stage 1 refunded
    ACCEPTED --> QUOTE_SENT: submit_quote
    QUOTE_SENT --> IN_PROGRESS: approve_quote, Stage 2 held
    QUOTE_SENT --> DECLINED_PENDING_REPORT: decline_quote
    DECLINED_PENDING_REPORT --> HANDOVER_REVIEW: submit_handover_report
    HANDOVER_REVIEW --> HANDOVER_COMPLETED: confirm_handover
    IN_PROGRESS --> PENDING_CONFIRMATION: completion photo uploaded
    PENDING_CONFIRMATION --> COMPLETED: homeowner confirms or 48h timestamp
    QUOTE_SENT --> DISPUTED: report_issue
    HANDOVER_REVIEW --> DISPUTED: report_issue
    PENDING_CONFIRMATION --> DISPUTED: report_issue
    DISPUTED --> UNDER_CS_REVIEW: escalate_cs
    DISPUTED --> QUOTE_SENT: withdraw, origin quote
    DISPUTED --> HANDOVER_REVIEW: withdraw, origin handover
    DISPUTED --> PENDING_CONFIRMATION: withdraw, origin completion
    DISPUTED --> REFUNDED: accept_refund or admin refund
    UNDER_CS_REVIEW --> REFUNDED: admin refund
    UNDER_CS_REVIEW --> COMPLETED: admin release, origin completion
    UNDER_CS_REVIEW --> HANDOVER_COMPLETED: admin release, other origin
    COMPLETED --> [*]
    HANDOVER_COMPLETED --> [*]
    REFUNDED --> [*]
    CANCELLED --> [*]
```

Escrow statuses (`EscrowStatus`): `PENDING`, `HELD_IN_ESCROW`, `PAID_OUT`, `REFUNDED`, `DISPUTED`, `EXPIRED`, `FAILED`. Stages: `INSPECTION_FEE` and `REPAIR_BALANCE`.

| Booking status | Stage 1 (Rp 35,000 or Rp 20,000 with credit) | Stage 2 (repair balance) |
| --- | --- | --- |
| `WAITING_TECH`, `REBOOK_REQUIRED` | `PENDING` then `HELD_IN_ESCROW` | none |
| `ACCEPTED`, `QUOTE_SENT` | `HELD_IN_ESCROW` | none |
| `IN_PROGRESS`, `PENDING_CONFIRMATION` | `HELD_IN_ESCROW` | `HELD_IN_ESCROW` |
| `COMPLETED` | `PAID_OUT` | `PAID_OUT` |
| `DECLINED_PENDING_REPORT`, `HANDOVER_REVIEW` | `HELD_IN_ESCROW` | none |
| `HANDOVER_COMPLETED` | `PAID_OUT` | none |
| `DISPUTED`, `UNDER_CS_REVIEW` | `DISPUTED` | `DISPUTED` if paid |
| `REFUNDED`, `CANCELLED` | `REFUNDED` (ledger only) | `REFUNDED` (ledger only) |

Server rules that the diagrams rely on:
- **Server-Validated Quote.** The server rounds each amount with `Math.round` first, then rejects `<= 0`. Limits: 30 items, Rp 50,000,000 per item, Rp 100,000,000 total. `remaining_amount = total_quote - 35,000`, even when Stage 1 was Rp 20,000 because of credit.
- **Verified Handover Report.** To release Rp 35,000 after a declined quote, the technician must send 1 fault photo, a root cause of at least 10 characters and a parts list. Otherwise `400 INCOMPLETE_HANDOVER_REPORT`. The homeowner then confirms, and the fee moves to `PAID_OUT`.
- **Dispute freeze.** After payout, disputes are blocked with `409`.
- **Money state.** Escrow is a database ledger plus Midtrans Sandbox. No real funds move.

## 4. Technician Verification, 3-Channel Mediation and Admin Console

```mermaid
flowchart TD
    subgraph SG_REAL["Real signup (4-Step Individual Partner Wizard)"]
        R1["/signup Step 1: Profile & Trade<br/>Step 2: KTP + Selfie + SKCK/Domicile + KK<br/>Step 3: Optional Cert/Training + Work Tools + Portfolio<br/>Step 4: Payout Bank (BCA preferred) + Passbook"] --> R2["POST /api/auth/upload-ktp<br/>doc_type whitelist: ktp, selfie_ktp, domicile,<br/>skck, kk, work_tools, portfolio_rating,<br/>bank_book, certification<br/>Rate limited (18/10m), 5 MB, magic bytes"]
        R2 --> R3["service_role upload<br/>issue-photos / ktp-verification /"]
        R3 --> R4["Profile + verification_profile JSONB<br/>status PENDING_REVIEW<br/>Under Verification banner in /profile"]
    end

    subgraph SG_PILOT["Pilot demo specimens"]
        P1["Seeded pilot technicians<br/>24 across 7 cities, synthetic data"] --> P2["DynamicKtpSpecimenCard +<br/>DynamicCertSpecimenCard<br/>SPECIMEN DEMO ONLY"]
    end

    R4 --> ADMIN_GATE
    P2 --> ADMIN_GATE

    ADMIN_GATE{"/admin access<br/>Email on allowlist<br/>HMAC HttpOnly cookie valid<br/>allowlist rechecked each request?"}
    ADMIN_GATE -->|"No"| A401["401 ADMIN_UNAUTHORIZED"]
    ADMIN_GATE -->|"Yes"| REVIEW["/api/admin/technicians<br/>Full document & certification gallery<br/>object-contain + zoom lightbox<br/>training opt-in & payout check"]
    ADMIN_GATE -->|"Yes"| ORDERS["/api/admin/orders<br/>Ongoing Orders KPI + Orders & History tab<br/>Online Consult + On-Site Pro<br/>Filter by status, category & service"]
    REVIEW -->|"approve"| VERIFIED["is_verified = true<br/>Appears in public directory"]
    REVIEW -->|"reject or revoke<br/>reason at least 5 chars"| HIDDEN["Hidden from directory"]

    VERIFIED --> DIR["GET /api/technicians<br/>Only is_verified = true<br/>verification_profile whitelisted<br/>All document URLs & payout details stripped"]

    subgraph SG_MED["3-Channel chat privacy"]
        D0["Dispute opened<br/>DISPUTED or UNDER_CS_REVIEW"] --> CH_ORDER["order<br/>Homeowner and technician<br/>Admin read-only"]
        D0 --> CH_H["support_homeowner<br/>Technician gets 403"]
        D0 --> CH_T["support_technician<br/>Homeowner gets 403"]
        CH_ORDER --> RES
        CH_H --> RES
        CH_T --> RES
        RES{"Admin resolution<br/>only in DISPUTED or UNDER_CS_REVIEW"}
        RES -->|"refund_to_homeowner"| R_REF(["REFUNDED"])
        RES -->|"release_to_technician"| R_REL(["COMPLETED or HANDOVER_COMPLETED"])
        RES -->|"repeat attempt"| R_409["409 ALREADY_RESOLVED"]
    end

    ADMIN_GATE -->|"Yes"| D0
```

Facts behind the diagram:
- **Multi-Tier Skill-Vetted Pro.** Tier 1 identity (KTP, legal identity only), tier 2 competency (admin review of trade skill and portfolio), tier 3 track record (handover reports and ratings). Reject and revoke need a written reason of at least 5 characters.
- **Pilot data.** The 24 pilot technicians use synthetic data. `DynamicKtpSpecimenCard` draws a labelled specimen, not a real KTP.
- **Directory hygiene.** The query filters `is_verified = true`, and the response exposes a whitelisted `verification_profile`.
- **Chat isolation.** Messages live in `bookings.issue_report.order_chat[]`. Each message has a channel. Viewers only get the channels their role may read.

## 5. Honest Limits (simulation and roadmap)

| Area | Current state |
| --- | --- |
| Payments | Midtrans Core API v2 Sandbox. Cancel and refund change the ledger only. No real money moves. |
| 48h auto release | `auto_release_at` is stored as a timestamp. No cron job executes it yet. |
| Rate limiter | In-memory `Map` in `lib/rateLimit.ts`. It resets on restart and is not shared across instances. |
| Consult queue SLA | The 15 minute expiry, automatic Rp 15,000 refund and consult payout are not automated. |
| `tau* = 0.60` | Calibrated on 29 photos only (12 hazard, 17 non-hazard): 26 team photos, some with Gemini-edited hazard simulation, 1 fully synthetic and 2 from Pexels. 20 of 29 calls fell back to `gemini-3.1-flash-lite`. Recalibrate on real field photos before scaling. |
| Scan target | The under 2 minute goal is a UX target, not enforced. |
| KTP storage | `supabase/storage.sql` makes `issue-photos` public-read. Hiding the `ktp-verification/` prefix from public listing is not defined in the repo SQL. Apply and check it in the Supabase project before real signups. |
| Pilot data | The seeded technicians and reviews are synthetic and labelled as such. |

Automated guardrails: 104 of 104 pass (`tests/guardrails.test.ts`, last case G104).
