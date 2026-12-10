# ToolMate Flowchart, State Machine, and Button Matrix (Batch 10I)

Reference for ToolMate real email OTP verification, Technician onboarding with GPS/pin base location, private base address, max service radius (5/10/15/25 km), KTP/Experience/Certification/Recommender and Pending Verification Gate (with Admin rejection reason display), server-gated Mini Admin Panel (`/admin` with Technician Verification Queue, Dispute & Mediation Center, and Escrow & Transactions Monitor), Saved Home Location with draggable Leaflet map pin, dynamic rating and 5-to-1 star distribution reviews, reusable avatar assets with `/profile` photo upload, booking states, Browse Mode technician discovery (Scan & Consult), 2-stage payment protection, Anti-Asal handover review, dispute resolution with technician clarification and Admin mediation thread sync, persistent cross-role order chat (`/api/bookings/chat`), route guards, and every interactive trigger across Homeowner, Technician, and Admin screens.

## 1. End-to-End Homeowner and Technician Journey

```mermaid
flowchart TD
    entry_auth["Sign In /<br/>Email + Password"] -->|"Verified Account"| role_split{"User role?"}
    entry_auth -->|"Unconfirmed Email:<br/>Verify email now"| verify_otp
    signup_ho["Homeowner Sign Up /signup<br/>Name, Email, Password, Consent"] -->|"OTP Required"| verify_otp["Verify Email /auth/verify-email<br/>6-Digit OTP via Supabase SMTP<br/>Sync Profile + Auto-Login"]
    signup_tech["Technician Sign Up /signup<br/>GPS/Pin Base + Private Address + Radius<br/>Phone, Experience, Cert, KTP, Recommender"] -->|"POST /api/auth/upload-ktp<br/>+ OTP Required"| verify_otp
    verify_otp -->|"OTP Verified"| role_split
    demo_entry["1-Tap Instant Demo /demo<br/>Local Demo State, No OTP<br/>Instant Verified Pro"] --> role_split

    role_split -->|"Homeowner"| home_screen["Home /home<br/>Onboarding Step 1-2<br/>Location Pill and Theme Switch"]
    role_split -->|"New Technician<br/>is_verified: false"| tech_pending["Pending Verification Gate<br/>KTP + Community Reference Review<br/>Shows Rejection Reason if Rejected"]
    tech_pending -->|"Admin Reviews on /admin"| admin_verify["Admin Verification Queue /admin<br/>Inspect KTP, Private Address, Radius<br/>Approve or Reject with Reason"]
    admin_verify -->|"Approve: is_verified true"| tech_jobs
    admin_verify -->|"Reject: REJECTED + Reason"| tech_pending
    tech_pending -->|"Try Instant Demo"| tech_jobs
    role_split -->|"Verified Technician<br/>or Demo Technician"| tech_jobs["Tech Jobs /tech/jobs<br/>3-Step Tech Tour<br/>Online Toggle and Queue"]

    home_screen -->|"Location Pill or<br/>Profile Saved Home Location"| loc_picker["LocationPickerModal<br/>Draggable Pin + Tap Map (Leaflet)<br/>Debounced Nominatim + Opt-In GPS<br/>Saved Home vs Order Location"]
    loc_picker --> home_screen
    home_screen -->|"Scan & Consult Issue or Service Row"| scan_page["Scan Issue /scan<br/>Photo, Sample, STT, Category"]
    home_screen -->|"Techs Tab without Active Scan"| browse_techs["Technicians Browse Mode<br/>Privacy-Safe Area Pins<br/>Scan and Consult with Tech"]
    browse_techs -->|"Select Preferred Tech<br/>/scan?preferredTech=id"| scan_page
    scan_page -->|"POST /api/triage"| diag_page["Diagnosis /diagnosis<br/>Safety Score and Rule Override"]

    diag_page -->|"Low Risk Only:<br/>Online Pro Consult Rp 15k"| consult_sheet["ProChatSheet<br/>mode: online_consult"]
    consult_sheet -->|"Solved DIY"| diy_complete["DIY Done<br/>1-5 Star Rating"]
    consult_sheet -->|"Need Tech:<br/>-Rp 15k Credit"| tech_picker

    diag_page -->|"On-Site Booking<br/>Rp 35k Inspection"| tech_picker["Technicians /technicians<br/>Radius-Filtered Pros + Real Avatars<br/>Optional BNSP/BLK/AKLI Pill + 2h Slot"]
    tech_picker -->|"Select Tech and Slot"| checkout_page["Checkout /checkout<br/>Stage 1: Rp 35k or Rp 20k<br/>QRIS or VA Bank"]

    checkout_page -->|"POST /api/bookings +<br/>Midtrans Stage 1"| wait_tech["WAITING_TECH<br/>/bookings<br/>15m SLA, Address Masked"]

    wait_tech -->|"Tech Declines or 15m Expires"| fallback_page["REBOOK_REQUIRED<br/>/bookings/fallback<br/>Rp 35k Stays Protected"]
    fallback_page -->|"1-Tap Rebook Rp 0 Extra"| wait_tech
    fallback_page -->|"Cancel and Instant Refund"| refunded_state["REFUNDED<br/>Rp 35k Returned, Slot Unlocked"]

    wait_tech -->|"Tech Accepts + 30m Buffer"| accepted_state["ACCEPTED<br/>/bookings + /tech/active-job<br/>Roadside OSRM OTW + Persistent Chat"]
    accepted_state -->|"0.0 km Auto-Advance Demo 2s<br/>or Tech Submits Quote"| quote_page["QUOTE_SENT<br/>/bookings/quote<br/>Parts + Labor, -Rp 35k Credit + Chat"]

    quote_page -->|"Homeowner Declines Quote"| dpr_state["DECLINED_PENDING_REPORT<br/>/tech/inspection-report<br/>Rp 35k Stays Held"]
    dpr_state -->|"Tech Uploads Fault Photo + Notes"| hr_state["HANDOVER_REVIEW<br/>/bookings/handover<br/>Anti-Asal Review + Chat"]
    hr_state -->|"Homeowner Swipes Release Rp 35k"| hc_state["HANDOVER_COMPLETED<br/>Rp 35k Paid Out, Stale Scan Cleared"]
    hc_state -->|"Carry-Forward Report"| tech_picker
    hr_state -->|"Homeowner Reports Issue"| disputed_state["DISPUTED<br/>Escrow Frozen"]

    quote_page -->|"Homeowner Pays Stage 2<br/>3s Countdown + Continue Now"| in_prog_state["IN_PROGRESS<br/>/bookings/complete + /tech/active-job<br/>Clean Issue Photo + Chat"]
    in_prog_state -->|"Tech Uploads Completion Proof"| pend_conf["PENDING_CONFIRMATION<br/>/bookings/complete<br/>48h Auto-Release + Chat"]
    pend_conf -->|"Homeowner Reports Issue"| disputed_state
    pend_conf -->|"Homeowner Swipes Release"| comp_state["COMPLETED<br/>Escrow Paid Out, Stale Scan Cleared"]
    comp_state -->|"Single Review 0-5 Stars >=1 Req"| review_done["Review Submitted<br/>Updates Live Rating, Total Count,<br/>5-1 Star Bars, and Latest Tab"]

    disputed_state -->|"Homeowner Withdraws Issue"| hr_state
    disputed_state -->|"Homeowner Withdraws Issue"| pend_conf
    disputed_state -->|"Tech Sends Clarification"| disputed_state
    disputed_state -->|"Tech Accepts Refund"| refunded_state
    disputed_state -->|"Tech Escalates to Support"| cs_state["UNDER_CS_REVIEW<br/>Support Mediation, Funds Frozen"]
    disputed_state -->|"Admin Mediation /admin"| admin_med["Admin Dispute Center /admin<br/>Side-by-Side Evidence + Order Chat<br/>Send Note / Release / Refund"]
    cs_state -->|"Admin Mediation /admin"| admin_med
    admin_med -->|"Send Mediation Note"| disputed_state
    admin_med -->|"Resolve: Release to Tech"| comp_state
    admin_med -->|"Resolve: Refund Homeowner"| refunded_state
```

