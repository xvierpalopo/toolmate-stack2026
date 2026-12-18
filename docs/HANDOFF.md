# ToolMate Session Handoff (Batch 14E: Micro-Polish, Gemini 2.0 Cleanup & Technician Web Guide)

Status: done on `main`, uncommitted. 0 SQL migrations, 0 npm packages, 0 Gemini calls (the eval was only run with `--self-test`). No edits to `lib/safetyRules.ts`, `eval/images/**`, `eval/predictions.csv`, `eval/eval_summary.json`, `eval/threshold_sweep.csv`, `eval/cost_sensitivity_curve.png`, `supabase/**`, `design/**`, `video-demo/Voice/**`, `eslint.config.mjs`, `.env.local`. No git commit/push/reset/checkout.

Gates (2026-12-15): `npm run test:guardrails` 121/121, `npx tsc --noEmit` 0 errors, `npx eslint app components lib types` 0 errors / 20 warnings, `npm run build` exit 0.

## What changed
- **`.gitignore`.** Removed the `eval/threshold_sweep.csv` and `eval/cost_sensitivity_curve.png` lines, so the cost curve in `README.md` will show on GitHub once the user pushes. `git check-ignore` on both now prints nothing. Added `*.xlsx` / `*.xls` so the survey spreadsheet (PII) can never be tracked; `.env*` / `.env.local` rules are unchanged. This closes 14D open item 1.
- **`gemini-2.0-flash` removed** (it returns 404 now) from `getTriageModels()` in `app/api/triage/route.ts`, `getHandyChatModels()` in `lib/consultDefaults.ts`, and `FALLBACK_MODELS` plus the self-test in `eval/run_eval.py`. Chain is now `GEMINI_MODEL` or `gemini-3.5-flash`, then `gemini-3.1-flash-lite`, then the local deterministic fallback. Both routes keep the 4500 ms timeout. `python3 eval/run_eval.py --self-test` passes.
- **Technician guide on `/tech/jobs`.** New `components/TechQuickGuideCard.tsx`: a thin 3-step card under the KPI strip (go Online and read the summary and hazard warning; check location and send an itemized quote for approval; upload a finished-work photo so the protected Rp 35,000 and repair fee are paid out). One tap on X hides it; the state lives in `localStorage` key `toolmate_tech_guide_dismissed` (read via the existing `useStorageFlag`, so SSR renders nothing and there is no hydration mismatch). A new `Guide` / `Panduan` button next to `Quick Tour` / `Tur Singkat` brings it back and scrolls to it. Demo Reset clears the key unless tour flags are preserved.
- **Tests.** G73 now expects `gemini-2.0-flash` absent and `gemini-3.1-flash-lite` present. New G119 (no 2.0 in any chain, 4500 ms kept), G120 (`.gitignore` unblocks eval charts, keeps `*.xlsx` and `.env.local` ignored), G121 (guide card wiring).

## Open items
1. 14D items 2-5 still stand (prompt says `< 60` while cached predictions used `< 40`; English DB summaries in `id` mode on tech pages; team contribution lines; root non-code files).
2. The user still has to `git add` the two eval artifacts and push manually.

---

# ToolMate Session Handoff (Batch 14B-2B: PDF Review Revisions)

Recorded after the fact in Batch 14E from the code and guardrails G116-G118.

- **`/diagnosis` re-scan (option 1).** "Re-upload Photo / Edit Issue" (`Unggah Ulang Foto / Koreksi Masalah`) calls `invalidateTriage()` in `DemoAppProvider`, which resets the triage result and `hasActiveScan`; the page then redirects to `/scan`, which calls `/api/triage` again. The old AI result can no longer be reused after the issue changes. The "Ubah Detail Masalah" path is gone.
- **Password reset timers.** `lib/auth.ts` exports `PASSWORD_RESET_LINK_TTL_MINUTES = 60` and `PASSWORD_RESET_RESEND_COOLDOWN_SECONDS = 60`. `/auth/forgot-password` shows the link lifetime and a live resend countdown (also honours `retry-after`); `/auth/reset-password` shows the lifetime.
- **`/tech/jobs` simplified.** Less text, "Ruang Kerja" removed, the job card ends with one "Open Job Details →" / "Buka Detail Tugas →" link.
- **Admin technician performance.** New `components/AdminTechPerformancePanel.tsx` inside `/admin`, with customer reviews ("Ulasan Pelanggan") and report/sanction history ("Riwayat Laporan & Sanksi").
- **Terms.** Admin uses "Kendala & Mediasi" (no more "Sengketa" / "Keberatan"). Also: pending-verification gate copy ("Tahapan Verifikasi", "Muat Ulang Status", "Area Kerja"), UU PDP (UU No. 27/2022) consent on signup, no "Basis" in the base picker, "dipotong dari" wording in onboarding, "Tampilkan Tombol Cepat Handy" in preferences.

---

# ToolMate Session Handoff (Batch 14B-2A: Homeowner Native i18n & UX Revisions)

Recorded after the fact in Batch 14E from the code and guardrails G111, G113-G115.

- **Bridge removed.** `components/LocaleTextBridge.tsx` (MutationObserver) and `lib/idPhrases.ts` are deleted. Indonesian now comes only from `useLanguage()` (`t` / `tr`) and `lib/i18n.ts`.
- **10 Homeowner routes migrated natively,** each with `data-i18n-native="true"`: `/home`, `/scan`, `/diagnosis`, `/technicians`, `/checkout`, `/bookings`, `/bookings/fallback`, `/bookings/quote`, `/bookings/handover`, `/bookings/complete`, plus their shared components.
- **`components/HomeownerStepIndicator.tsx`** on `/scan`, `/diagnosis`, `/technicians` and `/checkout`.
- **`/checkout` hard cue** (`data-testid="checkout-fee-deduction-cue"`) that the Rp 35,000 inspection fee is deducted from the final bill.
- **Report naming.** On `/checkout` (and `/diagnosis`), direct on-site bookings attach "Consultation Report" / "Laporan Konsultasi"; bookings escalated with Online Tech Consultant credit (`consultCredit > 0`) attach "Pre-Visit Job Brief" / "Ringkasan Tugas Pra-Kunjungan" (matching `/tech/active-job`).
- **Terminology.** "Biaya Pengecekan", "Pesan Teknisi", "Mulai Konsultasi Online", "Rekomendasi", "Pengalaman", "Pilih Jadwal Kedatangan". Banned: "Biaya Survei", "Kering & Teruji", "Mulai Konsultan", "Membantu di:". Also: "Pesanan #" on `/bookings`, "mnt" ETA on the map, "Laporan Diagnosa" on handover, waiting state with a clock on the completion proof card, dashed border in the pro chat.

---

# ToolMate Session Handoff (Batch 14D: Hazard Threshold Calibration, Eval Cleanup & Final Docs)

Status: done on `main`, uncommitted. 0 SQL migrations, 0 npm packages, 0 Gemini re-runs, 0 edits in `app/**`, `components/**`, `supabase/**`, `design/**`, `video-demo/Voice/**`, `eslint.config.mjs`, `.env.local`. No git commit/push/reset/checkout.

Gates (2026-12-15): `npm run test:guardrails` 118/118, `npx tsc --noEmit` 0 errors, `npx eslint app components lib types` 0 errors / 20 warnings, `npm run build` exit 0 (56/56 static pages).

## What changed
- **Eval folder.** There was no `eval/eval/` on disk; the duplicate was `eval/eval-20261215T095258Z-1-001.zip` (25.7 MB, byte-identical to the extracted `eval/` contents, checked with `diff -rq`). Deleted the zip and `.DS_Store`. Kept the file names `run_eval.py` actually reads and writes (`predictions.csv`, `eval_summary.json`) rather than the older `raw_predictions.csv` / `summary_metrics.json` names.
- **Photos.** 29 photos resized to 1024 px max side, JPEG q82 (`sips`), then APP1/APP13/COM segments stripped with a stdlib script (EXIF/XMP/IPTC/GPS gone, ICC kept). All 29 decode. `eval/` went from 49 MB to 3.7 MB (images 24 MB to 3.2 MB). No source photo had GPS or a rotated orientation tag.
- **New `eval/source.txt`.** It did not exist; written from the Batch 14D brief (26 team photos with some Gemini hazard edits, `plumbing_h_1` fully synthetic, `plumbing_nh_3` by aamir dukanwala and `electrical_nh_3` by Paul Seling on Pexels).
- **`eval/README.md`** rewritten with results and real file names. `eval/eval_summary.md` row label "Produksi Saat Ini" renamed to "Provisional Sebelumnya" (numbers untouched).
- **Threshold.** `lib/safetyRules.ts` `OPTIMAL_HAZARD_THRESHOLD` 40 to 60. `eval/run_eval.py` mirror set to 60, with `PROVISIONAL_HAZARD_THRESHOLD = 40` kept for the comparison row; self-test updated and passing.
- **Tests.** G13 expects 60 and cross-checks `eval/eval_summary.json` (`recommended_threshold_int`, 29 samples, FN 0). G87 now expects zero `[TBD]`, `τ* = 0.60` in README, and no `45-photo` / `tau* = 40` in README or FLOWCHART.
- **Docs.** README: closed the last `[TBD]`, results table, embedded cost curve, Farabi Azzam credit, n = 22 survey section, team contributions, Pexels/synthetic attribution, 3-part AI disclosure, eval limits, progress rows, 118/118. FLOWCHART: threshold and limitations rows synced to 60 / 29 photos. `.env.example`: `NEXT_PUBLIC_SITE_URL` (used by `app/api/auth/forgot-password/route.ts`).

