# ToolMate Architecture & User Flowcharts

This document maps ToolMate's three core flows: safety-gated triage routing, human-only Online Tech Consultant sessions, and the On-Site Multi-Tier Skill-Vetted Pro 2-stage escrow lifecycle.

## 1. Flowchart 1 — Main User Flow & Safety-Gated Routing

```mermaid
flowchart TD
    START(["START: Homeowner opens /home"]) --> MAIN_SCAN["Primary Entry: Scan Issue (/scan)<br/>Photo + Symptom Chips + Description"]
    START -->|"Optional secondary link"| OPT_AI["Not sure yet? Ask Handy AI<br/>3-Zero Rule: Zero-Tool, Zero-Disassembly, Zero-Hazard<br/>(External observation &amp; app FAQ only)"]

    subgraph SG_HANDY["Pre-Triage Guardrail (Handy AI — No Direct Bypass to Technicians)"]
        OPT_AI --> CHAT_RULE{"Deterministic Keyword<br/>Hazard Screen<br/>(safetyRules.ts — 24 patterns)"}
        CHAT_RULE -->|"Hazard cue detected"| CHAT_EMERG["Passive Stabilization Notice<br/>+ Emergency Call CTA (112 / 113 / PLN 123)<br/>+ Prominent Scan CTA"]
        CHAT_RULE -->|"App FAQ or minor<br/>external check"| CHAT_LLM["Handy AI Response (3-4 sentences)<br/>No disassembly steps; never claims 100% safe<br/>Turn 1-2: soft CTA | Turn 3+: prominent CTA"]
    end

    CHAT_EMERG -->|"Mandatory safety check"| MAIN_SCAN
    CHAT_LLM -->|"Info only / resolved externally"| DONE_INFO(["Exit: Info Only<br/>(Not a safety clearance)"])
    CHAT_LLM -->|"Needs repair, diagnosis,<br/>or human technician"| MAIN_SCAN

    subgraph SG_AI["1. AI Advisory Layer (Non-Blocking — Read-Only Signals)"]
        AI_TRIAGE["Gemini Multimodal Triage<br/>gemini-3.5-flash + fallback chain<br/>(4.5s timeout per model)"]
        AI_SIGNAL["Structured Advisory Output<br/>Category, local price range,<br/>observations &amp; hazard_score (0-100)"]
        AI_FALLBACK["Local Deterministic<br/>Keyword Fallback<br/>(Triggered on timeout / API error)"]
        AI_TRIAGE -->|"Success"| AI_SIGNAL
        AI_TRIAGE -->|"Timeout (4.5s/model) or error"| AI_FALLBACK
    end

    subgraph SG_POLICY["2. Deterministic Policy Engine (Server-Enforced)"]
        POLICY_GATE{"Critical symptom chip (15 rules)<br/>OR keyword hazard rule (24 rules)<br/>OR hazard_score &gt;= tau*?"}
    end

    MAIN_SCAN --> AI_TRIAGE
    AI_SIGNAL -->|"Advisory payload"| POLICY_GATE
    AI_FALLBACK -->|"Fallback payload"| POLICY_GATE

    POLICY_GATE -->|"No (Low Risk)"| DIAG_LOW["/diagnosis — Low Risk<br/>Issue summary + local price range<br/>(Micro-disclaimer + pre-visit brief)"]
    POLICY_GATE -->|"Yes (High Risk)<br/>Electrical, gas, or water near outlet"| DIAG_HIGH["/diagnosis — High Risk<br/>Immediate stabilization steps<br/>+ Active Emergency CTA (112 / 113 / PLN 123)<br/>Online Consult LOCKED by server (HTTP 403)"]

    DIAG_LOW -->|"One-way homeowner override:<br/>Feels unsafe / sparks / gas"| DIAG_HIGH
    DIAG_LOW -->|"Option 1"| GO_ONLINE(["Online Tech Consultant<br/>Rp 15,000 — Skill-Vetted Human<br/>Continue to Flowchart 2"])
    DIAG_LOW -->|"Option 2"| GO_ONSITE(["On-Site Skill-Vetted Pro<br/>Rp 35,000 — 2-Stage Escrow<br/>Continue to Flowchart 3"])

    DIAG_HIGH -->|"Mandatory On-Site<br/>(Downgrade blocked)"| GO_ONSITE
```