## 2. Booking Lifecycle and 2-Stage Escrow State Machine

```mermaid
flowchart TD
    s_new["New Booking Request<br/>POST /api/bookings"] -->|"Slot free + idempotency ok"| s_wait["WAITING_TECH<br/>Stage 1: PENDING or HELD_IN_ESCROW"]
    s_new -->|"Concurrent slot clash<br/>or idx_bookings_active_slot"| err_slot["HTTP 409 SLOT_ALREADY_BOOKED<br/>Slot lock preserved"]

    s_wait -->|"Midtrans Stage 1 pending poll"| s_wait
    s_wait -->|"Midtrans Stage 1 settlement<br/>or pay_inspection"| s_wait_paid["WAITING_TECH<br/>INSPECTION_FEE: HELD_IN_ESCROW"]
    s_wait_paid -->|"PATCH /api/bookings accept<br/>locks slot + 30m buffer"| s_acc["ACCEPTED<br/>Full address unlocked"]
    s_wait_paid -->|"PATCH decline or 15m expire"| s_rebook["REBOOK_REQUIRED<br/>Slot unlocked, Rp 35k held"]

    s_rebook -->|"PATCH rebook Rp 0 extra"| s_wait_paid
    s_rebook -->|"POST /api/escrow cancel_refund"| s_ref["REFUNDED<br/>Escrow: REFUNDED, Slot unlocked"]

    s_acc -->|"POST /api/escrow submit_quote<br/>server recalculates totals"| s_quote["QUOTE_SENT<br/>remaining = total - 35,000"]
    s_quote -->|"Invalid quote items or state"| err_quote["HTTP 400 or 409<br/>State unchanged"]

    s_quote -->|"Stage 2 Midtrans pending poll<br/>5x safe, no auto-pay"| s_quote
    s_quote -->|"Stage 2 settlement webhook/poll<br/>or approve_quote"| s_inprog["IN_PROGRESS<br/>REPAIR_BALANCE: HELD_IN_ESCROW"]
    s_inprog -->|"submit_review while IN_PROGRESS"| err_rev_early["HTTP 409 INVALID_STATE_TRANSITION<br/>Blocked until repair finishes"]

    s_quote -->|"POST /api/escrow decline_quote"| s_dpr["DECLINED_PENDING_REPORT<br/>INSPECTION_FEE stays HELD_IN_ESCROW"]
    s_dpr -->|"Incomplete report fields"| err_hr["HTTP 400 INCOMPLETE_HANDOVER_REPORT"]
    s_dpr -->|"submit_handover_report"| s_hr["HANDOVER_REVIEW<br/>INSPECTION_FEE stays HELD_IN_ESCROW"]
    s_hr -->|"confirm_handover"| s_hc["HANDOVER_COMPLETED<br/>INSPECTION_FEE: PAID_OUT, Slot unlocked"]
    s_hr -->|"report_issue"| s_disp["DISPUTED<br/>Held txs -> DISPUTED"]

    s_inprog -->|"PATCH /api/bookings mark_complete"| s_pconf["PENDING_CONFIRMATION<br/>auto_release_at = now + 48h"]
    s_pconf -->|"report_issue within 48h"| s_disp
    s_pconf -->|"confirm_complete"| s_comp["COMPLETED<br/>All held txs -> PAID_OUT, Slot unlocked"]

    s_comp -->|"report_issue after settlement"| err_settled["HTTP 409 ALREADY_SETTLED"]
    s_comp -->|"submit_review idempotent"| s_rev["Review Logged Once<br/>duplicate: true on replay"]

    s_disp -->|"withdraw_dispute"| s_hr
    s_disp -->|"withdraw_dispute"| s_pconf
    s_disp -->|"accept_refund"| s_ref
    s_disp -->|"escalate_cs"| s_cs["UNDER_CS_REVIEW<br/>Funds remain frozen"]
    s_disp -->|"Admin send_note<br/>admin_mediation + order_chat"| s_disp
    s_disp -->|"Admin release_to_technician"| s_comp
    s_disp -->|"Admin refund_to_homeowner"| s_ref
    s_cs -->|"Admin release_to_technician"| s_comp
    s_cs -->|"Admin refund_to_homeowner"| s_ref
```