## Eval facts (Farabi Azzam, 29 photos)
- AC 10 (5 H / 5 NH), Electrical 9 (5 / 4), Plumbing 10 (2 / 8): 12 H, 17 NH.
- `tau* = 0.60`, plateau [0.55, 0.65] for `w_FN` 10 and 5 (`w_FP = 1`). TP 12, FN 0, FP 1, TN 16.
- Recall 100.00%, precision 92.31%, binary accuracy 96.55% (28/29), category accuracy 93.10% (27/29, both misses still High Risk).
- Cost 3 to 1 vs 0.50 (-66.67%), 4 to 1 vs 0.40 (-75.00%).
- `models_used_breakdown`: `gemini-3.5-flash` 9, `gemini-3.1-flash-lite` 20 (fallback). Disclosed in README.

## Survey (n = 22)
AC top category 72.7%; 95.5% fear "harga tembak"; Rp 35,000 deposit validated (>90%, Van Westendorp); Rp 15,000 consult is an intro pilot rate with room to Rp 20,000-25,000; 40.9% unsure whether the deposit is deducted from the final bill.

## Open items
1. `.gitignore` lines 57-58 ignore `eval/threshold_sweep.csv` and `eval/cost_sensitivity_curve.png`, so the README image breaks on GitHub unless those lines are removed or the files are `git add -f`'d. `.gitignore` was outside this batch's edit zone.
2. The `/api/triage` prompt interpolates the threshold (`hazard_score < ${OPTIMAL_HAZARD_THRESHOLD}`), so production now says `< 60`, while the cached eval predictions were made with `< 40` in the prompt.
3. Batch 14B-1 leftover: English AI triage summaries stored in the DB still show in `id` mode on `/tech/jobs` and `/tech/active-job`. Batch 14B-2A/2B details were not in XERJ or this file; add them if needed.
4. README team contribution lines were written from roles; each member should confirm theirs.
5. Root non-code files (tracked): `01A_Login.pdf` 6.1 MB, `Referensi/` 17 MB, two `ToolMate AI Repair Payment Flow-*.png` (948 KB, 656 KB), `daftar_revisi_proposal_technical_design_appendix_a_c.md`, `LOGO.png`. Not deleted; user decides.

---

# ToolMate Session Handoff (Batch 11F-E2E-Demo-Smoke: Live Demo Final Day Verification & Pre-τ* Code-Freeze)

Status: Part 5/5 (`11F-E2E-Demo-Smoke`) is complete on `main` and the repo is ready for pre-`τ*` code-freeze (0 new SQL migrations, 0 new npm packages, 0 untracked `.png` files in the repo, 0 edits in forbidden zones, no git commit/push/reset/checkout). All 4 CLI gates passed (`npm run test:guardrails` 87/87, `npx tsc --noEmit` 0 errors, `npx eslint app components lib types` 0 errors / 19 warnings, `npm run build` 55/55).

## Live Demo E2E Smoke Matrix (390x844, Built-in Antigravity Browser, Screenshots in `/tmp/toolmate-smoke-11f/`)
- **Smoke A — Demo Reset & Clean Start: PASS** (`POST /api/demo/reset` HTTP 200, `/home` clean reset, `"Not sure yet? Ask Handy AI"` opens `HandyQuickChatSheet` stably with micro-disclaimer, 0 console/page errors, 0 HTTP 4xx/5xx).
- **Smoke B — High-Risk Safety Gate: PASS** (`HandyQuickChatSheet` gas hazard & `/scan` -> `/diagnosis` electrical sparks triggered deterministic Coral Red High-Risk banners, passive stabilization only, active `tel:112`/`tel:113`/`tel:123` links >=44px, and Online Tech Consultant server-locked with 0 bypass links).
- **Smoke C — Low-Risk Online Tech Consultant (Rp 15,000) + 100% Credit: PASS** (live Midtrans Sandbox QRIS settlement for `TM-CONS-...` Rp 15,000, `OnlineConsultSheet` 100% human-to-human chat with 0 AI auto-reply & `FloatingHandyFAB` hidden, Technician Pak Budi claimed & replied in `/tech/jobs` **Online Consult** tab, homeowner escalated to `/technicians` -> `/checkout` showing `-Rp 15,000` credit and Stage 1 **`Rp 20,000`** with `FloatingHandyFAB` hidden).
- **Smoke D — On-Site Booking, 2-Stage Escrow, Handover Report & Schedule: PASS** (live Midtrans Sandbox Stage 1 settlement at **`Rp 20,000`**, Pak Budi accepted & sent `Rp 185,000` itemized quote with server-enforced Stage 2 **`Rp 150,000` = `total - 35,000`**, live Midtrans Sandbox Stage 2 settlement -> `IN_PROGRESS` -> completion proof -> `COMPLETED` / `PAID_OUT`, Decline/Handover Report routes `/tech/inspection-report` & `/bookings/handover` rendered cleanly, `/tech/schedule` loaded HTTP 200, and final `Reset Demo Data` restored a clean pilot slate with 0 HTTP 4xx/5xx and 0 console errors).
- **Smoke E — Minimal Auto-Fixes:**
  - `app/tech/jobs/page.tsx`: prevented `"Open Active Job Workspace →"` from resolving to `/tech/jobs` during brief role-switch hydration (`dbStatus === null`).
  - `lib/scheduleConfig.ts`: added per-technician in-flight serialization (`inFlightSlotEnsure`) in `ensureUpcomingSlotsForTechnician` so concurrent `GET` requests never double-insert upcoming 7-day slots.

## Pre-τ* Code-Freeze Audit
- `grep -n "TBD" README.md`: exact **1 line** (line 66, Farabi Azzam `τ*` & 45-photo evaluation metrics).
- Legacy `ADMIN_ACCESS_PIN`: **0 references** across `app/**`, `components/**`, `lib/**`, `types/**`, `.env.example` (only asserted absent in `tests/guardrails.test.ts` G87).
- Stale `8s` timeouts: **0 references** in `README.md` and `docs/FLOWCHART.md`.
- Untracked `.png` files in repo: **0** (62 smoke screenshots archived in `/tmp/toolmate-smoke-11f/`).
- Forbidden zones: **0 modifications**.

## Remaining Items Before Final Pitch
1. Quick manual Incognito Production visual check of post-login `/admin` tabs (`Pending Review`, `Verified`, `DynamicKtpSpecimenCard`, `AdminProfileModal`).
2. Integrate final calibrated `τ*` and 45-photo evaluation metrics from Farabi Azzam into `lib/safetyRules.ts` and the 1 remaining `[TBD]` on line 66 of `README.md`.
3. Update Final Day Study Guide `.docx` after `τ*` integration.

---

# ToolMate Session Handoff (Batch 11E-Hygiene, 11E-Guardrails/Submission & 11F-Visual-QA)

Status: Parts 2/5 (`11E-Hygiene`), 3/5 (`11E-Guardrails & Submission Audit`), and 4/5 (`11F-Visual-QA`) are complete on `main` with 0 new SQL migrations, 0 new npm packages, 0 untracked `.png` files in the repo, and no git commit, push, reset, or checkout. All 4 CLI gates passed (`npm run test:guardrails` 87/87, `npx tsc --noEmit` 0 errors, `npx eslint app components lib types` 0 errors / 19 warnings down from 35, `npm run build` 55/55).

## Summary of Changes
- **1. Batch 11E-Hygiene & Technical Quality (`.env.example`, `app/checkout/page.tsx`, `components/DemoAppProvider.tsx`, `app/demo/page.tsx`, `app/home/page.tsx`, `components/{BankLogo,FloatingHandyFAB,HandyMascot,HandyOrbitHero,HandyQuickChatSheet,ToolParadeLoader,DemoToolsDrawer}.tsx`, `lib/{handyContext,demoFallback}.ts`):**
  - Removed deprecated `ADMIN_ACCESS_PIN` comment from `.env.example` (verified 0 references across `app/**`, `components/**`, `lib/**`, `types/**`, `tests/**`, `.env.example`) and added optional `GEMINI_MODEL` placeholder alongside `ADMIN_ALLOWED_EMAILS` and `ADMIN_SESSION_SECRET`.
  - Reduced ESLint warnings from **35 -> 19** (0 errors): fixed all 8 `react-hooks/exhaustive-deps` warnings (`persistCheckoutDraft` wrapped in `useCallback` in `app/checkout/page.tsx`; `authFetch` and `handleMutationFailure` added to 7 `useCallback` arrays in `components/DemoAppProvider.tsx`) and converted 8 fixed-size static local `<img>` elements to `<Image unoptimized />`. Intentionally kept 19 dynamic/upload/`blob:`/`data:`/Midtrans QRIS/`onError`-fallback `<img>` warnings untouched (1 in forbidden `app/signup/page.tsx`) to avoid layout/camera/preview regressions without adding mass `eslint-disable` comments.
  - Cleaned remaining UI jargon/copy leaks: removed `"Supabase"` from reset error copy (`components/DemoAppProvider.tsx`), replaced `"Sandbox Mode"` with plain test-payment wording (`lib/handyContext.ts`, `lib/demoFallback.ts`, `app/api/handy-chat/route.ts`), replaced `"15-Min Timeout Fallback"` with `"15-Min Timeout Rebook"` (`components/DemoToolsDrawer.tsx`), and removed hardcoded `"Mas Andi"` / inaccurate immediate-release wording in `lib/handyContext.ts` & `lib/demoFallback.ts`.