Key Engineering & Safety Guarantees (Section 1):
- **Strict Separation of AI vs. Core Business Logic:** The AI Advisory Layer only produces non-blocking signals (category, observations, local price range estimate, and numeric `hazard_score` on a 0–100 scale). It never locks booking slots, recalculates quotes, mutates escrow states, or blocks checkout directly.
- **Accurate Timeout Behavior:** Each model call in the Gemini chain uses a 4.5s timeout (4500 ms). On timeout or API error, triage degrades gracefully to the local deterministic keyword fallback rather than forcing a blanket High-Risk lock—keeping Low-Risk demos reliable while still blocking known hazard patterns.
- **Cost-Sensitive Threshold Calibration ($\tau^*$):** The threshold $\tau^*$ (currently 35 pending final 45-photo calibration) minimizes asymmetric safety cost:
  $$\text{Total Cost}(\tau) = w_{\text{FP}} \cdot \text{FP}(\tau) + w_{\text{FN}} \cdot \text{FN}(\tau), \quad w_{\text{FN}} \gg w_{\text{FP}}$$
  (Evaluated with $w_{\text{FN}} = 5$ and $w_{\text{FN}} = 10$ against $w_{\text{FP}} = 1$ in `eval/run_eval.py`.) A False Negative risks physical harm by allowing a hazardous issue into online chat; a False Positive creates manageable booking friction by routing a minor issue to On-Site (Rp 35,000).
- **Zero Bypass & Active Emergency Escape Hatch:** Handy AI shares the same deterministic keyword rules (`DESCRIPTION_HAZARD_RULES`) read-only, exits strictly as Info Only (not a safety clearance), and cannot route users directly to a human technician without `/scan`. High-Risk detections surface one-tap `tel:` links for 112 (Emergency), 113 (Fire Dept), and PLN 123 (Electricity).

## 2. Flowchart 2 — Online Tech Consultant Flow

```mermaid
flowchart TD
    C_START(["START: From Flowchart 1<br/>/diagnosis — Low Risk"]) --> SERVER_GUARD{"Server-Side Safety Check<br/>is_hazard === false?"}
    SERVER_GUARD -->|"No (High Risk)"| BLOCK_403["Blocked by Server (HTTP 403)<br/>Online Consult Locked"]
    BLOCK_403 -->|"Mandatory On-Site"| TO_ONSITE_FULL(["Continue to Flowchart 3<br/>On-Site Stage 1: Rp 35,000"])

    SERVER_GUARD -->|"Yes (Low Risk)"| CHECK_AVAIL{"Pre-Payment Check:<br/>Any Skill-Vetted Pro<br/>accepts_online_consult = ON?"}
    CHECK_AVAIL -->|"None available"| NO_PRO["No Online Consultant Available<br/>(User is NOT charged)"]
    NO_PRO --> TO_ONSITE_FULL

    CHECK_AVAIL -->|"Available"| CREATE_PAY["Midtrans Core API v2 Sandbox<br/>Amount locked server-side: Rp 15,000<br/>Order prefix: TM-CONS-...<br/>(Dynamic QRIS or Bank VA)"]
    CREATE_PAY --> ST_PEND["Status: PENDING_PAYMENT<br/>Awaiting settlement"]
    ST_PEND -->|"Webhook SHA-512 verified"| ST_WAIT["Status: WAITING_TECH<br/>payment_status = PAID"]

    subgraph SG_QUEUE["Open Queue / Broadcast Dispatch (Verified Pros Only)"]
        ST_WAIT --> BROADCAST["Broadcast to Online Consult Tab<br/>(/tech/jobs — matching trade category)"]
        BROADCAST --> TECH_ACT{"Technician Action"}
        TECH_ACT -->|"Skip"| SKIP["Append tech ID to declined_by[]<br/>Request stays open for other pros"]
        SKIP --> BROADCAST
        TECH_ACT -->|"Accept (race-safe)"| RACE{"Already claimed by<br/>another technician?"}
        RACE -->|"Yes"| ERR_409["Return HTTP 409 Conflict<br/>Refresh queue"]
        RACE -->|"No"| CLAIM_OK["Assign technician_id<br/>&amp; technician_name"]
    end

    CLAIM_OK --> ST_ACTIVE["Status: ACTIVE<br/>100% Human-to-Human Live Chat<br/>(0 AI auto-reply | Handy FAB hidden | 3.5s live sync)"]

    ST_ACTIVE --> EXIT{"3 Explicit Exit Doors"}

    EXIT -->|"Exit 1: Homeowner<br/>Problem Solved (DIY)"| ST_DIY["Status: COMPLETED_DIY<br/>Submit DIY rating"]
    ST_DIY --> END_DIY(["END: Issue Resolved<br/>Remotely (Rp 15,000)"])

    EXIT -->|"Exit 2: Technician<br/>Flags Safety Hazard"| ST_HAZ["Status: HAZARD_FLAGGED<br/>Select 1 of 4 hazard categories<br/>+ stabilization note"]
    ST_HAZ --> HAZ_EFFECT["Chat becomes read-only<br/>Red emergency banner shown to homeowner<br/>Logged in /admin as AI False Negative Flag<br/>(Rp 15,000 credit stays INTACT)"]
    HAZ_EFFECT -->|"Proceed to On-Site"| CREDIT_CHECK

    EXIT -->|"Exit 3: Homeowner<br/>Book On-Site Tech"| ST_ESC["Status: ESCALATED<br/>Carry forward original Job Brief<br/>&amp; consultation context"]
    ST_ESC --> CREDIT_CHECK

    subgraph SG_CREDIT["Server-Validated Credit Redemption"]
        CREDIT_CHECK{"payment_status = PAID<br/>AND !credit_redeemed?"}
        CREDIT_CHECK -->|"Yes"| APPLY_CREDIT["Stage 1 Inspection Fee:<br/>Rp 35,000 - Rp 15,000 = Rp 20,000<br/>Stage 2 Repair Balance:<br/>total_quote - Rp 35,000 (unchanged)<br/>Mark credit_redeemed = true on settlement"]
    end

    APPLY_CREDIT --> TO_ONSITE_CRED(["Continue to Flowchart 3<br/>On-Site Stage 1: Rp 20,000<br/>(Effective consult fee: Rp 0)"])
```