## 3. Route and RouteStateGuard Navigation Map

```mermaid
flowchart TD
    r_login["/login"] -->|"Server redirect"| r_root["/ Sign In"]
    r_root -->|"Sign Up"| r_signup["/signup"]
    r_root -->|"Unconfirmed Email"| r_verify["/auth/verify-email<br/>6-Digit OTP"]
    r_signup -->|"Needs OTP"| r_verify
    r_verify -->|"Change email"| r_signup
    r_verify -->|"Verified Homeowner"| r_home["/home"]
    r_verify -->|"Unverified Technician"| r_tpending["/tech/pending-verification<br/>Pending Gate on /tech/jobs & /tech/schedule"]
    r_tpending -->|"Approved or Try Demo"| r_tjobs["/tech/jobs"]
    r_verify -->|"Verified Technician"| r_tjobs
    r_root -->|"Try Instant Demo"| r_demo["/demo<br/>1-Tap Local Demo"]
    r_demo -->|"Homeowner"| r_home
    r_demo -->|"Verified Pro Demo"| r_tjobs
    r_track["/bookings/tracking"] -->|"Server redirect"| r_bookings["/bookings"]
    r_tquote["/tech/quote"] -->|"Server redirect"| r_tactive["/tech/active-job"]
    r_treport["/tech/report"] -->|"Server redirect"| r_trep["/tech/inspection-report"]

    nav_ho["Homeowner BottomNav<br/>Home, Techs, Scan, Bookings, Profile"] --> r_home
    nav_ho --> r_techs["/technicians"]
    nav_ho --> r_scan["/scan -> /diagnosis"]
    nav_ho --> g_ho_book{"Bookings Tab<br/>getHomeownerBookingRoute"}
    nav_ho --> r_prof["/profile"]

    g_ho_book -->|"idle, WAITING_TECH, ACCEPTED, CANCELLED"| r_bookings
    g_ho_book -->|"REBOOK_REQUIRED"| r_fallback["/bookings/fallback"]
    g_ho_book -->|"QUOTE_SENT"| r_quote["/bookings/quote"]
    g_ho_book -->|"DECLINED_PENDING_REPORT,<br/>HANDOVER_REVIEW, HANDOVER_COMPLETED"| r_handover["/bookings/handover"]
    g_ho_book -->|"IN_PROGRESS, PENDING_CONFIRMATION,<br/>COMPLETED"| r_complete["/bookings/complete"]
    g_ho_book -->|"DISPUTED, UNDER_CS_REVIEW,<br/>REFUNDED"| g_origin{"Handover origin?"}
    g_origin -->|"Yes"| r_handover
    g_origin -->|"No"| r_complete

    guard_ho["RouteStateGuard<br/>on fallback, quote, handover, complete"] -->|"Status mismatch<br/>auto-redirect 2s on quote/fallback/REFUNDED"| g_ho_book

    nav_tech["Technician BottomNav<br/>Jobs, Active Job, Schedule, Profile"] --> r_tjobs
    nav_tech --> g_tech_job{"Active Job Tab<br/>getTechBookingRoute"}
    nav_tech --> r_tsched["/tech/schedule"]
    nav_tech --> r_prof

    g_tech_job -->|"DECLINED_PENDING_REPORT"| r_trep
    g_tech_job -->|"All other active states"| r_tactive
    guard_tech["RouteStateGuard<br/>on /tech/inspection-report"] -->|"Status outside handover/dispute"| g_tech_job

    r_admin_entry["Direct URL /admin<br/>No BottomNav Link"] --> g_admin_auth{"HttpOnly Cookie Valid?<br/>GET /api/admin/auth"}
    g_admin_auth -->|"No (401 on APIs)"| r_admin_pin["Admin PIN Gate<br/>POST /api/admin/auth"]
    r_admin_pin -->|"Valid PIN"| r_admin_console["Admin Desktop-First Console<br/>Tab 1 Verification, Tab 2 Disputes,<br/>Tab 3 Escrow Monitor"]
    g_admin_auth -->|"Yes"| r_admin_console
```