- **2. Batch 11E-Guardrails & Submission Audit (`tests/guardrails.test.ts`, `README.md`):**
  - Preserved `G1–G84` intact and added **`G85–G87`** (**87/87 passing**): `G85` (real uploaded KTP vs deterministic cross-city Dynamic KTP Specimen, `/admin` `object-contain` wiring, intact `/signup` & `/api/auth/upload-ktp`), `G86` (shared `lib/technicianExperience.ts` across `/admin` & `/technicians`, unmodified `service_radius_km`, Arman != Dadan avatar, `BNSP Certified`, safe phone/`wa.me` guard), and `G87` (0 `ADMIN_ACCESS_PIN` refs, 0 forbidden dev jargon in UI copy, 0 stale `8s` timeouts, exact 1 `[TBD]` in `README.md`).
  - Audited `README.md` for STACK 2026 Final Day compliance: updated guardrails to `87/87 passing`, added Dynamic KTP Specimen vs real KTP upload disclosure, uniform `4.5s` AI model timeout, and post-hackathon `ON DELETE CASCADE` `public.profiles` trigger roadmap; kept exact 1 `[TBD]` (line 66, Farabi Azzam `τ*` & 45-photo metrics) and 0 `8s` refs across `README.md` and `docs/FLOWCHART.md`.
- **3. Batch 11F-Visual-QA (390x844 Light & Dark + 1440x900 `/admin`, screenshots archived in `/tmp/toolmate-qa-11f/`):**
  - Auto-fixed 7 real issues discovered during live browser inspection and re-verified with follow-up screenshots:
    1. `lib/consultDefaults.ts`: replaced `import { randomUUID } from "node:crypto"` with universal `globalThis.crypto.randomUUID()` to fix Webpack client bundle HTTP 500 in `next dev`.
    2. `app/scan/page.tsx`: fixed Dark Mode white-on-white `"Sample: AC Leak"` photo badge contrast (`bg-[var(--bg-card)]/95 border border-[var(--border-subtle)]`).
    3. `app/api/handy-chat/route.ts` & `components/HandyQuickChatSheet.tsx`: expanded Indonesian/English issue cues, preserved multi-turn follow-up `"issue"` intent so Turn 1–2 subtle CTA and Turn 3+ firm escalation card render reliably without locking input, and stripped raw `**bold**` markdown asterisks.
    4. `app/api/technicians/route.ts`: queried active bookings by `technician_id` instead of 500+ `slot_id`s to eliminate PostgREST URI-too-long HTTP 500 on live 7-day availability.
    5. `app/api/demo/reset/route.ts`: chunked bulk `.delete().in(...)` calls into batches of 50 to fix Warp/PostgREST header-too-large HTTP 500 during Demo stage jumps.
    6. `components/DemoAppProvider.tsx`: removed `refreshBookings` clobbering inside `prepareDemoStage("online_consult")` so Demo Preset 0 stays Low Risk (`12/100`) on `/diagnosis`.
    7. `components/CompletionProofCard.tsx`, `app/bookings/complete/page.tsx`, `app/home/page.tsx`, `app/demo/page.tsx`, `components/BankLogo.tsx`: improved Dark Mode `"Dry & Tested"` badge contrast, added `whitespace-nowrap` to `"Rp 150,000"` total, prevented `"Rp 35,000"` truncation on `/home` service rows, and cleared Next.js `<Image>` LCP/aspect-ratio dev warnings.
  - Verified Light & Dark Mode across `/demo`, `/home`, `HandyQuickChatSheet` (micro-disclaimer, FAQ, Turn 1–3, gas hazard + `tel:112/113/123` >=44px), `/scan`, High-Risk `/diagnosis` (`tel:112/113/123` 48.5px), `/technicians` (Browse & Booking Modes, 7-day WIB strip, live HTTP 200), `/checkout` & `MidtransPaymentSheet` (QRIS/VA, FAB hidden), `/bookings`, `/bookings/quote`, `/bookings/handover`, `/bookings/complete`, `/tech/jobs` (On-Site & Online Consult tabs), and `/tech/schedule` (Weekly Hours & Upcoming 7 Days) with 0px horizontal overflow and 0 browser console errors.
  - `/admin` Desktop `1440x900` status: **`DEFERRED_MANUAL_ADMIN_VISUAL_CHECK`** (login gate verified clean with 0px overflow, 0 dev jargon, 0 console errors; credentials not guessed per security rule).

---

# ToolMate Session Handoff (Batch 11E-Admin-Polish: Dynamic KTP Specimen Card & Pilot Data Consistency)

Status: Batch 11E-Admin-Polish is complete on `main` with 0 new SQL migrations, 0 new npm packages, 0 new image assets, and no git commit, push, reset, or checkout. All 4 CLI gates passed (`npm run test:guardrails` 84/84, `npx tsc --noEmit` 0 errors, `npx eslint app components lib types` 0 errors, `npm run build` 55/55).

## Summary of Changes in Batch 11E-Admin-Polish
- **1. Real KTP Upload vs Dynamic KTP Specimen (`lib/ktpSpecimen.ts`, `components/DynamicKtpSpecimenCard.tsx`, `app/admin/page.tsx`, `app/api/admin/technicians/route.ts`):**
  - Left `/signup` and `/api/auth/upload-ktp` untouched. Added `isRealUploadedKtpUrl` to distinguish real uploaded KTP images (e.g. Supabase Storage public URLs) from empty values, unrenderable `storage://` references, or static demo specimen paths (`/assets/...`, `/demo/...`, `ktp-specimen`).
  - Real uploaded KTPs render with `object-contain` inside an `aspect-[1.586/1]` frame in both the `/admin` detail card and the *Inspect Full Size* modal.
  - Demo/pilot profiles render `DynamicKtpSpecimenCard` (`compact` and `full` variants, pure HTML/Tailwind + inline SVG, `aspect-[1.586/1]`, Light/Dark contrast-safe) with deterministic province/city headers, 16-digit synthetic NIKs, uppercase names, experience-aligned DOBs, `(DEMO SPECIMEN)` addresses, matching `avatar_url` pas foto over red background (`object-cover object-top`), and diagonal `SPECIMEN • DEMO ONLY` watermark.
- **2. Shared Deterministic Experience (`lib/technicianExperience.ts`, `app/api/admin/technicians/route.ts`, `app/api/technicians/route.ts`, `app/technicians/page.tsx`, `components/TechnicianTrustSheet.tsx`, `lib/demoFallback.ts`):**
  - Mapped pilot technicians deterministically across `2–3 years`, `3–5 years`, `5–7 years`, `7–9 years`, and `10+ years` while preserving custom experience values for real signed-up technicians and leaving `service_radius_km` untouched.
- **3. `/admin` Pilot Data Hygiene (`lib/adminDemoStore.ts`, `lib/technicianTrust.ts`, `lib/phoneFormat.ts`, `app/admin/page.tsx`):**
  - Switched Arman Pratama's avatar to `/assets/avatars/tech-pool-6.webp` (distinct from Kang Dadan's `tech-pool-1.webp` and Depok pros).
  - Normalized `BNSP` -> `BNSP Certified` via `normalizeCertificationLabel` while keeping `None` for uncertified profiles.
  - Formatted all phone and recommender numbers as `+62 812-XXXX-XXXX`, replaced `0000-0000` fallback recommender phones with deterministic synthetic `+62 812-5550-02XX` numbers, and blocked external `wa.me` links on demo/pilot/synthetic accounts via `buildSafeWhatsAppUrl`.
- **4. Guardrail `G84` (`tests/guardrails.test.ts`):**
  - Added `G84` covering real vs specimen KTP detection, 16-digit regional NIK & age alignment, experience variation, certification normalization, phone formatting/WhatsApp safety, and Arman Pratama avatar hygiene (**84/84 passing**).

---

# ToolMate Session Handoff (Batch 11E-Final Wrap-Up, Guardrail G83 & Admin Auth Production)

Status: Batch 11E is complete on `main` (above `97e24cc`) with 0 new SQL migrations, 0 new npm packages, and no git commit, push, reset, or checkout. All 36 zero-overlap Batch 11E files plus guardrail `G83` (`83/83` guardrails passing) are in the working tree.

## Summary of Changes in Batch 11E & Final Wrap-Up
- 1. Batch 11E scope (36 files + G83):
  - `11E-Core` (8 files, including `components/HandyQuickChatSheet.tsx`), `11E-Flows` (13 files, including `components/MidtransPaymentSheet.tsx`), and `11E-Copy/Tests/Docs` (15 files).
  - Handy AI enforces the 3-Zero Rule (Zero-Tool, Zero-Disassembly, Zero-Hazard) and a 3-layer guardrail reading `DESCRIPTION_HAZARD_RULES` and `evaluateDeterministicSafety` read-only from `lib/safetyRules.ts`.
  - Added the `toolmate:open-handy-ai` event listener in `components/FloatingHandyFAB.tsx` and `components/HandyQuickChatSheet.tsx`, triggered by `"Not sure yet? Ask Handy AI"` on `/home`.
  - Added the micro-disclaimer `"Quick guidance only — not a safety check"` and active `tel:112`, `tel:113`, and `tel:123` emergency buttons in `HandyQuickChatSheet.tsx` and High Risk `/diagnosis`.