Key Product & Engineering Guarantees (Section 2):
- **100% Human-to-Human Consultation:** Once a session enters `ACTIVE`, all AI auto-replies and fallback personas are completely removed from `/api/chat`, and the AI assistant button is hidden inside the consultation drawer. Sync runs via `useLiveSync` silent polling (3.5s).
- **Server-Side Safety & Price Integrity:** The HTTP 403 High-Risk lock, Rp 15,000 charge amount (`TM-CONS-...`), race-safe technician claim (HTTP 409), and `-Rp 15,000` on-site credit validation are all enforced strictly on the server—never trusted from the client.
- **Why Creditable Rp 15,000 (Instead of Free):** Offering free subsidized consultations risks spam, abuse, and unsustainable unit economics. Crediting 100% of the Rp 15,000 fee into the Rp 35,000 on-site inspection fee makes remote consultation effectively free when escalating to a repair, while fairly compensating technicians when the problem is resolved remotely.
- **Why Open Queue / Broadcast (Instead of Picking 1 Technician):** Unlike on-site visits (bound by travel radius and 2-hour slots), field technicians are often mid-job with tools in hand. Broadcasting to all eligible verified pros who toggled `accepts_online_consult = ON` reduces wait times and prevents ghosting.
- **Human-in-the-Loop Hazard Feedback Loop:** If a technician catches a danger missed by initial triage (Exit 2), the session locks to `HAZARD_FLAGGED`, alerts the homeowner with stabilization steps, preserves their Rp 15,000 credit, and surfaces in `/admin` as an AI False Negative Flag for future threshold review.
- **Known Limitations (Current Prototype / Roadmap):** Automatic 15-minute queue expiration SLA, automatic Rp 15,000 refund, and separate payout disbursement specifically for Online Tech Consultant sessions are not yet automated and are planned for post-hackathon production hardening.

## 3. Flowchart 3 — On-Site Skill-Vetted Pro & 2-Stage Escrow Flow