## 4. Complete Button, Visibility, and Action Matrix

### Auth, Onboarding, and Entry Routes

| Screen / Component | Role | Button / Trigger | Kapan Muncul & Kondisi Lock | Tujuan Route / API / Efek State |
| :--- | :--- | :--- | :--- | :--- |
| `/` (`app/page.tsx`) | All | `Show / Hide password` | Always visible inside password field | Toggles password visibility |
| `/` (`app/page.tsx`) | All | `Forgot password?` | Always visible | Navigates to `/auth/forgot-password` |
| `/` (`app/page.tsx`) | All | `Sign In` / `Verify email now` | `Sign In` disabled while `authLoading`; `Verify email now` shown only on unconfirmed email error | Calls `signInWithPassword` -> `/home` or `/tech/jobs`; shortcut routes to `/auth/verify-email?email=...&resend=1` |
| `/` (`app/page.tsx`) | All | `Sign Up` | Always visible | Navigates to `/signup` |
| `/` (`app/page.tsx`) | All | `Try Instant Demo ->` | Always visible | Navigates to `/demo` |
| `/signup` (`app/signup/page.tsx`) | All | `Homeowner` / `Technician` role pills | Always visible | Switches registration role, consent summary copy, `PrivacyEthicsModal` content, and Technician verification form |
| `/signup` (`app/signup/page.tsx`) | Tech | Trade pills, `TechnicianBasePicker` (`Use Current GPS`, area search, draggable map pin, Private Base Address, Max Service Radius 5/10/15/25 km), Phone/WhatsApp, Experience, Certification, `Upload KTP Photo`, Recommender Name/Phone | Visible when role is Technician; KTP upload accepts JPG/PNG/WebP <= 5 MB | Saves base coords to `technicians.location`, stores radius/private address in metadata, uploads KTP via `POST /api/auth/upload-ktp` |
| `/signup` (`app/signup/page.tsx`) | All | `Create Account` / `Submit Technician Application` | Disabled while submitting, uploading KTP, or consent unchecked | Calls `signUpWithPassword`; redirects cleanly to `/auth/verify-email?email=...` when OTP is required |
| `/auth/verify-email` (`app/auth/verify-email/page.tsx`) | All | 6-Digit OTP Inputs, `Verify & Continue`, `Resend Code`, `Change email` | `Verify & Continue` enabled at 6 digits; `Resend Code` locked during 60s cooldown | Calls `supabase.auth.verifyOtp` (`type: "signup"`) + `POST /api/auth/sync-profile` (`is_verified: false` for new tech) -> `/home` or `/tech/jobs` (Pending Gate) |
| `TechPendingVerificationGate` (`/tech/jobs`, `/tech/schedule`, `/tech/pending-verification`) | Tech (Unverified) | `Refresh Status`, `Try Instant Demo (Verified Pro)`, `Sign Out` | Blocks unverified real technicians (`is_verified: false`) from accepting jobs or editing slots; never blocks `/demo` Technician | Refreshes DB `is_verified` via `/api/auth/sync-profile`, switches to verified Demo Pro, or signs out |
| `/auth/forgot-password` | All | `Send Reset Link` / `Resend Reset Link` | Resend locked during 60s cooldown | Calls `POST /api/auth/forgot-password` |
| `/auth/reset-password` | All | `Update Password` | Active when recovery session valid and passwords match (>= 8 chars) | Calls `supabase.auth.updateUser({ password })`, links to `/` |
| `/demo` (`app/demo/page.tsx`) | All | `Rani (Homeowner)` / `Pak Budi (Technician)` / `Reset Demo Data` | Always visible in demo selector, independent of OTP | Sets local demo role and routes to `/home` or `/tech/jobs`; Reset calls `POST /api/demo/reset` |
| `OnboardingModal` | Homeowner | `Skip`, `Next`, slide dots, `Allow Live Location (GPS)`, 7 city chips, `Continue with Selected Area` | Shown on first visit on `/` or `/home` until `toolmate_onboarding_done` is set | Records consent + location, closes onboarding, unlocks `/home` |

### Homeowner Core Flow