- 2. Guardrail `G83` & `README.md` finalization:
  - Added `G83` in `tests/guardrails.test.ts` verifying the `/api/handy-chat` deterministic hazard gate (`DESCRIPTION_HAZARD_RULES` single source of truth, no direct bypass to `/technicians` or Online Tech Consultant, positive hazard cues `bau gas`, `gas leak`, `sparks`, and exact-word `api` intercepted without Gemini network calls, plus negative `exactWord: true` boundaries `terapi`, `kabelnya kurang rapi`, and mild FAQ offline). `app/api/handy-chat/route.ts` needed 0 edits.
  - Updated `README.md` line 151 to `83/83 passing`, keeping 1 `[TBD]` placeholder on line 66 for final calibrated `τ*` and 45-photo evaluation metrics (0 stale `8s` references).
- 3. Admin Auth Production setup (Vercel `toolmate-stack2026` + Supabase `toolmate-db`):
  - Configured `ADMIN_ALLOWED_EMAILS` and `ADMIN_SESSION_SECRET` in Vercel Production and redeployed without Build Cache, clearing the HTTP `503` error.
  - Activated `evanssmpk@gmail.com` and `toolmate.ui@gmail.com` in Supabase Auth and removed the old orphaned `evanssmpk@gmail.com` row from `public.profiles`.
  - Synced both `ADMIN_ALLOWED_EMAILS` and `ADMIN_SESSION_SECRET` into `.env.local`. `GEMINI_MODEL` remains unset (defaults to `gemini-3.5-flash`).
  - Confirmed `ADMIN_ACCESS_PIN` has 0 active code references (deprecated comment only in `.env.example:12`) and can be deleted manually from Vercel Production.

## Remaining Items
- Run Batch 11F Browser Visual QA using built-in Antigravity browser control.
- Run a quick Incognito Production login check for both admin accounts (`evanssmpk@gmail.com` and `toolmate.ui@gmail.com`).
- Integrate final `τ*` and 45-photo evaluation metrics from Farabi Azzam into `lib/safetyRules.ts` and the 1 remaining `[TBD]` in `README.md`.
- Post-hackathon roadmap: add `ON DELETE CASCADE` and conflict handling to the `public.profiles` trigger.

---

# ToolMate Session Handoff (Batch 11D-Admin + 11D-Shell: 3-Channel Chat, Quick Chat Access, Admin Mediation Banner, Demo Panel Patches & Guardrails G75–G78)

Status: Batch 11D (11D-Admin + 11D-Shell) is complete on `main` with 0 new SQL migrations, 0 new npm packages, and no git commit/push/checkout. All 4 CLI gates passed (`npm run test:guardrails` 78/78, `npx tsc --noEmit` 0 errors, `npx eslint app components lib types` 0 errors, `npm run build` 55/55).

## Summary of Changes in Batch 11D (Admin + Shell)
- **1. 3-Channel Contextual Chat (`app/api/bookings/chat/route.ts`, `components/ProChatSheet.tsx`, `app/tech/active-job/page.tsx`):**
  - Aligned `GET/POST /api/bookings/chat` with the 11D-Admin JSONB contract in `bookings.issue_report.order_chat[]` (`order`, `support_homeowner`, `support_technician`; legacy messages default to `order`).
  - Enforced strict channel isolation: technicians receive `403` on `support_homeowner`, homeowners receive `403` on `support_technician`, admins receive `403` when posting to `order` (keeping the 11A `401` guard for unauthenticated admin spoofing), and non-participants receive `403`.
  - Persisted `support_homeowner`, `support_technician`, and all `admin` messages strictly to `bookings.issue_report.order_chat[]` via non-destructive merge without inserting into `booking_messages`.
  - Added the contextual **Admin Support** tab (`Only visible to you & Admin`) in `ProChatSheet` when a booking is `DISPUTED`, `UNDER_CS_REVIEW`, or has `hazard_flag.flagged === true`, with `initialChannel` support and unread badge tracking (`useOrderChatUnreadCount`).
  - Replaced the separate inline **Send Clarification** textarea on `/tech/active-job` with a direct action opening `ProChatSheet` on the **Admin Support** tab without breaking `/api/escrow`.
- **2. `AdminMediationBanner` Mounts (`components/AdminMediationBanner.tsx`, `app/bookings/handover/page.tsx`, `app/tech/jobs/page.tsx`, `app/tech/inspection-report/page.tsx`):**
  - Added safe friendly actor-name rendering for `resolved_by`, `mediation_by`, and `sent_by` (never rendering raw objects or JSON).
  - Mounted `AdminMediationBanner` on `/bookings/handover`, `/tech/jobs`, and `/tech/inspection-report`, wired to open the **Admin Support** tab.
- **3. Quick Chat Access Across Active Order Screens (`app/home/page.tsx`, `components/ActiveBookingBanner.tsx`, `app/bookings/{page,quote,handover,complete}/page.tsx`, `app/tech/{jobs,active-job,inspection-report}/page.tsx`):**
  - Added quick **Chat** buttons on `/home` Active Booking card, `ActiveBookingBanner`, and `/tech/jobs`, plus consistent above-the-fold `Chat [First Name]` buttons (`min-h-[40px]`, unread badge) across all active order screens (`ACCEPTED` through `UNDER_CS_REVIEW`), separated cleanly from `FloatingHandyFAB`.
- **4. 4 Demo Panel Patches & `FALLBACK_TECHNICIANS` Hygiene (`app/demo/page.tsx`, `components/DemoAppProvider.tsx`, `components/DemoToolsDrawer.tsx`, `lib/adminDemoStore.ts`, `lib/demoFallback.ts`, `lib/technicianTrust.ts`, `lib/avatars.ts`, `lib/consultDefaults.ts`, `components/InteractiveLeafletMap.tsx`):**
  - Added auto-`signOut` and tech-tour suppression when opening or selecting roles on `/demo` with an active account.
  - Added total `localStorage` and `sessionStorage` cleanup on `signOut` and `resetDemo` (preserving `toolmate-theme`) plus `resetAdminDemoStore()`.
  - Fixed `prepareDemoStage` to sync `liveBookingsRole` per role, use `/demo/ac-component.jpg` for `handover_review`, handle non-linear `declined_report -> handover_review` without resetting the user's city back to Depok, route Tech 2 directly to `/tech/active-job`, and added **Online Tech Consult (Low Risk)** and **Disputed Case** shortcuts.
  - Replaced non-UUID `tech-ac-reza` with valid UUID v4 `22222222-2222-4222-8222-222222222225` across all internal references and aligned Pak Budi's area to `Margonda, Depok`.
- **5. 5 Demo Pill & `FloatingHandyFAB` Collision Fixes & `next.config.ts` Check (`components/DemoToolsDrawer.tsx`, `components/FloatingHandyFAB.tsx`, `app/{scan,diagnosis,checkout}/page.tsx`, `app/bookings/{quote,handover,complete}/page.tsx`):**
  - Moved `/bookings/handover` Chat CTA out of the header so the Demo pill never collides at 390px; hid the Demo pill during guided tours; lowered the Demo pill to `z-[55]` when non-Midtrans sheets/modals open on `/checkout` and `/bookings/quote`; added `pr-[84px]` header clearance in Demo Mode on `/scan`, `/diagnosis`, `/checkout`, `/bookings/quote`, and `/bookings/handover`; hid `FloatingHandyFAB` on `/checkout`.
  - Verified `next.config.ts` already sets `images: { unoptimized: true }` globally and all `<Image>` calls in `app/admin/page.tsx` pass `unoptimized`; no config change needed.
- **6. Guardrails `G75`–`G78` (`tests/guardrails.test.ts`):**
  - Added `G75` (`upload-proof` Bearer UUID + folder RBAC), `G76` (`/api/admin/disputes` 3-channel rules & JSONB-only persistence), `G77` (`/api/admin/technicians` revoke validation & approve auto-seed slots), and `G78` (`/api/bookings/chat` 3-channel RBAC isolation & `FALLBACK_TECHNICIANS` UUID/area hygiene). **78/78 passing.**

---

# ToolMate Session Handoff (Batch 11C Live Human-Only Online Tech Consultant, Missed Safety Hazard Flag & `gemini-3.5-flash`)

Status: Batch 11C is complete in the active workspace (`main` with Batch 11A & 11B committed; 0 new SQL migrations, 0 new npm packages, no git commit/push/checkout). Shipped deterministic `accepts_online_consult` defaults and verified-only `PATCH /api/technicians` toggle; 100% human-only Online Tech Consultant (Rp 15,000) with Hard Safety Gate (`403`), pre-payment availability check, Midtrans `ONLINE_CONSULT` (`TM-CONS-...`), race-safe `409` Open Queue accept/skip, `OnlineConsultSheet` (3.5s silent polling, hides `FloatingHandyFAB`, 3 exit doors), and server-validated `-Rp 15,000` Stage 1 credit (anti-tamper, preserved on `HAZARD_FLAGGED`, marked `credit_redeemed` on Stage 1 settlement); 2-sided Missed Safety Hazard Flag (`POST /api/hazard-flag` for `homeowner_override`, `technician_consult`, and `technician_booking` appending `channel: "order"` without freezing on-site orders); `/api/handy-chat` primary model upgraded to `gemini-3.5-flash` (4500ms timeout + fallback chain); and Batch 11B unpaid `WAITING_TECH` accept guard on `/tech/jobs` & `/tech/active-job`. All 4 CLI gates passed (`test:guardrails` 74/74, `tsc` 0 errors, `eslint` 0 errors, `next build` 54/54).