```mermaid
flowchart TD
    O_START_FULL(["START: From Flowchart 1<br/>Stage 1 Fee: Rp 35,000"]) --> DISCOVER
    O_START_CRED(["START: From Flowchart 2<br/>Stage 1 Fee: Rp 20,000<br/>(-Rp 15,000 consult credit applied)"]) --> DISCOVER

    subgraph SG_DISCOVER["1. Spatial Discovery & 7-Day WIB Scheduling (/technicians)"]
        DISCOVER["PostGIS ST_Distance + Radius Filter<br/>(5 / 10 / 15 / 25 km) + OSRM Road ETA<br/>(Haversine fallback on timeout)"]
        DISCOVER --> PICK_SLOT["Pick Multi-Tier Skill-Vetted Pro<br/>&amp; 2-Hour WIB Slot (7-Day Strip)"]
        PICK_SLOT --> MODE_CHK{"Real Mode (Bearer JWT)<br/>or Demo Mode?"}
        MODE_CHK -->|"Real Mode"| REAL_CUT["Hide Today slots &lt;= 30 min before start<br/>Auto-advance to nearest open day<br/>Server rejects late submit (409 SLOT_PASSED)"]
        MODE_CHK -->|"Demo Mode"| DEMO_OPEN["Keep all Today slots open<br/>for anytime live demonstration"]
    end

    REAL_CUT --> LOCK_3
    DEMO_OPEN --> LOCK_3

    subgraph SG_LOCK["2. Checkout & 3-Layer Anti Double-Booking (/checkout)"]
        LOCK_3["Server Booking Guards:<br/>1. idempotency_key (retry-safe)<br/>2. 15-min SLA lock + 30-min travel buffer<br/>3. Partial unique index idx_bookings_active_slot (409)"]
        LOCK_3 --> PAY_S1["Midtrans Core API v2 Sandbox<br/>Stage 1: Rp 35,000 (or Rp 20,000 w/ credit)<br/>Dynamic QRIS / Bank VA (BCA, Mandiri, BNI, BRI)"]
        PAY_S1 -->|"User cancels before paid<br/>(409 ALREADY_PAID if settled)"| ST_CANCEL(["Status: CANCELLED"])
        PAY_S1 -->|"Webhook SHA-512 verified<br/>(403 invalid | 200 ignored if unknown)"| ST_WAIT["Status: WAITING_TECH<br/>Escrow: HELD_IN_ESCROW<br/>15-min acceptance SLA timer"]
    end

    ST_WAIT --> TECH_RESP{"Technician Response<br/>(Unpaid accept blocked)"}
    TECH_RESP -->|"Decline or 15-min SLA expires"| ST_REBOOK["Status: REBOOK_REQUIRED<br/>Slot unlocked; Stage 1 fee stays SAFE"]
    ST_REBOOK -->|"1-tap backup pro<br/>(Rp 0 extra fee)"| ST_WAIT
    TECH_RESP -->|"Accept within 15 min"| ST_ACC["Status: ACCEPTED<br/>Lock slot + 30-min travel buffer<br/>Unmask exact homeowner street address"]

    ST_ACC -.->|"Optional: Tech flags missed hazard<br/>(order keeps running; logged in /admin)"| HAZ_NOTE["Red Emergency Banner<br/>+ Stabilization Note to Homeowner<br/>(AI False Negative Flag)"]

    subgraph SG_QUOTE["3. On-Site Inspection & Server-Validated Quote"]
        ST_ACC --> SUB_QUOTE["Technician submits itemized<br/>parts &amp; labor quote"]
        SUB_QUOTE --> SRV_CALC["Server validates items (400 if invalid)<br/>Recalculates independently:<br/>remaining_amount = total_quote - Rp 35,000"]
        SRV_CALC --> ST_QUOTE["Status: QUOTE_SENT"]
    end

    ST_QUOTE --> QUOTE_DEC{"Homeowner Decision"}

    subgraph SG_REPAIR["4A. Approve Quote — Repair & 48h Protection"]
        QUOTE_DEC -->|"Approve Quote"| PAY_S2["Pay Stage 2 Balance via Midtrans<br/>(total_quote - Rp 35,000)<br/>Escrow: HELD_IN_ESCROW"]
        PAY_S2 --> ST_PROG["Status: IN_PROGRESS"]
        ST_PROG --> UP_PROOF["Technician uploads completion photo<br/>(JPG/PNG/WebP, max 5 MB)"]
        UP_PROOF --> ST_PCONF["Status: PENDING_CONFIRMATION<br/>48-hour safety review window starts"]
        ST_PCONF -->|"Homeowner confirms<br/>OR 48h window ends"| ST_COMP(["Status: COMPLETED<br/>Escrow: PAID_OUT<br/>(Post-payout dispute blocked: 409)"])
    end

    subgraph SG_HANDOVER["4B. Decline Quote — Anti-Asal Handover Report Gate"]
        QUOTE_DEC -->|"Decline Quote"| ST_DEC["Status: DECLINED_PENDING_REPORT<br/>Rp 35,000 stays HELD_IN_ESCROW"]
        ST_DEC --> UP_REPORT["Technician submits Verified Handover Report<br/>1 fault photo + root cause (&gt;= 10 chars) + parts list<br/>(400 if incomplete)"]
        UP_REPORT --> ST_HREV["Status: HANDOVER_REVIEW<br/>Homeowner reviews report quality"]
        ST_HREV -->|"Approve Report"| ST_HDONE(["Status: HANDOVER_COMPLETED<br/>Rp 35,000 PAID_OUT<br/>Report saved to carry forward"])
    end

    subgraph SG_DISPUTE["5. Dispute Freeze & /admin 3-Channel Mediation"]
        ST_QUOTE -.->|"Report Issue<br/>(origin: quote)"| ST_DISP
        ST_HREV -.->|"Report Issue<br/>(origin: handover)"| ST_DISP
        ST_PCONF -.->|"Report Issue within 48h<br/>(origin: completion)"| ST_DISP

        ST_DISP["Status: DISPUTED / UNDER_CS_REVIEW<br/>Escrow frozen: DISPUTED"]
        ST_DISP --> ADMIN_MED["/admin Mediation Console<br/>(Stateless Supabase Auth + Allowlist + HMAC cookie)<br/>3 Isolated JSONB Chat Channels:<br/>• order (Homeowner &lt;-&gt; Tech; Admin read-only)<br/>• support_homeowner (Tech blocked: 403)<br/>• support_technician (Homeowner blocked: 403)"]
        ADMIN_MED --> RES_DEC{"Admin Resolution<br/>(Terminal lock: 409 ALREADY_RESOLVED)"}
        RES_DEC -->|"Refund Homeowner"| ST_REF(["Status: REFUNDED<br/>Escrow: REFUNDED"])
        RES_DEC -->|"Origin-aware release<br/>to technician"| ST_REL(["Resolved: PAID_OUT<br/>(Completed / Handover)"])
    end
```