| Screen / Component | Role | Button / Trigger | Kapan Muncul & Kondisi Lock | Tujuan Route / API / Efek State |
| :--- | :--- | :--- | :--- | :--- |
| `/home` (`app/home/page.tsx`) | Homeowner | Location selector pill | Always visible in header | Opens `LocationPickerModal` |
| `/home` (`app/home/page.tsx`) | Homeowner | `NotificationBell` | Always visible in header | Opens notification sheet with body scroll lock |
| `/home` (`app/home/page.tsx`) | Homeowner | `Scan & Consult Issue` | Always visible | Navigates to `/scan` |
| `/home` (`app/home/page.tsx`) | Homeowner | Service rows (`AC Repair`, `Plumbing`, `Electrical`) | Always visible | Navigates to `/scan?category=AC|Plumbing|Electrical` |
| `/home` (`app/home/page.tsx`) | Homeowner | `Active Booking` card | Always visible | Routes to `/scan` when idle or `getHomeownerBookingRoute(dbStatus)` when active |
| `/home` (`app/home/page.tsx`) | Homeowner | `LightSwitchToggle` | Bottom of page above footer | Toggles `light` / `dark` instantly via `tm-theme-snap` |
| `/scan` (`app/scan/page.tsx`) | Homeowner | Category pills (`AC`, `Plumbing`, `Electrical`) | Always visible | Sets trade category for triage |
| `/scan` (`app/scan/page.tsx`) | Homeowner | `Take Photo`, `Upload Photo`, `Use Sample Photo (AC Leak)`, `Remove` | Camera/upload always available; Remove shown when photo attached | Captures camera/file/sample photo into `triageInput` |
| `/scan` (`app/scan/page.tsx`) | Homeowner | `Mic` voice input button | Disabled when browser lacks Web Speech API | Dictates symptoms with dynamic name/area correction (`sttNameMatcher`) |
| `/scan` (`app/scan/page.tsx`) | Homeowner | `Analyze with Handy AI` | Disabled while loading or without photo/description | Calls `POST /api/triage`; opens mismatch sheet if detected category differs, else navigates to `/diagnosis` |
| `/scan` (`app/scan/page.tsx`) | Homeowner | `Switch to [Detected]` / `Keep [Selected]` | Shown only on category mismatch sheet | Applies category choice and navigates to `/diagnosis` |
| `/diagnosis` (`app/diagnosis/page.tsx`) | Homeowner | `Book On-Site Inspection (Rp 35,000)` | Always visible | Navigates to `/technicians?category=<trade>` |
| `/diagnosis` (`app/diagnosis/page.tsx`) | Homeowner | `Online Pro Consult (Rp 15,000)` | Enabled only when `is_hazard === false`; locked (`disabled`) when High Risk | Opens `ProChatSheet` (`mode: "online_consult"`); escalating routes to `/technicians?consultCredit=15000` |
| `/technicians` (`app/technicians/page.tsx`) | Homeowner | Location pill, Category filter pills, Map pins & Recenter | Always visible | Filters verified pros within 25 km hub (`GET /api/technicians`) |
| `/technicians` (`app/technicians/page.tsx`) | Homeowner | Tech profile tap zone (Avatar + clean card with optional BNSP/BLK/AKLI badge only) | On every technician card | Opens `TechnicianTrustSheet` (3-tier checks, coverage radius, 5-1 star distribution bars, Latest/Highest/Lowest sort, Show More) |
| `/technicians` (`app/technicians/page.tsx`) | Homeowner | 2-hour slot pills | Locked/disabled if slot is booked or blocked | Selects technician + slot |
| `/technicians` (`app/technicians/page.tsx`) | Homeowner | `Scan & Consult with [Tech]` / `Continue to Payment` / `Confirm 1-Tap Rebook` | Browse Mode (no active scan) routes to `/scan?preferredTech=<id>` with privacy-masked area pins; after scan routes to `/checkout` | Routes to `/scan?preferredTech=...`, `/checkout`, or `PATCH /api/bookings` (`rebook`) |
| `/checkout` (`app/checkout/page.tsx`) | Homeowner | `PaymentMethodSelector` (`QRIS`, `Virtual Account`, `BCA/Mandiri/BNI/BRI`) | Locked (`disabled`) while Stage 1 invoice is active; `Switch` clears active invoice | Sets payment method and VA bank |
| `/checkout` (`app/checkout/page.tsx`) | Homeowner | `Pay Rp 35,000` / `Pay Rp 20,000` / `Resume Payment` | Always visible; resumes existing invoice if active | Calls `POST /api/bookings` + `POST /api/payments/midtrans/charge` (`INSPECTION_FEE`) and opens `MidtransPaymentSheet` |

### Homeowner Booking Lifecycle Screens