## Summary of Changes in Batch 11C
- **1. Shared Contract, Deterministic Defaults & Gemini 3.5 Flash (`lib/consultDefaults.ts`, `app/api/handy-chat/route.ts`, `app/api/technicians/route.ts`, `app/profile/page.tsx`):**
  - Created `lib/consultDefaults.ts` with deterministic `accepts_online_consult` defaults (~50% ON in multi-tech hubs, >=1 ON per category per hub), shared JSONB contract types, non-destructive merge helpers, `TM-CONS-...` Midtrans status sync, credit redemption helper, and `getHandyChatModels()` defaulting to `gemini-3.5-flash`.
  - Exposed `accepts_online_consult` on `GET /api/technicians`, added verified-owner-only `PATCH /api/technicians` (`403` for pending/non-owner), and wired toggles on `/tech/jobs` and `/profile`.
- **2. Live Human-Only Online Tech Consultant & Midtrans `ONLINE_CONSULT` (`app/api/online-consult/route.ts`, `app/api/chat/route.ts`, `app/api/payments/midtrans/{charge,status}/route.ts`, `app/api/webhooks/midtrans/route.ts`, `components/{OnlineConsultSheet,MidtransPaymentSheet,FloatingHandyFAB,DemoAppProvider}.tsx`):**
  - Built `/api/online-consult` (`availability`, `queue`, `init`, `confirm_demo_payment`, race-safe `accept` returning `409 CONSULT_ALREADY_TAKEN`, `skip`, human-only `message`, `complete_diy`, `escalate`) and removed all AI/`senior_pro` auto-replies from `/api/chat`.
  - Extended Midtrans `charge`, `status`, and `webhooks` for `ONLINE_CONSULT` (`TM-CONS-...`, server-locked `15000`, idempotent settlement, `200 ignored` for unknown `order_id`), enforced server-validated `-Rp 15,000` Stage 1 credit, and marked `credit_redeemed: true` on Stage 1 settlement.
  - Built `OnlineConsultSheet` with 3.5s silent polling, `FloatingHandyFAB` suppression, and all 3 exit doors (Technician `Flag Safety Hazard`, Homeowner `Problem Solved (DIY)` rating, Homeowner `Book On-Site Tech (-Rp 15,000 Credit)`).
- **3. Missed Safety Hazard Flag, `/diagnosis` Hierarchy & Unpaid Accept Guard (`app/api/hazard-flag/route.ts`, `app/diagnosis/page.tsx`, `app/technicians/page.tsx`, `app/checkout/page.tsx`, `app/tech/jobs/page.tsx`, `app/tech/active-job/page.tsx`, `app/bookings/page.tsx`):**
  - Added `POST /api/hazard-flag` for `homeowner_override`, `technician_consult` (read-only lock + credit preserved), and `technician_booking` (appends `channel: "order"` alert to `order_chat[]` without cancelling/freezing on-site booking).
  - Upgraded `/diagnosis` with clear 2-branch comparison cards (**On-Site Verified Pro · Rp 35,000** vs **Online Tech Consultant · Rp 15,000**), pre-payment availability check, and homeowner hazard override; wired out-of-radius credit notice on `/technicians`, server credit check on `/checkout`, Online Consult tab + unpaid `WAITING_TECH` Accept lock on `/tech/jobs` & `/tech/active-job`, and red stabilization banner on `/bookings`.
- **4. Guardrails G31 & G68–G74 (`tests/guardrails.test.ts`):**
  - Updated `G31` for human-only consult & server-validated credit and added `G68`–`G74` (**74/74 passing**).

---

# ToolMate Session Handoff (Batch 11B Checkout Reliability, Escrow Lifecycle, Real Storage Uploads & Live Polling)

Status: Batch 11B is complete on branch `feat/ui-polish` with zero new SQL migrations and zero new npm packages. Stabilized checkout reload recovery (`P0-4`), unpaid checkout cancellation and honest Stage 1 payment status (`P0-5`), non-destructive dispute reporting with origin-aware admin mediation and terminal dispute locking (`P0-6`, `P1-1`, `P1-3`), centralized `hasRealHandoverReport` and read-only inspection report locking (`P1-4`, `P1-6`), real Supabase Storage proof uploads (`POST /api/bookings/upload-proof`, `P1-7`), active status/routing/fallback/payout alignment (`P1-8`, `P1-9`, `P1-10`, `P1-12`, `P1-13`), `/bookings` timeline & 1x SLA `00:00` auto-expire, Midtrans webhook `200 ignored` for unknown `order_id`, and zero-dependency cross-role silent polling (`lib/useLiveSync.ts`). All 4 CLI gates passed (`test:guardrails` 67/67, `tsc` 0 errors, `eslint` 0 errors, `next build` 52/52). No git commit or git push was run.

## Summary of Changes in Batch 11B
- **1. P0-4 Reload-Safe Checkout (`app/checkout/page.tsx`, `lib/bookingRoutes.ts`, `components/DemoAppProvider.tsx`):**
  - Persisted `toolmate_checkout_draft_v1` in `sessionStorage` and restored `checkoutBookingId`, `nonce`, and active Midtrans invoice across F5 reloads or matching unpaid `WAITING_TECH` server bookings without triggering self-`409 SLOT_ALREADY_BOOKED`.
- **2. P0-5 Unpaid Cancel & Honest Stage 1 Status (`app/api/bookings/route.ts`, `app/checkout/page.tsx`, `app/bookings/page.tsx`, `components/DemoAppProvider.tsx`):**
  - Added `PATCH /api/bookings` action `cancel_unpaid` (cancels unpaid `WAITING_TECH` to `CANCELLED`, marks `PENDING` Stage 1 `EXPIRED`, unlocks slot, rejects `409 ALREADY_PAID` if Stage 1 is `HELD_IN_ESCROW`/`PAID_OUT`; preserved `accept` guard for `G05`/`G18`/`G19`/`G45`).
  - Wired `/checkout` cancel overlay (`Switch payment method` keeps booking; `Change technician` & `Cancel and return to bookings` call `cancel_unpaid`) and replaced false green check on `/bookings` with amber `Awaiting inspection payment` + `Resume Payment` / `Cancel Request`.
- **3. P0-6, P1-1, P1-3 Dispute Lifecycle & Terminal Lock (`app/api/escrow/route.ts`, `app/api/admin/disputes/route.ts`, `app/admin/page.tsx`, `app/bookings/handover/page.tsx`, `types/database.ts`):**
  - Made `report_issue` non-destructive (preserves `order_chat`, `admin_mediation`, `technician_clarification`), stored `dispute_origin`, and updated `withdraw_dispute` to restore `QUOTE_SENT`/`HANDOVER_REVIEW`/`PENDING_CONFIRMATION`.
  - Removed wasted `booking_messages` admin insert from `POST /api/admin/disputes`, enforced `409 ALREADY_RESOLVED` on terminal statuses (and read-only UI on `/admin`), resolved `handover`/`quote` origins to `HANDOVER_COMPLETED` (Stage 1 only) and `completion` to `COMPLETED` (both stages) with `resolved_by`/`resolved_at`/`origin`, and added a clean quote-origin resolution card on `/bookings/handover`.
- **4. P1-4 & P1-6 Handover Helper & Read-Only Lock (`lib/bookingRoutes.ts`, `app/bookings/{page,complete,handover,quote}/page.tsx`, `app/home/page.tsx`, `components/{BottomNav,ActiveBookingBanner,DemoAppProvider}.tsx`, `app/tech/inspection-report/page.tsx`):**
  - Centralized `hasRealHandoverReport` (ignores review-only JSONB) across all routes/components and disabled all inputs and photo actions in `/tech/inspection-report` when `canEdit === false`.
- **5. P1-7 Real Storage Proof Uploads (`app/api/bookings/upload-proof/route.ts`, `components/ReportIssueModal.tsx`, `app/tech/active-job/page.tsx`, `app/tech/inspection-report/page.tsx`):**
  - Added `POST /api/bookings/upload-proof` validating `folder` (`completion`/`handover`/`dispute`) and JPG/PNG/WebP `<= 5 MB` (rejecting SVG), uploading to `issue-photos/` with 8s timeout, and wired all 3 proof forms with local preview cleanup and zero `blob:` DB leaks.
- **6. P1-8, P1-9, P1-10, P1-12, P1-13 Lifecycle & UI Reliability (`lib/supabase.ts`, `components/{ActiveBookingBanner,MidtransPaymentSheet,DemoAppProvider}.tsx`, `app/bookings/{quote,complete,fallback}/page.tsx`, `app/technicians/page.tsx`):**
  - Added `DISPUTED` & `UNDER_CS_REVIEW` to `ACTIVE_BOOKING_STATUSES`, expanded `ActiveBookingBanner`, hid `Change technician` on Stage 2 `MidtransPaymentSheet`, updated `dispute_origin`/`REFUNDED` routing (`G33` aligned for Stage 2 `REFUNDED` on `/bookings/complete`), removed dead `/bookings/quote` blocks, waited for hydration on `/bookings/fallback`, removed hardcoded fallback pros on `/bookings/fallback` and `/technicians`, and included `DISPUTED` in `pendingPayout`.
