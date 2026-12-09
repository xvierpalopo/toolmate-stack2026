# ToolMate Flowchart Audit & Live Stress Test (AS-IS)

- **Branch:** `feat/ui-polish` (HEAD `877e042`, merged `origin/main` incl. PR #2 F2 `7530c24` and Batch 9)
- **Audit Mode:** Read-Only (zero production code modified)
- **Baseline CLI Gates:**
  - `npm run test:guardrails`: **PASS (26/26)** (`G01`–`G26`, 364ms)
  - `npx tsc --noEmit`: **PASS (0 errors)**
  - Git working tree: Clean (no leftover merge conflicts)
- **Live Browser QA:** Chrome CDP (`browser-use`) on `http://localhost:3000`, viewports **430×932** and **440×956**, **Light & Dark Mode** (0px horizontal overflow across all tested routes; zero raw DB enum leaks in visible UI text).

---

## 1. Diagram Mermaid & Tabel Transisi State Aktual (AS-IS)

### 1.1 State Machine Diagram (Actual Code + DB)

```mermaid
flowchart TD
    Entry["/ (Login) | /signup | /demo"] --> Home["/home (Homeowner)"]
    Entry --> TechJobs["/tech/jobs (Technician)"]
    Home --> Scan["/scan (Photo + STT + Category Mismatch)"]
    Scan -->|"POST /api/triage"| Diag["/diagnosis (High Risk vs Low Risk)"]
    Diag --> Techs["/technicians (Depok Map + 3-Tier Trust + 2h Slot)"]
    Techs --> Checkout["/checkout (Stage 1: Rp 35,000 QRIS / VA)"]

    Checkout -->|"POST /api/bookings + Midtrans Charge / Instant Pay"| WT["WAITING_TECH (15m SLA)"]
    WT -->|"PATCH /api/bookings action=decline OR expire"| RR["REBOOK_REQUIRED (/bookings/fallback)"]
    RR -->|"PATCH /api/bookings action=rebook (0 extra fee)"| WT
    WT -->|"PATCH /api/bookings action=accept (30m buffer lock)"| ACC["ACCEPTED (Address Unlocked)"]

    ACC -->|"POST /api/escrow action=submit_quote"| QS["QUOTE_SENT (/bookings/quote)"]
    QS -->|"Stage 2 Midtrans / POST /api/escrow approve_quote"| IP["IN_PROGRESS (/tech/active-job)"]
    QS -->|"POST /api/escrow action=decline_quote"| DPR["DECLINED_PENDING_REPORT"]

    DPR -->|"POST /api/escrow action=submit_handover_report"| HC["HANDOVER_COMPLETED (Rp 35k PAID_OUT)"]

    IP -->|"PATCH /api/bookings action=mark_complete"| PC["PENDING_CONFIRMATION (48h Auto-Release)"]
    PC -->|"POST /api/escrow action=confirm_complete"| COMP["COMPLETED (Full Escrow PAID_OUT)"]
    PC -->|"POST /api/escrow action=report_issue"| DISP["DISPUTED (Escrow Frozen)"]

    DISP -.->|"ORPHAN API: POST /api/escrow action=withdraw_dispute (NOT WIRED IN UI)"| PC
    COMP -->|"POST /api/escrow action=submit_review"| REV["Review Logged (audit log)"]
```

### 1.2 Actual State Transition Table (AS-IS)

| From State | Trigger / API Endpoint | Actor | To State | Escrow Effect | Actual UI Entrypoint |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `(none)` | `POST /api/bookings` + `POST /api/payments/midtrans/charge` or `POST /api/escrow` (`pay_inspection`) | Homeowner | `WAITING_TECH` | `INSPECTION_FEE` -> `HELD_IN_ESCROW` (Rp 35,000) | `/checkout` (`Pay Rp 35,000` / Demo `Simulate Instant Pay`) |
| `WAITING_TECH` | `PATCH /api/bookings` (`accept`) | Technician | `ACCEPTED` | Unchanged; locks slot + 30m travel buffer; unlocks `full_address` | `/tech/jobs` (`Accept Job`), `/tech/active-job` (`Accept Job`) |
| `WAITING_TECH` | `PATCH /api/bookings` (`decline` / `expire`) | Tech / System | `REBOOK_REQUIRED` | Rp 35,000 preserved in `HELD_IN_ESCROW`; slot unlocked | `/tech/jobs` (`Decline`), Demo `2. 15m Timeout Fallback` |
| `REBOOK_REQUIRED` | `PATCH /api/bookings` (`rebook`) | Homeowner | `WAITING_TECH` | Rp 35,000 carried over (0 extra charge); new `+15m` SLA | `/bookings/fallback` (`1-Tap Rebook <Tech>`) |
| `ACCEPTED` | `POST /api/escrow` (`submit_quote`) | Technician | `QUOTE_SENT` | Server recalculates `total_quote` & `remaining_amount = total - 35k` | `/tech/active-job` (`Send Itemized Quote`) |
| `QUOTE_SENT` | Midtrans Stage 2 (`charge` + `webhook`/`status`) or `POST /api/escrow` (`approve_quote`) | Homeowner | `IN_PROGRESS` | `REPAIR_BALANCE` -> `HELD_IN_ESCROW` | `/bookings/quote` (`Approve & Pay`) |
| `QUOTE_SENT` | `POST /api/escrow` (`decline_quote`) | Homeowner | `DECLINED_PENDING_REPORT` | `INSPECTION_FEE` stays `HELD_IN_ESCROW` | `/bookings/quote` (`Decline Quote`) |
| `DECLINED_PENDING_REPORT` | `POST /api/escrow` (`submit_handover_report`) | Technician | `HANDOVER_COMPLETED` | `INSPECTION_FEE` -> `PAID_OUT` (Rp 35,000); slot unlocked | `/tech/inspection-report` (`Swipe to Release Rp 35,000`) |
| `IN_PROGRESS` | `PATCH /api/bookings` (`mark_complete`) | Technician | `PENDING_CONFIRMATION` | Sets `auto_release_at` (+48h); stores `completion_photo_url` | `/tech/active-job` (`Mark Repair Complete`) |
| `PENDING_CONFIRMATION` | `POST /api/escrow` (`confirm_complete`) | Homeowner | `COMPLETED` | All `HELD_IN_ESCROW` txs -> `PAID_OUT`; slot unlocked | `/bookings/complete` (`Swipe to Release Payment`) |
| `PENDING_CONFIRMATION` | `POST /api/escrow` (`report_issue`) | Homeowner | `DISPUTED` | All `HELD_IN_ESCROW` txs -> `DISPUTED` (frozen) | `/bookings/complete` (`Report an Issue` modal) |
| `DISPUTED` | `POST /api/escrow` (`withdraw_dispute`) | Homeowner | `PENDING_CONFIRMATION` | All `DISPUTED` txs -> `HELD_IN_ESCROW` | **NONE (Orphan Backend API)** — UI calls local-only `withdrawIssueReport()` |
| `IN_PROGRESS` / `PENDING_CONFIRMATION` / `COMPLETED` | `POST /api/escrow` (`submit_review`) | Homeowner | *(no state change)* | Requires Stage 2 paid (`409 REPAIR_BALANCE_UNPAID` otherwise); appends audit log | `/bookings/complete` (`Submit Review`) |

**Redirect / Alias Routes:**
- `/bookings/tracking` -> `redirect("/bookings")`
- `/tech/quote` -> `redirect("/tech/active-job")`
- `/tech/report` -> `redirect("/tech/inspection-report")`
- `/login` -> **404 Not Found** (Login lives at `/`)

---

## 2. Matriks Button-by-Button Test Result (Live Browser 430px & 440px, Light & Dark)

| Phase | Page | Button / Action | Expected | Actual (Observed) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A | `/` | Load Login page (430px Light) | Renders Login form, 0px overflow | `h1="Verified Home Repairs, Made Simple."`, overflow `0`, leaks `[]` | PASS |
| A | `/login` | Navigate directly to `/login` | Redirect to `/` or show login | Renders Next.js `404` page | FAIL (P2) |
| A | `/signup` | Toggle `Technician` / `Homeowner` role | Switches role fields cleanly | Both toggles respond cleanly, overflow `0` | PASS |
| A | `/demo` | `Reset Demo Data` -> `Homeowner` card | Resets Supabase pilot data & opens `/home` | Resets cleanly and navigates to `/home` | PASS |
| A | `/home` | `LightSwitchToggle` (Light -> Dark, 430px & 440px) | Switches `data-theme="dark"`, 0px overflow | Switched to `dark`, overflow `0` at both 430px & 440px | PASS |
| A | `/home` | Location Pill (`Kukusan, Depok`) | Opens `LocationPickerModal` with UU PDP & Depok fallback | Modal opened with UU PDP privacy & Depok fallback | PASS |
| A | `/home` | `FloatingHandyFAB` | Opens `HandyQuickChatSheet` | Chat sheet opened cleanly | PASS |
| A | `/home` | Service row `AC Repair` | Navigates to `/scan?category=AC` with AC pre-selected | Landed on `/scan?category=AC`, overflow `0` | PASS |
| A | `/scan` | `Use Sample Photo (AC Leak)` + `Plumbing` + `Analyze Issue` | Triggers Category Mismatch confirmation or `/api/triage` | Clicked cleanly; stayed on `/scan` when mismatch/triage pending (no JS crash) | PASS |
| A | `/diagnosis` | High Risk view + `Find Verified Technicians` | Shows `Safety Risk Score: X/100`, navigates to `/technicians?category=ac` | Score shown, navigated to `/technicians?category=ac`, overflow `0` | PASS |
| B | `/technicians` | Filter `Plumbing` / `AC Repair` + tap `Pak Budi` profile | Filters pros, opens `TechnicianTrustSheet` | Filter tabs & 3-Tier Trust Sheet opened cleanly | PASS |
| B | `/technicians` | `Continue to Payment` | Navigates to `/checkout` with selected tech & 2h slot | Navigated to `/checkout`, overflow `0` | PASS |
| B | `/checkout` | `Pay Rp 35,000` -> `MidtransPaymentSheet` -> Close `X` | Opens QRIS sheet, Close `X` opens `"Why are you cancelling?"` dialog | QRIS sheet opened, Close `X` opened 4-option cancel dialog, `Continue paying` returned to sheet | PASS |
| B | `/checkout` | Demo Drawer -> `Simulate Instant Pay` | Settles Stage 1 escrow & auto-redirects to `/bookings` | Settled cleanly, redirected to `/bookings`, `Payment Timeline` rendered, 0 enum leaks | PASS |
| B | `/bookings` | Reload while `WAITING_TECH` | Syncs from Supabase, shows countdown & masked address | Synced cleanly from server, address masked until accepted | PASS |
| B | `/bookings/fallback` | Demo `2. 15m Timeout Fallback` -> `1-Tap Rebook Mas Andi` | Transfers booking to backup tech without extra Rp 35k charge | Landed on `/bookings/fallback`; clicking `1-Tap Rebook` stayed on page if target slot conflicted/already rebooked; no `Cancel & Full Refund` option | FAIL (P1) |
| C | `/bookings/quote` | Demo `4. Itemized Quote Received` -> `Decline Quote` | Transitions to `DECLINED_PENDING_REPORT`, shows Handover notice | Transitioned cleanly, showed `"Quote Declined · Handover Report Required"` | PASS |
| C | `/bookings` | Visit `/bookings` while `DECLINED_PENDING_REPORT` | Should reflect declined/handover-pending state | **BUG:** Shows `"Waiting for Pak Budi"` + countdown + `"Exact address stays hidden until accepted"` | FAIL (P1) |
| C | `/tech/inspection-report` | `Or tap to submit report & release Rp 35,000` | Calls `submit_handover_report`, unlocks Rp 35k payout | Succeeded, showed `"Inspection Payout Unlocked"`, overflow `0` | PASS |
| C | `/home` | Active Booking card while `HANDOVER_COMPLETED` | Should open homeowner handover view | **BUG:** Card `href` points directly to `/tech/inspection-report` (technician route!) | FAIL (P0) |
| C | `/bookings/complete` | Demo `5. Repair Done` -> `Or tap to confirm repair complete` | Calls `confirm_complete`, releases escrow, shows `Payment Released` | Succeeded, showed `Payment Released to Pak Budi`, overflow `0` | PASS |
| C | `/bookings/complete` | `Report an Issue` button while `COMPLETED` | Should be hidden/disabled after escrow `PAID_OUT` | **BUG:** Button remains visible after `COMPLETED`; submitting hits `409 ALREADY_SETTLED` | FAIL (P1) |
| D | `/bookings/complete` | `Withdraw Local Note` button while `DISPUTED` | Should call `POST /api/escrow` (`withdraw_dispute`) & restore `PENDING_CONFIRMATION` | **BUG:** Only mutates local React state; `dbStatus === "DISPUTED"` keeps UI permanently stuck in Disputed banner (`P0`) | FAIL (P0) |
| D | `/tech/jobs` & `/tech/active-job` | View technician screens while `DISPUTED` | Should show dispute/frozen payout banner | **BUG:** `DISPUTED` maps to `bookingStage="completed"`; tech sees `"Completion Proof Uploaded — Waiting for Rani"` with zero dispute alert | FAIL (P1) |
| D | `/tech/schedule` | Day tabs (`Today`/`Tomorrow`) + `Edit` Weekly Hours modal | Switches days & opens/closes working hours sheet | All tabs and modal open/close cleanly, overflow `0` | PASS |
| D | `/tech/jobs` | Dark Mode `LightSwitchToggle` + 440px viewport | Switches to Dark Mode cleanly with 0px overflow | `theme=dark`, overflow `0` at 440×956, leaks `[]` | PASS |

---

## 3. Daftar Temuan Bug & Celah Flowchart (Prioritas P0 / P1 / P2)

### P0 — Blocker / Dead-End

1. **`withdraw_dispute` Backend API Tidak Terhubung ke UI -> Tombol "Withdraw Local Note" Macet Permanen**
   - **Lokasi:** [DemoAppProvider.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/components/DemoAppProvider.tsx#L2303-L2313), [complete/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/complete/page.tsx#L162-L163) & [L407-L413](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/complete/page.tsx#L407-L413), [app/api/escrow/route.ts](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/api/escrow/route.ts#L936-L1033)
   - **Akar Masalah:** PR #2 F2 sudah membangun `POST /api/escrow` (`action: "withdraw_dispute"`, teruji di G23), namun `withdrawIssueReport` di `DemoAppProvider` hanya mengubah state lokal React (`completionStatus: "pending_confirm"`). Karena `complete/page.tsx` menghitung `isDisputed = dbStatus === "DISPUTED" || completionStatus === "disputed"`, `dbStatus` dari server tetap `"DISPUTED"` sehingga mengklik tombol **"Withdraw Local Note"** tidak mengubah tampilan sama sekali (dead-end), dan jika berhasil lanjut ke `confirm_complete` akan ditolak `409 INVALID_STATE_TRANSITION`.

2. **Homeowner Dilempar ke Route Teknisi (`/tech/inspection-report`) Setelah Decline Quote / Handover Completed**
   - **Lokasi:** [home/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/home/page.tsx#L97-L98), [quote/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/quote/page.tsx#L410-L419)
   - **Akar Masalah:** Belum ada halaman Handover Review khusus Homeowner. Akibatnya:
     - Di `/home`, saat `bookingStage === "handover_completed"`, klik kartu Active Booking melempar Homeowner langsung ke `/tech/inspection-report` (tanpa switch role, tombol Back-nya menuju `/tech/jobs`).
     - Di `/bookings/quote`, saat `DECLINED_PENDING_REPORT` / `HANDOVER_COMPLETED`, tombol `"Open Diagnostic Handover Report →"` secara paksa memanggil `setActiveRole("technician")` dan membuka form upload teknisi.

---

### P1 — Flow / Logic Gap (Termasuk Orphan Backend API & Sync Gap)

1. **Orphan / Partially Wired PR #2 Backend Features:**
   - **`withdraw_dispute`:** 100% orphan di client (lihat P0 #1).
   - **Retry QRIS / VA Re-charge setelah `EXPIRED` / `FAILED` (G21):** Backend `POST /api/payments/midtrans/charge` sudah menghasilkan `gateway_order_id` unik untuk re-charge setelah `EXPIRED`/`FAILED`, tetapi [MidtransPaymentSheet.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/components/MidtransPaymentSheet.tsx#L346-L363) hanya menampilkan tombol `"Try Again"` saat `chargeError && !charge`. Jika `Check Payment Status` mengembalikan `expire`/`cancel`/`deny`/`failure` (atau timer `qrisSeconds === 0`), UI hanya menampilkan pesan `"Complete payment in Midtrans Simulator, then check again"` tanpa tombol **"Generate New QRIS / Retry Payment"**.
   - **Bearer Auth Header tidak dikirim pada mutasi client:** [lib/authGuard.ts](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/lib/authGuard.ts) & G19 mendukung `Authorization: Bearer <token>` untuk ownership guard, tetapi `DemoAppProvider.tsx` hanya mengirim Bearer token ke `/api/auth/sync-profile` — belum ke `/api/bookings`, `/api/escrow`, `/api/schedule`, atau `/api/payments/midtrans/*`.

2. **Desinkronisasi Status di `/bookings` saat `DECLINED_PENDING_REPORT` & `HANDOVER_COMPLETED`**
   - **Lokasi:** [bookings/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/page.tsx#L62-L66) & [L197-L254](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/page.tsx#L197-L254)
   - **Dampak:** Karena `techAccepted` hanya memeriksa `accepted | quote_sent | in_progress | completed`, ketika status adalah `DECLINED_PENDING_REPORT` atau `HANDOVER_COMPLETED`, halaman `/bookings` menampilkan `"Waiting for Pak Budi"`, countdown timer, dan `"Exact address stays hidden until accepted"` — serta tidak ada tombol CTA menuju Handover Report.

3. **Teknisi Buta terhadap Status `DISPUTED` & `COMPLETED` (`mapDbStatusToStage` Collapse)**
   - **Lokasi:** [DemoAppProvider.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/components/DemoAppProvider.tsx#L567-L570), [tech/jobs/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/jobs/page.tsx#L227-L228), [tech/active-job/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/active-job/page.tsx#L321-L331)
   - **Dampak:** `PENDING_CONFIRMATION`, `COMPLETED`, dan `DISPUTED` semuanya dipetakan ke `bookingStage === "completed"`. Akibatnya, saat Homeowner mengajukan dispute (`DISPUTED`), sisi Teknisi di `/tech/jobs` dan `/tech/active-job` tetap menampilkan `"Completion Proof Uploaded — Waiting for Rani to confirm"` tanpa pemberitahuan bahwa payout sedang dibekukan.

4. **Tombol `"Report an Issue"` Tetap Muncul Setelah `COMPLETED` (`PAID_OUT`)**
   - **Lokasi:** [complete/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/complete/page.tsx#L378-L384)
   - **Dampak:** Setelah dana sudah dirilis (`COMPLETED`), tombol `"Report an Issue"` masih aktif di banner sukses. Jika user mengirim laporan, backend menolak dengan `409 ALREADY_SETTLED` (seharusnya diganti `"Contact Support"` / buka Handy Chat).

5. **`/tech/active-job` Masih Menampilkan Quote Builder & `"Send Itemized Quote"` di Luar State `ACCEPTED`**
   - **Lokasi:** [tech/active-job/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/active-job/page.tsx#L332-L499)
   - **Dampak:** Jika teknisi membuka `/tech/active-job` saat status `DECLINED_PENDING_REPORT`, `HANDOVER_COMPLETED`, `REBOOK_REQUIRED`, atau `idle`, form Quote Builder dan tombol `"Send Itemized Quote"` tetap tampil dan akan menghasilkan `409 INVALID_STATE_TRANSITION` saat diklik.

6. **Celah `/bookings/fallback`: Tidak Ada Jalur "Cancel & Instant Full Refund" & Link "Browse All" Mengarah ke Charge Baru**
   - **Lokasi:** [fallback/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/fallback/page.tsx#L250-L257) vs copy di [handy-chat/route.ts](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/api/handy-chat/route.ts#L127)
   - **Dampak:** Handy Chat menjanjikan opsi `"instant full refund"` saat 15m SLA timeout, tetapi `/bookings/fallback` tidak menyediakan tombol Refund/Cancel. Selain itu, link `"Browse All Verified Depok Technicians"` membuka `/technicians` -> `/checkout` yang membuat booking baru dan menagih Rp 35,000 ulang.

---

### P2 — UX / Copy / Visual Polish

1. **Route `/login` Menghasilkan 404:** Banyak user/penguji mencoba `/login`, namun halaman login berada di `/`. Tambahkan redirect tipis `/login` -> `/` jika diperlukan.
2. **Copy Mismatch Nominal di `/bookings/complete` (`isInProgress`):** [complete/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/complete/page.tsx#L467) menulis `"Remaining balance (${formatRupiah(totalPaid)})"` — menampilkan total quote (`Rp 185,000`), bukan `balanceAfterCredit` (`Rp 150,000`).
3. **Hardcoded Demo Metadata di Sisi Teknisi:** `Margonda, Depok`, `42 jobs · 4.9`, dan `Rani (Homeowner)` masih hardcoded di [tech/jobs/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/jobs/page.tsx#L146) & [L170](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/jobs/page.tsx#L170) serta [tech/active-job/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/active-job/page.tsx#L186).
4. **Online/Offline Toggle di `/tech/jobs` & `/profile` Bersifat Lokal:** `setIsOnline` belum menyinkronkan ketersediaan teknisi ke Supabase.
5. **Label Event `EscrowAuditTrail`:** [EscrowAuditTrail.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/components/EscrowAuditTrail.tsx#L43-L53) belum memiliki label khusus untuk `withdraw_dispute`, `submit_quote`, `decline_quote`, `submit_review` (masih mengandalkan fallback underscore-to-space).
6. **Pesan Error `INVALID_ACTION` di `/api/escrow`:** [app/api/escrow/route.ts](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/api/escrow/route.ts#L121) lupa mencantumkan `submit_review` dalam string daftar aksi valid.

---

## 4. Titik Tempel Terbersih untuk Rencana Batch 10A

| Fitur Batch 10A | Titik Tempel UI Terbersih | Kontrak State / API yang Dibutuhkan | Catatan Integrasi |
| :--- | :--- | :--- | :--- |
| **1. Pre-Arrival Safety Chat saat `ACCEPTED`** | - Homeowner: [app/bookings/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/page.tsx) (card/CTA tepat di bawah Address Unlocked banner saat `bookingStage === "accepted"`).<br>- Technician: [app/tech/active-job/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/tech/active-job/page.tsx) (CTA di Customer & Safety Brief card).<br>- Drawer reusable menggunakan `FloatingBottomSheet` (sepola `HandyQuickChatSheet`). | Tabel/kolom `booking_messages` (atau JSONB ringan pada `bookings`) + `GET/POST /api/bookings/messages` scoped ke `booking_id` saat `status IN ('ACCEPTED','QUOTE_SENT','IN_PROGRESS')`. Quick-reply safety chips (mis. `"Matikan MCB dulu"`, `"Saya sedang di jalan"`). | Jangan bentrok dengan `FloatingHandyFAB` (`z-[70]`); buka lewat tombol eksplisit `"Chat with <Tech/Homeowner>"`. |
| **2. Online Pro Consult (Low-Risk)** | - [app/diagnosis/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/diagnosis/page.tsx#L121-L146) & [L241-L254](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/diagnosis/page.tsx#L241-L254): Tepat di bawah blok `!isHazard` (`Low Safety Risk`), tampilkan opsi sekunder **"Online Pro Consult (Rp 15,000)"** berdampingan/di bawah CTA primer **"Find Verified Technicians (Rp 35,000 On-Site)"**. | Mode konsultasi ringan (mis. `service_mode: 'onsite' | 'online_consult'` atau route `/consult` dengan 15-min chat/video guidance + upgrade credit ke on-site inspection jika ternyata perlu kunjungan). | Pastikan **diblokir/disembunyikan** saat `isHazard === true` (High Risk wajib on-site verified pro demi safety guardrail G12/G13). |
| **3. `HANDOVER_REVIEW` (Swipe vs Report Issue)** | - Route baru khusus Homeowner: `/bookings/handover` (atau mode khusus di `/bookings/quote` tanpa `setActiveRole("technician")`).<br>- Perbaiki link di [app/home/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/home/page.tsx#L97-L98), [app/bookings/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/page.tsx), dan [app/bookings/quote/page.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/app/bookings/quote/page.tsx#L410-L419) agar mengarah ke `/bookings/handover`.<br>- Gunakan komponen existing `SwipeToConfirm` + `ReportIssueModal`. | Tambah state DB `HANDOVER_REVIEW` antara `DECLINED_PENDING_REPORT` dan `HANDOVER_COMPLETED`:<br>1) Tech `submit_handover_report` -> `HANDOVER_REVIEW` (Rp 35k tetap `HELD_IN_ESCROW`).<br>2) Homeowner Swipe -> `confirm_handover` -> `HANDOVER_COMPLETED` (Rp 35k `PAID_OUT`).<br>3) Homeowner `report_issue` -> `DISPUTED` (dan wire `withdraw_dispute` untuk kembali ke `HANDOVER_REVIEW` / `PENDING_CONFIRMATION`). | Sekaligus menutup P0 #1 (`withdraw_dispute`), P0 #2 (Homeowner dilempar ke `/tech/inspection-report`), dan P1 #2 (`/bookings` state sync). |
| **4. MCB Breaker Lever Switch** | - Pengganti/upgrade langsung pada [components/LightSwitchToggle.tsx](file:///Users/evanskano/Documents/KULIAH/LOMBA%20GDGOC%20ITB%202026/toolmate-stack2026/components/LightSwitchToggle.tsx) (dipasang di bagian paling bawah `/home` dan `/tech/jobs`, sudah wired ke `useTheme()`). | Zero backend change — cukup ganti visual 2.5D wall toggle menjadi tuas MCB breaker taktil (ON/OFF industrial-safe housing, tetap pakai `role="switch"`, `aria-checked`, dan `toolmate-theme` localStorage). | Pertahankan tinggi/clearance bawah (`pb-12` / `pb-28`) agar tidak bertabrakan dengan `BottomNav` atau `FloatingHandyFAB` di 430px & 440px. |