| Screen / Component | Role | Button / Trigger | Kapan Muncul & Kondisi Lock | Tujuan Route / API / Efek State |
| :--- | :--- | :--- | :--- | :--- |
| `/bookings` (`app/bookings/page.tsx`) | Homeowner | `Switch City` | Shown when user is outside active service hubs | Opens `LocationPickerModal` |
| `/bookings` (`app/bookings/page.tsx`) | Homeowner | `Chat Technician` (below technician profile card) | Visible in all active post-accept statuses (`ACCEPTED` through `DISPUTED`); separated from Handy AI FAB | Opens `ProChatSheet` backed by `GET/POST /api/bookings/chat` with TLS notice, photo upload, and voice mic |
| `/bookings` (`app/bookings/page.tsx`) | Homeowner | Dynamic primary status CTA (`Review & Pay Quote`, `Review Handover Report`, `Confirm Repair & Release`, etc.) | Visible when `dbStatus` has a detail step | Routes to `getHomeownerBookingRoute(dbStatus)` |
| `/bookings` (`app/bookings/page.tsx`) | Homeowner | `Book a New Repair` | Shown in terminal states (`COMPLETED`, `REFUNDED`, `UNDER_CS_REVIEW`) | Calls `startNewRepair()` and navigates to `/scan` |
| `/bookings/fallback` | Homeowner | `1-Tap Rebook [Tech]` / `Select` | Visible only in `REBOOK_REQUIRED`; hidden behind `RouteStateGuard` otherwise | Calls `PATCH /api/bookings` (`rebook`, Rp 0 extra) -> `/bookings` |
| `/bookings/fallback` | Homeowner | `Cancel & Instant Full Refund (Rp 35,000)` | Visible in `REBOOK_REQUIRED`; disabled during mutation | Calls `POST /api/escrow` (`cancel_refund`) -> `REFUNDED` + unlocks slot |
| `/bookings/fallback` | Homeowner | `Browse All Verified Depok Technicians` | Visible in `REBOOK_REQUIRED` | Navigates to `/technicians?rebook=1&bookingId=...` |
| `/bookings/quote` | Homeowner | `PaymentMethodSelector` + `Switch` | Locked while Stage 2 invoice is active | Selects Stage 2 QRIS or VA bank |
| `/bookings/quote` | Homeowner | `Approve & Pay Remaining Balance` (2-line CTA) | Enabled only in `QUOTE_SENT`; resumes active invoice if already created | Calls `POST /api/payments/midtrans/charge` (`REPAIR_BALANCE`) and opens `MidtransPaymentSheet` |
| `/bookings/quote` | Homeowner | `Decline Quote` / `Report Issue / Contact Admin` | Enabled only in `QUOTE_SENT` | Calls `POST /api/escrow` (`decline_quote` or `report_issue`) -> `/bookings/handover` or `/bookings/complete` |
| `/bookings/handover` | Homeowner | `Swipe to Release Rp 35,000` | Visible only in `HANDOVER_REVIEW` | Calls `POST /api/escrow` (`confirm_handover`) -> `HANDOVER_COMPLETED` |
| `/bookings/handover` | Homeowner | `Report an Issue` | Visible only in `HANDOVER_REVIEW` | Opens `ReportIssueModal` -> `POST /api/escrow` (`report_issue`) -> `DISPUTED` |
| `/bookings/handover` | Homeowner | `Withdraw Issue Report` | Visible only in `DISPUTED` | Calls `POST /api/escrow` (`withdraw_dispute`) -> restores `HANDOVER_REVIEW` |
| `/bookings/handover` | Homeowner | `Book Another Tech with This Report` | Visible in `HANDOVER_COMPLETED` | Navigates to `/technicians?carryReport=1` |
| `/bookings/handover` | Homeowner | `Ask Handy Support` / `Book a New Repair` | Visible in `UNDER_CS_REVIEW` / `REFUNDED` | Opens `HandyQuickChatSheet` or starts new repair at `/scan` |
| `/bookings/complete` | Homeowner | `Need Help?` on proof card | Always visible on proof card | Opens FAQ bottom sheet (`FloatingBottomSheet`) |
| `/bookings/complete` | Homeowner | `Swipe to Release Payment` + fallback tap button | Visible only in `PENDING_CONFIRMATION` | Calls `POST /api/escrow` (`confirm_complete`) -> `COMPLETED` |
| `/bookings/complete` | Homeowner | `Report an Issue` | Visible only in `PENDING_CONFIRMATION` (never after `COMPLETED`) | Opens `ReportIssueModal` -> `POST /api/escrow` (`report_issue`) |
| `/bookings/complete` | Homeowner | `Withdraw Issue Report` | Visible only in `DISPUTED` | Calls `POST /api/escrow` (`withdraw_dispute`) -> restores `PENDING_CONFIRMATION` |
| `/bookings/complete` | Homeowner | `Book a New Repair` / `Back to Home` / `Need Help? Ask Handy` | Visible in `COMPLETED` / `UNDER_CS_REVIEW` | Starts new repair, navigates to `/home`, or opens `HandyQuickChatSheet` |
| `/bookings/quote`, `/bookings/handover`, `/bookings/complete` | Homeowner | `Chat` pill button | Shown in tech/order header across active order states (`QUOTE_SENT`, `IN_PROGRESS`, `HANDOVER_REVIEW`, `PENDING_CONFIRMATION`, `DISPUTED`) | Opens persistent `ProChatSheet` with text, photo upload, and voice input |
| `/bookings/complete` | Homeowner | 1-5 Star buttons (default `0 / 5`, required `>= 1`), 2x2 Optional Highlights, Comment + Voice Mic, `Submit Review` | Review card hidden during `IN_PROGRESS` and `PENDING_CONFIRMATION`; shown only in `COMPLETED`, disabled while `rating < 1`, locked after submission | Calls `POST /api/escrow` (`submit_review`, idempotent) and locks into persisted `Review Submitted` view |