- **7. Timeline, Auto-Expire, Webhook & Live Sync (`app/bookings/page.tsx`, `app/api/webhooks/midtrans/route.ts`, `lib/useLiveSync.ts`, `app/bookings/{fallback,quote,handover,complete}/page.tsx`, `app/tech/{jobs,active-job,inspection-report}/page.tsx`):**
  - Expanded `quoteReady` timeline and added single-shot SLA `00:00` auto-expire on `/bookings`.
  - Updated `POST /api/webhooks/midtrans` to return `HTTP 200` `{ ok: true, ignored: true, reason: "order_not_found" }` for valid SHA-512 signatures with unknown `order_id` while keeping `403` for invalid signatures.
  - Added zero-dependency `lib/useLiveSync.ts` (4.5s silent polling, `visibilitychange`/`focus` 800ms throttle, in-flight dedup, error backoff) across homeowner and technician order screens.
- **8. Guardrails G61–G67 (`tests/guardrails.test.ts`, `tests/mockSupabase.ts`):**
  - Added `storage` mock and `G61`–`G67` (**67/67 passing**).

---

# ToolMate Session Handoff (Batch 11A Backend Security, Auth Isolation & Admin Auth Upgrade)

Status: Batch 11A is complete on branch `feat/ui-polish` with zero new SQL migrations and zero new npm packages. Fixed all 3 real-account P0 blockers (`P0-1` triage homeowner ownership, `P0-2` real verified technician booking/schedule sync, `P0-3` sealed `TechPendingVerificationGate` across `/tech/active-job` & `/tech/inspection-report` plus hidden nav/FAB while pending and auto-redirect once verified); upgraded `/admin` auth from PIN to server-side Supabase Auth Email+Password + `ADMIN_ALLOWED_EMAILS` allowlist (fail-closed `503`, uniform `401`, stateless server client preserving browser user sessions, HMAC-SHA256 `HttpOnly` cookie with `{ sub, email, name, avatar_url }`, removed `Production PIN` header badge); closed `P1-2` Order Chat `sender_role: "admin"` spoofing (requires verified Admin cookie and writes directly to `bookings.issue_report.order_chat` JSONB); added zero-dependency `lib/rateLimit.ts` (`HTTP 429` + `Retry-After`) on `/api/admin/auth`, `/api/triage`, `/api/handy-chat` (+500-char cap), and `/api/chat` (+500-char cap); scoped `POST /api/demo/reset` to pilot rows only while blocking real-account Bearer JWTs (`403`) and hid Demo Mode controls (`Switch Role`, `Reset Demo Data`) on `/profile` for signed-in accounts; aligned password minimum to 8 characters and made `/auth/reset-password` role-aware; updated `.env.example`; and passed all 4 CLI gates (`test:guardrails` 60/60, `tsc`, `eslint`, `build`). No git commit or git push was run.

## Summary of Changes in Batch 11A
- **1. P0-1 Real Homeowner Triage Auth (`app/api/triage/route.ts`, `app/scan/page.tsx`, `components/DemoAppProvider.tsx`):**
  - `POST /api/triage` calls `resolveOptionalAuth` and saves `service_requests.homeowner_id` from verified Bearer JWT (falling back to Demo homeowner ID only when unauthenticated).
  - `/scan` attaches `Authorization: Bearer <token>` when a real Supabase session is active, and `DemoAppProvider` clears stale Demo `requestId`/`activeBookingId` on new real login.
- **2. P0-2 Real Verified Technician Sync (`app/api/auth/sync-profile/route.ts`, `lib/auth.ts`, `components/DemoAppProvider.tsx`, `app/tech/schedule/page.tsx`):**
  - `POST /api/auth/sync-profile` returns top-level `technician_id` alongside `technician`, wired into `AuthUserView.technicianId` and synced into `selectedTechId`.
  - Real signed-in technicians never fall back to Pak Budi's UUID or Demo Rani's bookings; `/tech/schedule` displays a clean empty state when a newly verified technician has no Today slots yet.
- **3. P0-3 Pending Verification Gate Closure (`app/tech/active-job/page.tsx`, `app/tech/inspection-report/page.tsx`, `components/AppShell.tsx`, `components/BottomNav.tsx`, `components/TechPendingVerificationGate.tsx`):**
  - Wrapped `/tech/active-job` and `/tech/inspection-report` with `TechPendingVerificationGate`, hid `BottomNav` and `FloatingHandyFAB` on `/tech/*` while `isTechnicianPendingVerification(authUser)` is true, and added auto-redirect to `/tech/jobs` once `isVerified === true`.
- **4. `/admin` Email+Password Auth + Allowlist (`lib/adminAuth.ts`, `app/api/admin/{auth,technicians,disputes,transactions}/route.ts`, `app/admin/page.tsx`):**
  - Replaced PIN auth with stateless server-side Supabase Auth `signInWithPassword` + `ADMIN_ALLOWED_EMAILS` fail-closed `503` + uniform `401` anti-enumeration + HMAC-SHA256 `HttpOnly` cookie (`ADMIN_SESSION_SECRET` or domain-separated SHA-256 of `SUPABASE_SERVICE_ROLE_KEY`).
  - Exported `getAdminSession(request)` and upgraded `requireAdminAuth(request)` to return `{ session, response }`.
  - Updated `/admin` login gate to Email + Password with visibility toggle, clean staff footer, and removed the `Production PIN` header badge.
- **5. P1-2 Chat Admin Spoofing Fix (`app/api/bookings/chat/route.ts`):**
  - Required valid `requireAdminAuth(request)` (`401`) for `sender_role: "admin"` and persisted admin chat messages directly into `bookings.issue_report.order_chat` JSONB without attempting `booking_messages` inserts.
- **6. Rate Limiter & Message Caps (`lib/rateLimit.ts`, `app/api/admin/auth/route.ts`, `app/api/triage/route.ts`, `app/api/handy-chat/route.ts`, `app/api/chat/route.ts`, `lib/auth.ts`):**
  - Added zero-dependency IP-scoped rate limiter returning `429` + `Retry-After` on `/api/admin/auth` (5 fails/15m, reset on success), `/api/triage` (10/10m), `/api/handy-chat` (20/10m + 500-char cap), and `/api/chat` (30/10m + 500-char cap).
- **7. Scoped Demo Reset, Profile Guard & Minor Auth Fixes (`app/api/demo/reset/route.ts`, `app/profile/page.tsx`, `app/auth/reset-password/page.tsx`, `app/signup/page.tsx`, `.env.example`):**
  - Blocked real-account Bearer JWTs (`403`) on `POST /api/demo/reset` and scoped deletions/slot unlocks exclusively to pilot/demo rows while keeping real-user rows and active slot locks untouched.
  - Hid `Switch Role` and `Reset Demo Data` on `/profile` when `authUser` is active, unified minimum password length to 8 chars across auth helpers and signup/reset pages, made `/auth/reset-password` route technicians to `/tech/jobs`, and documented new ENV names in `.env.example`.
- **8. Guardrails G53 & G56–G60 (`tests/guardrails.test.ts`, `tests/mockSupabase.ts`):**
  - Added `.delete()` support to `mockSupabase`, updated `G18`/`G53`/`G54`, and added `G56`–`G60` (**60/60 passing**).

---

# ToolMate Session Handoff (Batch 10J Pre-Freeze Polish & Final Submission README)

Status: Batch 10J is complete on branch `feat/ui-polish` with zero new SQL migrations and zero new npm packages. Fixed the `/bookings` header clearance in Demo Mode at 390px so the `Live Order Tracking` title, floating `Demo` button, and notification bell have clean spacing without overlap; finalized `README.md` for STACK 2026 final submission (Team Bibit Sawit overview, live links, 4-tier architecture, local setup with ENV names only including `ADMIN_ACCESS_PIN`, Demo/Real Auth/Admin access guides, honest Known Limitations & Q1 2027 Production Hardening Roadmap, and AI & Synthetic Asset Disclosure); passed all 4 CLI gates (`test:guardrails` 55/55, `tsc`, `eslint`, `build`) and 390x844 Light & Dark browser QA. No git commit or git push was run.

## Summary of Changes in Batch 10J
- **1. `/bookings` 390px Header Clearance Fix (`app/bookings/page.tsx`):**
  - Moved right clearance (`pr-[88px]` + compact `17px` title when `!authUser`) from `<header>` onto the title container only, keeping `NotificationBell` anchored at the right edge while giving the floating `Demo` pill (`right-[4.25rem]`) clean breathing room between the title and the bell in Demo Mode, and full `20px` width for real authenticated accounts.
- **2. Final Submission `README.md` (`README.md`):**
  - Updated with full STACK 2026 final submission structure: Project Overview & Live Links, 4-Tier Architecture & verified dependency versions, Local Setup Instructions (including `ADMIN_ACCESS_PIN` with zero real secret values), Demo / Real Auth / Admin access walkthroughs, Known Limitations & Q1 2027 Production Hardening Roadmap (`resolveOptionalAuth` trade-off, Midtrans Sandbox, full RLS/RBAC plan), and AI & Synthetic Asset Disclosure.

