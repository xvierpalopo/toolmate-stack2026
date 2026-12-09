# ToolMate — Panduan Kolaborasi Tim (Frontend vs Backend)

Dokumen ini menjadi kontrak kerja harian untuk 2 orang (Frontend & Backend) agar paralel tanpa konflik merge dan `main` selalu hijau.

## 1. Aturan Branch & Merge
- `main`: selalu hijau (`test:guardrails`, `tsc`, `eslint`, `build` wajib lulus sebelum merge). Jangan commit eksperimen mentah langsung ke `main`.
- Frontend: kerjakan di branch `feat/ui-polish`.
- Backend: kerjakan di branch `feat/backend-logic`.
- Sinkronisasi harian: pull/rebase dari `main` sebelum mulai sesi baru, dan buka PR kecil per fitur/fix.

## 2. Batas Kepemilikan Folder (Anti-Konflik)

| Area / Folder | Pemilik Utama | Catatan |
|---|---|---|
| `app/**/page.tsx`, `app/layout.tsx`, `app/globals.css` | Frontend | Semua layar UI, styling, animasi, dan interaksi user |
| `components/*` (kecuali `DemoAppProvider.tsx`) | Frontend | Komponen Flat V3, sheets, modals, Demo Control Drawer |
| `public/assets/` | Frontend | Aset visual runtime PWA |
| `app/api/**` | Backend | Semua route handler Next.js API |
| `lib/supabase.ts`, `lib/midtrans.ts`, `lib/escrowSync.ts`, `lib/bookingPrivacy.ts`, `lib/safetyRules.ts`, `lib/auth.ts` | Backend | Business logic, validasi server, integrasi DB & Midtrans |
| `supabase/*.sql` | Backend | Schema, migration, RLS, seed |
| `tests/**`, `eval/**` | Backend | Guardrail tests & eval harness |
| `types/database.ts`, `components/DemoAppProvider.tsx` | **Zona Bersama** | Koordinasi dulu sebelum ubah tipe atau state provider |

Aturan Zona Bersama:
1. Kontrak tipe di `types/database.ts` wajib disepakati dulu sebelum mengubah payload API atau UI consumer.
2. Untuk `components/DemoAppProvider.tsx`, pisahkan perubahan: Backend menambah/ubah pemanggilan API & state kontrak, Frontend mengurus state UI/demo drawer. Commit terpisah dan rebase cepat.

## 3. Checklist Setup Lokal (Untuk Teman)
1. Clone repo dan pindah ke `main`, lalu buat branch kerja (`feat/backend-logic`).
2. Minta file `.env.local` lewat jalur privat (WA/DM terenkripsi, **jangan pernah commit**). Pastikan variabel berikut terisi sesuai `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `RESEND_API_KEY` (opsional sampai integrasi email reset password aktif)
   - `MIDTRANS_IS_PRODUCTION=false`
   - `MIDTRANS_SERVER_KEY`
   - `MIDTRANS_SIGNATURE_SECRET_KEY`
3. Install dependencies dan jalankan verifikasi awal:
   ```bash
   npm install
   npm run test:guardrails
   npx tsc --noEmit
   npm run dev
   ```
4. Pastikan migrasi Supabase terbaru (`supabase/migration_v3.sql` dan `supabase/migration_v4_auth.sql`) sudah dijalankan di project Supabase yang dipakai.

## 4. Peta Endpoint Aktif (`app/api/`)
- Auth: `POST /api/auth/sync-profile` (JWT-verified), `POST /api/auth/forgot-password` (Resend TODO).
- AI & Chat: `POST /api/triage` (Gemini + deterministic safety rules), `POST /api/handy-chat`.
- Directory & Schedule: `GET /api/technicians`, `PATCH /api/schedule`.
- Bookings: `GET / POST / PATCH /api/bookings` (server-side UU PDP address masking + idempotency + 409 lock).
- Escrow & Payments: `POST /api/escrow` (7 actions + audit log), `POST /api/payments/midtrans/charge`, `GET /api/payments/midtrans/status`, `POST /api/webhooks/midtrans` (SHA-512 signature check).
- Demo: `POST /api/demo/reset`.

## 5. Backlog Konkret

### Jalur Backend (`feat/backend-logic`)
1. **Real Auth & Ownership Guard:** Tambahkan verifikasi opsional `Authorization: Bearer <token>` + cek kepemilikan `booking`/`slot` pada `/api/bookings`, `/api/escrow`, `/api/schedule`, dan `/api/payments/midtrans/*` untuk akun asli (sambil tetap kompatibel dengan Mode Demo). Sinkronkan RLS Supabase.
2. **Closed-Loop Review Persistence:** Tambah tabel `reviews` (migration baru) + `POST /api/reviews` (hanya untuk booking `COMPLETED`), lalu hitung ulang `technicians.rating` dan kembalikan review asli di `GET /api/technicians`.
3. **Forgot / Reset Password Delivery:** Lengkapi `POST /api/auth/forgot-password` agar `redirectTo` mengarah ke `/auth/reset-password` dan integrasikan `RESEND_API_KEY` bila ingin custom transactional email.
4. **Auto-Expiry 15m & Auto-Release 48h:** Terapkan lazy server-side check saat `GET /api/bookings` (atau cron) agar booking melewati `expires_at` otomatis menjadi `REBOOK_REQUIRED` dan `PENDING_CONFIRMATION` melewati `auto_release_at` otomatis `COMPLETED` + `PAID_OUT`.
5. **Midtrans & Dispute Edge Cases:** Verifikasi webhook `expire`/`cancel`/`deny`/`refund`, pastikan re-charge `REPAIR_BALANCE` setelah `EXPIRED`/`FAILED` menghasilkan `gateway_order_id` unik tanpa bentrok index, dan tambah action `withdraw_dispute` di `POST /api/escrow`.

### Jalur Frontend (`feat/ui-polish`)
1. **Demo Control Drawer (`FlaskConical`):** Pindahkan seluruh tombol demo inline ke dalam satu drawer yang dipicu ikon labu kimia (`FlaskConical`) di pojok kanan atas **hanya saat Mode Demo aktif**:
   - `Simulate 15m Timeout`, `Quote (08B)`, `Rebook (08C)`, `Done (09)`, `Act as Pak Budi` / `Role & Stage Shortcuts` (dari `app/bookings/page.tsx`).
   - `Act as Technician -> Mark Complete` / `Act as Technician` (dari `app/bookings/complete/page.tsx`).
   - `Simulate Instant Pay` demo backup (dari `components/MidtransPaymentSheet.tsx`).
   - Kontrol cepat `Reset Demo` dan `Switch Role`.
2. **Halaman Reset Password (`/auth/reset-password`):** Buat halaman Flat V3 untuk menerima recovery session dari link email dan menyimpan password baru via `supabase.auth.updateUser`.
3. **Wiring Review Asli & QA Mobile:** Sambungkan form rating di `app/bookings/complete/page.tsx` ke `POST /api/reviews` setelah Backend siap, dan lakukan QA visual penuh di viewport 390px–430px.