### Technician Screens

| Screen / Component | Role | Button / Trigger | Kapan Muncul & Kondisi Lock | Tujuan Route / API / Efek State |
| :--- | :--- | :--- | :--- | :--- |
| `/tech/jobs` | Technician | `Online · Taking Jobs` / `Offline` toggle | Always visible in header | Toggles `isOnline` availability state |
| `/tech/jobs` | Technician | `Decline` / `Accept Job` | Visible only in `WAITING_TECH`; disabled during mutation | Calls `PATCH /api/bookings` (`decline` -> `REBOOK_REQUIRED`, `accept` -> `ACCEPTED` + `/tech/active-job`) |
| `/tech/jobs` | Technician | `Accept Refund` / `Escalate to Support` | Visible only in `DISPUTED`; disabled during mutation | Calls `POST /api/escrow` (`accept_refund` -> `REFUNDED` or `escalate_cs` -> `UNDER_CS_REVIEW`) |
| `/tech/jobs` | Technician | `Open Active Job Workspace` / `Submit Diagnostic Handover Report` | Shown for non-`WAITING_TECH` active jobs | Routes to `getTechBookingRoute(dbStatus)` |
| `/tech/jobs` | Technician | `Quick Tour`, Technician Tools links, `LightSwitchToggle` | Always visible | Opens `TechGuidedTourModal`, navigates to `/tech/active-job`, `/tech/inspection-report`, `/tech/schedule`, or toggles theme |
| `/tech/active-job` | Technician | `Chat Homeowner` / `Maps` | Visible in top customer row across active post-accept states (`ACCEPTED` through `DISPUTED`) | Opens `ProChatSheet` backed by `GET/POST /api/bookings/chat` or Google Maps |
| `/tech/active-job` | Technician | Quote Builder (`Parts | Labor` pill, `Add Item`, trash remove, `Send Itemized Quote`) | Strictly locked to `ACCEPTED` status | Calls `POST /api/escrow` (`submit_quote`) -> `QUOTE_SENT` |
| `/tech/active-job` | Technician | `Replace Proof Photo`, `Mark Repair Complete` | Visible only in `IN_PROGRESS` | Calls `PATCH /api/bookings` (`mark_complete`) -> `PENDING_CONFIRMATION` |
| `/tech/active-job` | Technician | `Dispute Under Review` banner -> `Send Clarification`, `Accept Refund`, `Escalate to Support` | Visible only in `DISPUTED` | Calls `POST /api/escrow` (`submit_dispute_clarification` / `accept_refund` / `escalate_cs`) |
| `/profile` (`app/profile/page.tsx`) | Both | Avatar camera button (`Change profile photo`) + Technician `Work Base & Service Radius` editor | Camera button on both roles; Work Base editor shown for Technician | Uploads via `POST /api/auth/upload-avatar` (`issue-photos/avatars/`), updates metadata/localStorage, and saves base coords + radius |
| `/tech/inspection-report` | Technician | `Upload / Replace Photo`, `Remove Photo`, `Use Sample Photo`, Checklist boxes, `Submit Report for Homeowner Review` | Editable only in `DECLINED_PENDING_REPORT`; `RouteStateGuard` blocks unrelated states | Calls `POST /api/escrow` (`submit_handover_report`) -> `HANDOVER_REVIEW` |
| `/tech/inspection-report` | Technician | `Accept Refund` / `Escalate to Support` | Visible only in `DISPUTED` | Calls `POST /api/escrow` (`accept_refund` / `escalate_cs`) |
| `/tech/schedule` | Technician | Day tabs (`Today`, `Tomorrow`, `Sat`, `Sun`) | Always visible | Switches schedule day view |
| `/tech/schedule` | Technician | `1-Tap Block` / `Unblock` / `Block` | Active-booked slot returns `409` server guard | Calls `PATCH /api/schedule` on Today slots; updates local state on upcoming tabs |
| `/tech/schedule` | Technician | `Edit` Weekly Hours -> preset buttons + `Save Working Hours` | Always visible; modal locks body scroll | Calls `PATCH /api/schedule` (`weekly_hours`) |

### Shared Sheets, Profile, and Global Overlays