---

# ToolMate Session Handoff (Batch 10I Full Stack: Homeowner Polish, Technician Base Radius, & Server-Gated Mini Admin Panel `/admin`)

Status: Batch 10I (Parts 1, 2, and 3 combined) is complete on branch `feat/ui-polish` with zero new SQL migrations and zero new npm packages. All 13 portraits, the Arman Pratama KTP specimen, and 3 AC demo photos were converted and optimized; `UserAvatar` is integrated across Homeowner and Technician flows with `/profile` photo upload (`POST /api/auth/upload-avatar`); `/technicians` cards dropped redundant pills and updated Browse Mode copy to Scan & Consult; `TechnicianTrustSheet` shows live 5-to-1 star distribution bars, Latest/Highest/Lowest sorting, and Show More/Less backed by real JSONB + localStorage review persistence; dedicated Order Chat (`GET/POST /api/bookings/chat`) is wired cleanly on Homeowner and Technician order screens separate from the Handy AI FAB; Technician signup and `/profile` now use GPS + draggable Leaflet pin base location, private base address (UU PDP), and enforced 5/10/15/25 km service radius filtering; `DISPUTED` orders show a Technician clarification banner; both QA 10H bugs (`/tech/schedule` instant Today toggle and `/tech/inspection-report` 390px header clearance) are fixed; and the server-gated Mini Admin Panel (`/admin`) is live with constant-time PIN authentication, HMAC-SHA256 `HttpOnly` session cookies, Desktop-First / Mobile-Stacked adaptive layout, 3 live KPIs, Technician Verification Queue (Approve/Reject with reason), Dispute & Mediation Center (side-by-side evidence, Order Chat, Mediation Notes, Release/Refund), Escrow & Transactions Monitor, and live Admin Mediation sync to Homeowner and Technician order screens. No git commit or git push was run.

## Summary of Changes in Batch 10I
- **1. Local Photo Conversion & Reusable Avatar System (`public/assets/avatars/*.webp`, `public/assets/demo-ktp/ktp-specimen-arman.jpg`, `public/demo/ac-*.jpg`, `lib/avatars.ts`, `components/UserAvatar.tsx`, `app/api/auth/upload-avatar/route.ts`, `types/database.ts`, `lib/demoFallback.ts`, `lib/multiRegionPros.ts`):**
  - Converted 6 Depok pilot technician portraits, 6 multi-region pool portraits (assigned uniquely across Bandung and reused across other hubs with zero duplicate faces per city), and Homeowner Rani to 320x320 `.webp` (6.8 KB to 10 KB each), optimized `ktp-specimen-arman.jpg` (97 KB), and compressed the 3 demo AC photos (123 KB to 170 KB) while leaving `FOTO TUKANG DAN KTP/` untouched.
  - Added `UserAvatar` with automatic initials fallback and wired it across `/technicians`, `TechnicianTrustSheet`, `/checkout`, `/bookings`, `/bookings/quote`, `/bookings/fallback`, `/profile`, `/tech/jobs`, `/tech/active-job`, and `/tech/pending-verification`.
  - Added profile photo upload on `/profile` for both Homeowner and Technician via `POST /api/auth/upload-avatar` (JPG/PNG/WebP <= 5 MB to `issue-photos/avatars/`, synced to `user_metadata.avatar_url` and `localStorage`).
- **2. Clean `/technicians` Cards & Scan & Consult Browse Mode (`app/technicians/page.tsx`):**
  - Removed redundant `KTP Verified` and `Community Vouched` pills from list cards, leaving only a single formal certification badge (`BNSP Certified`, `BLK Certified`, or `AKLI Certified`) when held.
  - Updated Browse Mode banner and CTA to natural Scan & Consult phrasing (`Browsing nearby pros` / `Scan & Consult with [Tech Name]`).
- **3. Dynamic Ratings, 5-to-1 Star Distribution & Sorting (`lib/technicianReviews.ts`, `app/api/escrow/route.ts`, `app/api/technicians/route.ts`, `components/TechnicianTrustSheet.tsx`, `components/DemoAppProvider.tsx`):**
  - Added realistic baseline reviews (5, 4, and 3 stars) and real-time review aggregation (`computeTechnicianReviewSummary`, `sortTechnicianReviews`).
  - `POST /api/escrow` (`submit_review`) now merges `customer_review` into `escrow_transactions.diagnostic_handover_report` JSONB without overwriting handover fields and updates `technicians.rating`; Demo mode persists in `localStorage` and refreshes live.
  - Upgraded `TechnicianTrustSheet` with big average score, total review count, responsive 5★–1★ distribution bars, Latest/Highest/Lowest sort pills, and Show More / Show Less (3 visible by default).
- **4. Dedicated Cross-Role Order Chat & Dispute Clarification (`app/api/bookings/chat/route.ts`, `components/ProChatSheet.tsx`, `components/ReportIssueModal.tsx`, `app/bookings/page.tsx`, `app/bookings/quote/page.tsx`, `app/bookings/complete/page.tsx`, `app/tech/jobs/page.tsx`, `app/tech/active-job/page.tsx`):**
  - Added `GET/POST /api/bookings/chat` persisting messages in `booking_messages` and `bookings.issue_report.order_chat` JSONB (0 SQL migrations) plus local cache.
  - Placed `Chat Technician` directly beneath the technician card on Homeowner order screens and `Chat Homeowner` in the top customer action row on Technician screens, separate from the Handy AI FAB.
  - Added `Report Issue / Contact Admin` during `QUOTE_SENT` and `PENDING_CONFIRMATION`, and a `Dispute Under Review` banner with `Send Clarification` (`submit_dispute_clarification`) on `/tech/active-job`.
- **5. Technician GPS Base Location, Private Address & Max Service Radius (`lib/technicianLocation.ts`, `components/TechnicianBasePicker.tsx`, `app/signup/page.tsx`, `app/profile/page.tsx`, `app/api/auth/sync-profile/route.ts`, `app/api/technicians/route.ts`, `components/TechPendingVerificationGate.tsx`):**
  - Replaced the rigid Technician `Service Area` list on `/signup` with `TechnicianBasePicker` (Use Current GPS, Nominatim search, collapsible draggable Leaflet map pin, private complete base address with UU PDP notice, and 5/10/15/25 km radius pills).
  - Added `Work Base & Service Radius` editor on `/profile` for Technicians and enforced `distance_km <= technician.service_radius_km` in `GET /api/technicians` and fallback helpers.
- **6. QA 10H Bug Fixes & Verification (`app/tech/schedule/page.tsx`, `components/DemoAppProvider.tsx`, `app/tech/inspection-report/page.tsx`, `tests/guardrails.test.ts`, `docs/FLOWCHART.md`):**
  - Fixed `/tech/schedule` Today Block/Unblock toggle so slot labels flip immediately on HTTP 200 without reload.
  - Added `pr-[88px]` safe right clearance to `/tech/inspection-report` header so the floating Demo pill never touches the title at 390px.
- **7. Server-Gated Mini Admin Panel `/admin` & Dispute Mediation Sync (`lib/adminAuth.ts`, `lib/adminDemoStore.ts`, `app/api/admin/{auth,technicians,disputes,transactions}/route.ts`, `app/admin/page.tsx`, `components/AppShell.tsx`, `components/DemoToolsDrawer.tsx`, `components/AdminMediationBanner.tsx`, `components/TechPendingVerificationGate.tsx`, `components/ProChatSheet.tsx`, `app/bookings/page.tsx`, `app/bookings/complete/page.tsx`, `app/tech/active-job/page.tsx`):**
  - Implemented server-side PIN verification (`crypto.timingSafeEqual` against `process.env.ADMIN_ACCESS_PIN`, with local sandbox fallback PIN `202604` when `ADMIN_ACCESS_PIN` is not yet configured; set `ADMIN_ACCESS_PIN` in `.env.local` and Vercel Production to override).
  - Issued HMAC-SHA256 signed `toolmate_admin_session` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production); all `/api/admin/**` routes (except auth) return `HTTP 401` without a valid session cookie.
  - Adapted `AppShell` and `DemoToolsDrawer` so `/admin` breaks out of the 430px mobile frame into a desktop-first `max-w-6xl` container while hiding `BottomNav`, Handy AI FAB, and Demo tools, and stacks cleanly into cards on 390px mobile.
  - Built 3 live KPIs (`Pending Verifications`, `Active Disputes`, `Held in Escrow`) and 3 operational tabs:
    - Tab 1 (`Technician Verification`): filters (`Pending Review`, `Verified`, `Rejected`, `All`), KTP zoom modal, private address/coords/radius/recommender panel, Approve & Reject (required reason), plus demo pending applicant `Arman Pratama` (`/assets/demo-ktp/ktp-specimen-arman.jpg`).
    - Tab 2 (`Dispute & Mediation`): side-by-side Homeowner vs Technician evidence, read-only Order Chat, `Send Mediation Note`, `Resolve -> Release to Technician` (`PAID_OUT` + `COMPLETED`), and `Resolve -> Refund to Homeowner` (`REFUNDED`), storing `admin_mediation` cleanly in `bookings.issue_report` JSONB without overwriting handover reports, order chat, or reviews.
    - Tab 3 (`Escrow & Transactions`): searchable/filterable Stage 1 & Stage 2 escrow monitor with human-readable status badges (zero raw enums).
  - Synced `AdminMediationBanner` to Homeowner (`/bookings`, `/bookings/complete`) and Technician (`/tech/active-job`), styled `sender_role: "admin"` bubbles in `ProChatSheet`, and surfaced Admin rejection reasons inside `TechPendingVerificationGate`.
  - Added guardrails G48–G55 (55/55 total) and synced `docs/FLOWCHART.md` (Mermaid v11 validated).

