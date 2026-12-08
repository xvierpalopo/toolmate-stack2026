# Daftar Revisi Technical Design & Appendix (A–C)

Berikut adalah daftar penyesuaian yang perlu diterapkan pada **Section 4 (Technical Design)** dan **4 Diagram Arsitektur (Appendix A, B.1, B.2, dan C)** agar seluruh spesifikasi teknis di proposal 100% sinkron dengan sistem final.

## 1. Appendix B.2 — State Machine & 2-Stage Escrow *(Kritis)*

* **Hapus klaim `14/14 Tests`:** Pada kotak kanan bawah saat ini tertulis `Verified Server-Side Guardrails (14/14 Tests) & 11-State Schema`.
* **Perbaikan persis:** Ubah judul kotak tersebut menjadi:
  > **`Server-Enforced Guardrails & 11-State Schema`**

## 2. Appendix A — Use Case Flow

1. **Kotak Kanan Atas (`Gemini Multimodal AI`):**
   * Ubah `gemini-2.0-flash` → **`gemini-3.5-flash`**.
2. **Step 1 (`Scan Issue & Symptom Check`):**
   * Tambahkan keterangan deskripsi opsional:
     > `Camera / photo upload + optional description + symptom checklist (/scan)`
3. **Step 6 (`Send Itemized Repair Quote`):**
   * Ubah `(/tech/quote)` → **`(/tech/active-job)`** *(rute `/tech/quote` hanya redirect ke `/tech/active-job` tempat quote builder berada)*.

## 3. Appendix B.1 — System Architecture & Data Flow

1. **Kotak 2 (`Server-Enforced API Tier` — Header JSON Contract):**
   * Ubah `Unified JSON: { ok: true, data } / { ok: false, error, code }` menjadi:
     > **`Core Transactional JSON: { ok: true, data } / { ok: false, error, code }`**
   * *(Kontrak ini berlaku untuk 5 route transaksi utama, sedangkan `/api/triage` & `/api/handy-chat` mengembalikan flat payload `{ ok, source, model, ... }`.)*
2. **Kotak 4 (`Multimodal AI Inference Layer`):**
   * Ubah `Model chain: gemini-2.0-flash -> Flash timeout fallback (4.5s)` menjadi:
     > **`Model chain: gemini-3.5-flash -> gemini-2.0-flash fallback (8.0s triage / 6.0s chat)`**
3. **Kotak 5A (`Geo & Routing Services`):**
   * Ubah `In-memory cache + 4.5s timeout` menjadi:
     > **`In-memory cache (3.5s OSRM / 4.5s Nominatim timeout)`**

## 4. Appendix C — Database ER Schema

1. **Tabel `bookings`:**
   * Ubah baris `total / remaining` menjadi dua kolom eksplisit: **`total_quote`** dan **`remaining_amount`** (`integer`, server calc).
2. **Tabel `technicians`:**
   * Ubah baris `specialty / area` menjadi dua kolom terpisah: **`specialty`** (`text`) dan **`area`** (`text`).

## 5. Teks Proposal — Section 4 (`section_4_technical_design_v2.md`)

1. **Section 4.1 (Poin 1 — Multimodal AI Triage):**
   * Tambahkan `Optional Description` pada alur input `/scan`.
   * Ubah `4.5s timeout chain` → **`8.0s` triage / `6.0s` chat timeout chain** dengan primary **`gemini-3.5-flash`** dan fallback `gemini-2.0-flash` + deterministic Depok keyword triage.
2. **Section 4.1 (Poin 2) & Section 4.4 (Baris 5 — Geo & Routing Feeds):**
   * Ubah `4.5s timeout` pada OSRM menjadi **`3.5s` timeout untuk OSRM** (dan `4.5s` untuk OSM Nominatim).
3. **Section 4.2 (Paragraf Pembuka):**
   * Perjelas bahwa kontrak `{ ok: true, data } / { ok: false, error, code }` diterapkan pada **core transactional endpoints** (`/api/bookings`, `/api/escrow`, `/api/schedule`, `/api/technicians`, `/api/demo/reset`), sedangkan endpoint AI mengembalikan flat structured JSON.
4. **Section 4.3 (Tabel Technologies — Baris Multimodal AI):**
   * Ubah `gemini-2.0-flash + Flash fallback` → **`gemini-3.5-flash` primary + `gemini-2.0-flash` fallback**.

## 6. Bagian yang Sudah 100% Akurat (Tidak Perlu Diubah)

* **Versi Stack & PWA:** Next.js `16.4.6` (`cacheComponents` & `partialPrefetching` aktif), React `19.3.0`, Tailwind CSS `4.3.3`, `@google/genai 3.6.1`, Leaflet `1.9.4`, `app/manifest.ts`, dan `public/sw.js` (`network-only` untuk `/api/*`).
* **State Machine & Escrow:** Seluruh **11 status SQL**, **12 action**, conditional update `.eq('status', expected)`, `409 Conflict`, `409 BOOKING_EXPIRED` (15 menit), `400` Handover Report gate (`photo_url`, `root_cause >= 10`, `recommended_parts`), dan `409` post-payout lock.
* **Database & Spatial:** Seluruh 6 tabel, koordinat default Kukusan (`-6.3645, 106.8240`), RPC `get_technicians_nearby`, 3 index (`idx_technicians_location`, `idx_bookings_active_slot`, `idx_escrow_booking_stage`), 6 teknisi / 12 slot seed, dan bucket Storage `issue-photos` (`5 MB`).