| Screen / Component | Role | Button / Trigger | Kapan Muncul & Kondisi Lock | Tujuan Route / API / Efek State |
| :--- | :--- | :--- | :--- | :--- |
| `MidtransPaymentSheet` | Homeowner | `Copy QRIS URL` / `Copy VA` / `Copy Biller/Bill Key` / `Copy Order ID`, `Open Midtrans Simulator` | Shown when active charge exists | Copies simulator payload or opens Midtrans Sandbox Simulator in new tab |
| `MidtransPaymentSheet` | Homeowner | `Check Payment Status` | Disabled while checking or settled | Calls `GET /api/payments/midtrans/status?orderId=...&stage=...&bookingId=...` |
| `MidtransPaymentSheet` | Homeowner | `Generate New QRIS / Try Again` | Visible only when invoice expired or failed | Re-runs `POST /api/payments/midtrans/charge` with unique `gateway_order_id` |
| `MidtransPaymentSheet` | Homeowner | Close (`X`) -> Top-Most Cancel Overlay (`z-[120]`) | Opens overlay when payment is still pending; choices: `Switch payment method`, `Change technician or time slot`, `Cancel and return to bookings`, `Continue paying` | Clears active invoice and unlocks method selector, routes away, or resumes payment |
| `ProChatSheet` | Both | Photo attachment (`Camera`), Voice Mic (`VoiceMicButton`), Safety chips (High-Risk only), `Send`, `Problem Solved (DIY)` + rating, `Book On-Site Tech (-Rp 15k Credit)` | Input hidden when `readOnly`; DIY/escalate buttons shown only in `online_consult` | Uploads photo via `POST /api/chat` (`issue-photos`), sends text, logs DIY rating, or navigates to `/technicians?consultCredit=15000` |
| `FloatingHandyFAB` + `HandyQuickChatSheet` | Both | Floating Handy button -> Quick prompts, Send, suggested CTA button | Hidden on auth/splash routes; locks body scroll when open | Calls `POST /api/handy-chat` with live page context |
| `LocationPickerModal` | Homeowner | Draggable Pin / Tap Map, `Use Saved Home`, `Use Current GPS`, 7 `Area, City` Preset chips, `Save as my default home location`, `Save Location` / `Save Home Location` / `Clear Saved Home` | Opened from `/home`, `/technicians`, `/bookings` (order mode) or `/profile` (home mode) | Updates temporary order coordinates/area (with debounced Nominatim lookup) or persists Saved Home Location without overwriting home during temporary order picks |
| `/profile` + `ProfileModals` | Both | `Switch Role`, `Edit Profile`, `Preferences`, `Verified Standards`, `Saved Home Location`, `Payment / Payout`, `Privacy & Data Ethics`, `Replay Tour`, `Reset Demo`, `Sign Out` | Always visible on `/profile`; payout shown for Technician | Opens `FloatingBottomSheet` editors or `LocationPickerModal` in home mode, switches role, resets demo, or signs out |
| `DemoToolsDrawer` | Demo only | Top-right `Demo` pill -> Switch Role, `Simulate Instant Pay` (on `/checkout` & `/bookings/quote`), Homeowner Flow 1-5, Technician Flow 1-4, `Reset Pilot Data` | Hidden for authenticated real accounts, auth routes, `/admin`, and active onboarding | Dispatches `toolmate:demo-instant-pay`, runs `prepareDemoStage`, or resets pilot DB |

### Admin Operations and Mediation Console (`/admin`)

| Screen / Component | Role | Button / Trigger | Kapan Muncul & Kondisi Lock | Tujuan Route / API / Efek State |
| :--- | :--- | :--- | :--- | :--- |
| `/admin` PIN Gate (`app/admin/page.tsx`) | Admin | PIN input + `Unlock Admin Console` | Shown whenever `GET /api/admin/auth` reports unauthenticated; all `/api/admin/**` APIs return `401` | Calls `POST /api/admin/auth` (`timingSafeEqual`), sets HMAC-SHA256 `HttpOnly` cookie, loads live KPIs and tabs |
| `/admin` Header | Admin | `Refresh`, `Sign Out Admin`, Tab switcher (`Technician Verification`, `Dispute & Mediation`, `Escrow & Transactions`) | Visible after Admin login; full desktop shell (`max-w-6xl`), BottomNav/Handy FAB/Demo pill hidden | Re-fetches all 3 admin APIs, calls `DELETE /api/admin/auth`, or switches active operational tab |
| `/admin` Tab 1 (`Technician Verification`) | Admin | Status filters (`Pending Review`, `Verified`, `Rejected`, `All`), KTP zoom button, `Approve Technician`, `Reject Application` (requires reason >= 5 chars) | Visible in Tab 1; desktop master-detail + mobile stacked cards | Calls `GET/PATCH /api/admin/technicians`, updates `is_verified` and `verification_profile` + `user_metadata` non-destructively |
| `/admin` Tab 2 (`Dispute & Mediation`) | Admin | Filter (`Active Disputes`, `Resolved`, `All`), `Send Mediation Note`, `Resolve -> Release to Technician`, `Resolve -> Refund to Homeowner` | Visible in Tab 2; side-by-side Homeowner vs Technician evidence + read-only Order Chat | Calls `GET/POST /api/admin/disputes`, appends official Admin notes to `bookings.issue_report.admin_mediation` and `order_chat`, resolves escrow and unlocks slot |
| `/admin` Tab 3 (`Escrow & Transactions`) | Admin | Order ID / name search input, status filters (`All`, `Held in Escrow`, `Paid Out`, `Disputed`, `Refunded`) | Visible in Tab 3; desktop table + mobile stacked cards, zero raw enums | Calls `GET /api/admin/transactions` with live KPI totals |
| `AdminMediationBanner` (`/bookings`, `/bookings/complete`, `/tech/active-job`) | Both | `Open Order Chat Thread` | Shown automatically whenever `admin_mediation` notes/decision exist or status is `UNDER_CS_REVIEW` | Displays official Admin decision badge, mediation notes, and opens shared `ProChatSheet` |