---

# ToolMate Session Handoff (Batch 10H Technician Onboarding, Pending Gate, Role Privacy/Terms, Hero Cleanup & Email PNG Assets)

Status: Batch 10H is complete on branch feat/ui-polish with zero new SQL migrations and zero new npm packages. Signup redirects straight to /auth/verify-email without the old green fallback banner, Technician registration collects Phone/WhatsApp, Experience, optional Certification, KTP photo upload (`POST /api/auth/upload-ktp`), and Community Recommender with `is_verified: false` default and Pending Verification Gate blocking order acceptance until approved while Demo Technician stays instant-verified, PrivacyEthicsModal and consent copy adapt per role (Homeowner vs Technician), decorative micro-accent particles were removed from HandyOrbitHero, crisp transparent email PNGs were exported to `public/assets/email/`, guardrails G44-G47 (47/47 passing), Mermaid v11 flowchart (PASS:3/3), all 4 CLI gates, and mobile Light/Dark Technician stress test passed. No git commit or git push was run.

## Summary of Changes in Batch 10H
- **1. Locked Signup-to-OTP Redirect & Preset Audit (`app/signup/page.tsx`, `lib/multiRegionPros.ts`):**
  - Removed the legacy inline green confirmation banner on `/signup` so submitting an account that needs email OTP navigates directly via `router.replace('/auth/verify-email?email=...')` without allowing post-submit role toggles.
  - Verified zero remaining parenthetical campus labels like `Bandung (ITB / Dago)` across `app/`, `components/`, and `lib/`.
- **2. Full Technician Onboarding, KTP Upload & Pending Verification Gate (`lib/auth.ts`, `app/api/auth/upload-ktp/route.ts`, `app/api/auth/sync-profile/route.ts`, `app/api/bookings/route.ts`, `components/DemoAppProvider.tsx`, `components/TechPendingVerificationGate.tsx`, `app/tech/pending-verification/page.tsx`, `app/tech/jobs/page.tsx`, `app/tech/schedule/page.tsx`, `app/technicians/page.tsx`):**
  - Added Technician fields on `/signup`: Active Phone / WhatsApp, Years of Experience, optional Trade Certification (`None`, `BNSP`, `BLK`, `AKLI`, `Other`), required KTP photo upload (`image/jpeg`, `image/png`, `image/webp`, max 5 MB via `POST /api/auth/upload-ktp` to `issue-photos/ktp-verification/`), and Community Recommender Name + Phone.
  - Updated `POST /api/auth/sync-profile` to write `profiles.phone`, insert new `technicians` rows with `is_verified: false` (preserving existing `is_verified` when already set), and return technician status to the client.
  - Added `TechPendingVerificationGate` blocking `/tech/jobs` and `/tech/schedule` (plus server-side `403 TECHNICIAN_NOT_VERIFIED` on `PATCH /api/bookings` `accept`) for unverified real accounts while keeping Demo Technician (`/demo`) completely unblocked.
  - Added `KTP Verified`, specific certification (`BNSP`/`BLK`/`AKLI`), and `Community Vouched` trust signals to Homeowner `/technicians` cards.
- **3. Role-Specific Consent Copy & Privacy/Terms Modal (`components/PrivacyEthicsModal.tsx`, `app/signup/page.tsx`, `app/profile/page.tsx`):**
  - Exported `getConsentSummaryCopy(role)` and `getPrivacyEthicsContent(role)` so Homeowner and Technician each see role-accurate Privacy & Data Ethics pillars and Terms of Service clauses.
- **4. Clean Handy Hero (`components/HandyOrbitHero.tsx`):**
  - Removed all decorative micro-accent particles (`dot`, `plus`, `spark`), keeping Handy mascot, soft radial glow, 2 tilted rings, and 13 floating 3D tools.
- **5. Official Email PNG Assets (`public/assets/email/handy-email.png`, `public/assets/email/toolmate-logo.png`):**
  - Exported transparent, <100 KB email PNGs: `handy-email.png` (43 KB, 164x240) and pure-white `toolmate-logo.png` (4.2 KB, 160x150) rendered from `ToolMateMark` paths.
- **6. Guardrails G44-G47 & Flowchart Sync (`tests/guardrails.test.ts`, `docs/FLOWCHART.md`):**
  - Added G44 (Technician validation & `is_verified: false` sync), G45 (Pending Verification Gate + 403 server guard vs Demo Technician), G46 (Homeowner vs Technician Privacy/Terms & consent copy), and G47 (zero campus preset strings, zero hero micro-accents, email PNG assets).

---

# ToolMate Session Handoff (Batch 10G Real Email OTP, Draggable Pin, Saved Home Location & Copy Polish)

Status: Batch 10G is complete on branch feat/ui-polish with zero new SQL migrations and zero new npm packages. Real 6-digit email OTP verification at /auth/verify-email, interactive draggable and tap-to-move Leaflet pin with debounced Nominatim lookup, persistent Saved Home Location separated from temporary order addresses, "Scan & Consult Issue" Home CTA, clean "Area, City" location presets, guardrails G41-G43 (43/43 passing), synced Mermaid v11 flowchart (3 diagrams validated), all 4 CLI gates, and mobile Light/Dark browser verification passed. No git commit or git push was run.

## Summary of Changes in Batch 10G
- **1. Real Email Sign Up & 6-Digit OTP (`/auth/verify-email`, `lib/auth.ts`, `components/DemoAppProvider.tsx`, `app/signup/page.tsx`, `app/page.tsx`, `components/AppShell.tsx`, `components/DemoToolsDrawer.tsx`):**
  - Added OTP normalization/validation (`normalizeOtpInput`, `validateOtpCode`), natural English auth error mapping (`mapAuthErrorMessage`, `isEmailNotConfirmedError`), and `sessionStorage` pending verification helpers in `lib/auth.ts`.
  - Added `verifySignupOtp` (`supabase.auth.verifyOtp` + `POST /api/auth/sync-profile` + role-based redirect) and `resendSignupOtp` (`supabase.auth.resend`) in `components/DemoAppProvider.tsx`.
  - Created `app/auth/verify-email/page.tsx` with 6 numeric OTP boxes (auto-advance, Backspace back-step, 6-digit paste, `autoComplete="one-time-code"`), 60-second Resend Code cooldown, Change email link, and Flat V3 Light/Dark styling.
  - Wired `/signup` to redirect to `/auth/verify-email?email=...` when confirmation is required, and added a "Verify email now" shortcut on `/` Sign In for unconfirmed accounts while leaving `/demo` 1-tap Instant Demo completely untouched.
- **2. Interactive Draggable Map Pin & Saved Home Location (`lib/homeLocation.ts`, `components/LocationMiniMapInner.tsx`, `components/LocationMiniMap.tsx`, `components/LocationPickerModal.tsx`, `components/DemoAppProvider.tsx`, `app/profile/page.tsx`):**
  - Upgraded `LocationMiniMapInner` to support draggable pins (`draggable: true`) and tap-to-move map clicks (`onPickCoords`), wired to a 350ms debounced `reverseGeocodeNominatim` lookup with loading indicator and clean fallback while keeping GPS strictly opt-in.
  - Added `lib/homeLocation.ts` and `savedHomeLocation` state persisted to `localStorage` and synced to `user_metadata.saved_home_location` via `supabase.auth.updateUser` for signed-in accounts without any SQL migration.
  - Updated `/profile` row to "Saved Home Location" (opens `LocationPickerModal` in home mode with Save and Clear actions) and added "Use Saved Home" + optional "Save as my default home location" checkbox in order mode so temporary order picks never overwrite Saved Home Location.
- **3. Home CTA & Location Preset Standardization (`app/home/page.tsx`, `lib/geo.ts`, `components/depokAreaGuard.ts`, `app/signup/page.tsx`):**
  - Updated the Home hero button text from "Scan Issue Photo" to "Scan & Consult Issue" on a single line.
  - Replaced parenthetical campus labels like "Bandung (ITB/Dago)" and "Depok (UI/Kukusan)" with uniform "Area, City" preset labels (`Kukusan, Depok`, `Dago, Bandung`, `Kemang, Jakarta Selatan`, `Pajajaran, Bogor`, `Bintaro, Tangerang`, `Galaxy, Bekasi`, `Solokpandan, Cianjur`).
- **4. Guardrails G41-G43 & Flowchart Sync (`tests/guardrails.test.ts`, `docs/FLOWCHART.md`):**
  - Added G41 (OTP normalization/validation & error mapping), G42 (Saved Home Location separation & `Area, City` preset guard), and G43 (`/demo` OTP independence & Home CTA check).
  - Updated `docs/FLOWCHART.md` Diagrams 1 & 3 and Button Matrix, verified with Mermaid v11.

---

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