Key Engineering & Trust Guarantees (Section 3):
- **Full 14-State Lifecycle Coverage:** Every `BookingStatus` value is explicitly mapped: `WAITING_TECH`, `ACCEPTED`, `REBOOK_REQUIRED`, `QUOTE_SENT`, `IN_PROGRESS`, `DECLINED_PENDING_REPORT`, `HANDOVER_REVIEW`, `HANDOVER_COMPLETED`, `PENDING_CONFIRMATION`, `COMPLETED`, `DISPUTED`, `UNDER_CS_REVIEW`, `REFUNDED`, and `CANCELLED`. (Paired with the 7-state `EscrowStatus`: `PENDING`, `HELD_IN_ESCROW`, `PAID_OUT`, `REFUNDED`, `DISPUTED`, `EXPIRED`, `FAILED`.)
- **Multi-Tier Verification:** KTP verifies legal identity only, not technical competence. On-site pros follow a multi-tier trust model combining identity check, trade skill/portfolio vetting via `/admin` (with mandatory reason on reject/revoke), and a traceable record of Verified Handover Reports & completion ratings. (Note: The 24 seeded multi-region pilot technicians across 7 cities use labeled synthetic/specimen data for hackathon demonstration.)
- **Verified Handover Report (Why It Exists):** When a homeowner declines an on-site quote, the technician does not automatically lose their Rp 35,000 visit fee—nor can they claim it empty-handed. Submitting a structured fault photo, root cause ($\ge 10$ chars), and required parts list transitions the order to `HANDOVER_REVIEW`, ensuring the homeowner receives portable diagnostic value while fair compensation is protected.
- **Server-Enforced Credit & Quote Math:** Whether the homeowner paid Rp 35,000 directly or Rp 20,000 (after redeeming a `PAID` Rp 15,000 Online Tech Consultant session), Stage 2 always recalculates strictly on the server as `total_quote - 35000` so the customer is never double-charged.
- **Privacy & 3-Channel Chat Isolation:** Exact homeowner street address remains masked until `ACCEPTED` (aligned with UU PDP consent logging). All `/admin` and support messages live exclusively in `bookings.issue_report.order_chat[]` (non-destructive merge, zero new SQL migrations) with strict HTTP 403 cross-channel isolation.
- **UU PDP & Payment Safety:** Midtrans Core API v2 Sandbox webhooks verify SHA-512 signatures using `timingSafeEqual` (403 on invalid signature; 200 ignored on valid signature for unknown/reset demo `order_id`).
