# ToolMate — Rasionalisasi Tech Stack & Pegangan Q&A Final

Dokumen ini menjadi pegangan cepat saat presentasi dan tanya-jawab juri. Semua versi paket, nama file, dan arsitektur di bawah mengacu langsung pada codebase ToolMate saat ini.

## 1. Frontend & PWA — Next.js App Router + React + TypeScript + Tailwind CSS
- **Yang dipakai:** `next@16.4.6` (App Router), `react@19.3.0`, `typescript@5`, `tailwindcss@4.3.3`, `lucide-react@1.82.0`, desain mobile-first PWA (`max-w-[430px]`, `app/manifest.webmanifest`).
- **Kenapa memilih ini:**
  - Penghuni kos dan teknisi lokal di Depok bisa langsung buka lewat browser HP tanpa download puluhan MB di Play Store atau App Store.
  - Web Camera API dan Geolocation API sudah cukup untuk foto kerusakan dan deteksi area Depok.
  - Satu codebase melayani dua peran sekaligus (Homeowner dan Technician) dengan komponen Flat V3 yang sama.
- **Kenapa menolak alternatifnya:**
  - **Flutter / React Native:** Terlalu berat untuk tahap pilot—ada friksi install untuk user baru, proses review store lambat, dan biaya maintenance dua target build.
  - **SPA Vite terpisah:** Harus membangun server backend terpisah, mengatur CORS, dan menduplikasi tipe kontrak data.

## 2. Backend — Next.js Route Handlers (Kenapa TIDAK Memakai FastAPI)
- **Yang dipakai:** 12 Route Handlers di `app/api/**` (auth sync, forgot password, triage, handy-chat, technicians, bookings, schedule, escrow, Midtrans charge/status/webhook, demo reset) dengan kontrak tipe bersama di `types/database.ts`.
- **Kenapa memilih ini:**
  - Satu repo dan satu deployment di Vercel tanpa biaya server tambahan dan tanpa overhead CORS.
  - Kontrak tipe `types/database.ts` langsung dipakai bareng antara frontend dan backend, sehingga bug salah nama field ketahuan saat `tsc --noEmit`.
  - Cold start serverless Next.js ringan untuk pola request singkat (booking, escrow, webhook).
- **Kenapa menolak FastAPI / Python server di produksi:**
  - Menambah service FastAPI berarti dua deployment, dua pipeline CI, sinkronisasi skema Pydantic vs TypeScript manual, dan tambahan latency hop antar-server.
  - **Catatan penting tentang Python di repo:** Python hanya berjalan **offline** di `eval/run_eval.py` untuk eksperimen Cost-Sensitivity Analysis dan kalibrasi threshold $\tau^*$ (sweep $\tau = 10..90$ dengan bobot $w_{FN} = 5$ dan $10$). Runtime produksi 100% TypeScript.

## 3. Database, Spasial & Auth — Supabase PostgreSQL + PostGIS + Storage + Auth
- **Yang dipakai:** `@supabase/supabase-js@2.119.2`, PostgreSQL + PostGIS (`supabase/schema.sql`, `migration_v2.sql`, `migration_v3.sql`, `migration_v4_auth.sql`), Supabase Storage, dan Supabase Auth.
- **Kenapa memilih ini:**
  - Transaksi ACID dan **partial unique index** `idx_bookings_active_slot` di level database mencegah double-booking bahkan saat dua user menekan tombol bayar di milidetik yang sama (race condition menghasilkan kode Postgres `23505` -> HTTP `409`).
  - Query jarak teknisi terdekat dijalankan langsung di PostgreSQL lewat `ST_Distance` dan index `GIST (location)` pada `technicians`, tanpa menarik semua koordinat ke Node.js.
  - Auth dan Storage berada di platform yang sama, sehingga sinkronisasi `auth.users` ke `public.profiles` (`/api/auth/sync-profile` dan trigger `migration_v4_auth.sql`) rapi.
- **Kenapa menolak alternatifnya:**
  - **Firebase / Firestore:** Tidak punya partial unique index SQL maupun fungsi spasial PostGIS bawaan untuk query jarak + lock jadwal atomik.
  - **MongoDB:** Kurang cocok untuk relasi ketat booking -> slot -> dua tahap escrow yang butuh integritas referensial.

## 4. Multimodal AI — Gemini 3.5 Flash (`gemini-3.5-flash`) + Deterministic Safety Guard
- **Yang dipakai:** `@google/genai@3.6.1`, primary model `gemini-3.5-flash` di `app/api/triage/route.ts` dengan `temperature: 0`, fallback berantai (`gemini-2.0-flash`, `gemini-3.1-flash-lite`), layer aturan deterministik `lib/safetyRules.ts`, serta keyword fallback offline di `lib/demoFallback.ts`.
- **Kenapa memilih ini:**
  - Free tier cukup lega untuk tahap kompetisi dan pilot Depok.
  - Native multimodal (foto kerusakan + teks gejala sekaligus) dengan respons cepat dan output JSON terstruktur.
  - `temperature: 0` membuat skor bahaya konsisten dan bisa dievaluasi ulang secara reprodusibel di `eval/run_eval.py`.
  - **Strictly advisory:** Sesuai masukan Judge 1, AI hanya membantu triase awal, estimasi rentang harga, dan ringkasan kerja untuk teknisi. AI tidak pernah mengubah status booking, saldo escrow, atau memutus transaksi.
  - Layer deterministik `lib/safetyRules.ts` (15 pola chip kritis + 24 kata kunci bahaya ID/EN) memaksa `is_hazard = true` bahkan jika skor AI meleset.
- **Kenapa menolak alternatifnya:**
  - **Model berbayar murni (GPT-4o / Claude Sonnet) di tahap pilot:** Biaya per panggilan foto terlalu tinggi saat demo dan uji coba publik.
  - **AI murni tanpa rules:** Risiko false negative pada kasus listrik dekat air atau bau gosong terlalu berbahaya untuk diserahkan 100% ke probabilitas LLM.

## 5. Maps & Routing — Leaflet + ArcGIS Esri + OSRM + OSM Nominatim
- **Yang dipakai:** `leaflet@1.9.4`, tile peta ArcGIS Esri, routing jalan nyata via OSRM, reverse geocoding area Depok lewat OSM Nominatim (`lib/geo.ts`), serta fallback Haversine jika layanan routing sibuk.
- **Kenapa memilih ini:**
  - Nol billing lock-in dan tanpa risiko kartu kredit jebol seperti Google Maps Platform.
  - Tetap menampilkan rute jalan nyata, estimasi waktu tiba (ETA), dan deteksi area Depok (`Kukusan`, `Margonda`, `Beji`, `Pondok Cina`, `UI Campus Area`).
  - Privasi terjaga: alamat jalan lengkap disamarkan di server (`lib/bookingPrivacy.ts`) sampai teknisi resmi menerima pesanan.
- **Kenapa menolak alternatifnya:**
  - **Google Maps Platform:** Membutuhkan billing account aktif dan biaya per map load + Directions API cepat naik saat traffic demo.
  - **Mapbox:** Batas kuota gratis lebih ketat dan memerlukan token publik terpisah.

## 6. Payment Gateway + Escrow Logic — Midtrans Core API v2 Sandbox + Server State Machine
- **Yang dipakai:** Pure `fetch` ke Midtrans Core API v2 Sandbox di `lib/midtrans.ts` (tanpa SDK pihak ketiga tambahan), `POST /api/payments/midtrans/charge`, `GET /api/payments/midtrans/status`, `POST /api/webhooks/midtrans`, serta mesin status escrow dua tahap di `app/api/escrow/route.ts` dan `lib/escrowSync.ts`.
- **Hubungan Midtrans vs Escrow (penting dijelaskan lugas):**
  - **Midtrans** berperan sebagai pipa **pay-in** resmi untuk QRIS dan Bank Virtual Account (BCA, Mandiri e-channel Biller Code/Bill Key, BNI, BRI). Setiap notifikasi webhook diverifikasi dengan tanda tangan SHA-512 memakai `crypto.timingSafeEqual` (menolak HTTP `403` jika tidak sah).
  - **Server ToolMate** menegakkan **logika escrow hold** secara terpisah: dana inspeksi Rp 35.000 (`INSPECTION_FEE`) dan sisa perbaikan (`REPAIR_BALANCE`) dicatat `HELD_IN_ESCROW` sampai syarat terpenuhi (`confirm_complete`, atau `submit_handover_report` jika quote ditolak, atau ditahan di `DISPUTED` jika ada laporan masalah dalam jendela 48 jam).
  - ToolMate **tidak menyimpan saldo e-wallet user** seperti dompet digital.
  - Di skala produksi komersial, transisi `PAID_OUT` akan memicu payout otomatis melalui **Midtrans Iris Disbursement** atau mitra split-payment berizin Bank Indonesia seperti **Xendit xenPlatform**.
- **Kenapa menolak alternatifnya:**
  - **Stripe:** Tidak mendukung QRIS dan Virtual Account bank lokal Indonesia secara native.
  - **Mock tombol bayar tanpa gateway:** Kurang meyakinkan secara teknis karena tidak menguji tanda tangan webhook, idempotensi, dan server-authoritative amount.

## 7. Auth Email & Reset Password — Supabase Auth + Gmail Custom SMTP
- **Yang dipakai:** Supabase Auth (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`) dengan Gmail Custom SMTP dan redirect URL `http://localhost:3000/auth/reset-password` (serta halaman `app/auth/forgot-password/page.tsx` dan `app/auth/reset-password/page.tsx`).
- **Kenapa memilih ini:**
  - Gratis dan langsung bisa mengirim email verifikasi akun maupun link reset password ke alamat email asli siapa saja (termasuk juri dan responden pilot Depok) tanpa harus membeli domain dulu.
  - Endpoint `/api/auth/forgot-password` mengembalikan respons netral agar penyerang tidak bisa menebak email terdaftar (anti email enumeration).
  - Untuk skala produksi nanti, tinggal mengganti kredensial SMTP di dashboard Supabase ke Resend (`smtp.resend.com`) atau Postmark tanpa mengubah kode frontend.
- **Kenapa menolak alternatifnya:**
  - **Default built-in email Supabase:** Rate limit sangat ketat (beberapa email per jam) dan hanya cocok untuk testing internal sangat kecil.
  - **Resend free tier tanpa domain custom:** Hanya bisa mengirim ke email milik akun developer sendiri, sehingga juri tidak bisa mencoba registrasi atau reset password dengan email pribadi mereka.

## 8. Testing & Guardrails — Vitest
- **Yang dipakai:** `vitest@3.2.7` dengan 18 automated offline server guardrail tests di `tests/guardrails.test.ts` (G01–G18) dan in-memory Supabase stub di `tests/mockSupabase.ts`.
- **Kenapa memilih ini:**
  - Berjalan kurang dari 0,5 detik secara offline tanpa butuh koneksi database atau internet.
  - Mengunci aturan bisnis paling mahal jika bocor: idempotensi booking, anti double-booking `409`, travel buffer 30 menit, kalkulasi ulang quote di server + potongan otomatis Rp 35.000, kewajiban Diagnostic Handover Report saat quote ditolak, verifikasi signature webhook Midtrans, deterministic safety override, dan masking alamat UU PDP.

---

## 9. Cheat Sheet Q&A Juri Final (Jawaban 30 Detik)

### 1. "Kenapa tidak pakai FastAPI untuk backend atau AI-nya?"
> Karena di produksi kami hanya butuh satu deployment Next.js di Vercel dengan shared TypeScript types antara UI dan API. Tidak ada overhead CORS, tidak ada dua server yang harus disinkronkan. Python tetap kami pakai, tapi khusus offline di `eval/run_eval.py` untuk kalibrasi threshold keselamatan AI ($\tau^*$) dan kurva sensitivitas biaya.

### 2. "Midtrans kan payment gateway, kok dibilang escrow?"
> Tepat—Midtrans adalah pipa pay-in kami untuk QRIS dan Virtual Account dengan verifikasi webhook SHA-512. Logika escrow-nya berjalan di state machine server ToolMate: dana masuk ditandai `HELD_IN_ESCROW` dan baru boleh berpindah ke `PAID_OUT` setelah homeowner konfirmasi selesai atau teknisi mengunggah laporan inspeksi. Kami tidak menahan saldo e-wallet user; di produksi penuh, trigger `PAID_OUT` tinggal disambungkan ke Midtrans Iris Disbursement atau Xendit xenPlatform.

### 3. "Gimana kalau Gemini API down, lambat, atau kena rate limit saat demo atau dipakai user?"
> Kami pasang tiga lapis pengaman. Pertama, fallback berantai antar-model Gemini. Kedua, layer aturan keselamatan deterministik di `lib/safetyRules.ts` yang berjalan lokal tanpa internet sehingga bahaya listrik atau bau gosong tetap memicu peringatan merah. Ketiga, keyword fallback offline di `lib/demoFallback.ts`. Selain itu AI di ToolMate bersifat strictly advisory—booking, jadwal, dan pembayaran tetap jalan normal meski AI mati.

### 4. "Bukti kompetensi teknisi selain KTP apa? Jangan-jangan cuma upload foto KTP doang."
> Verifikasi teknisi kami 3 lapis yang bisa dibuka langsung dari kartu teknisi. Lapis 1 identitas KTP dan domisili Depok. Lapis 2 kompetensi: verifikasi kelengkapan tool-kit fisik, skor screening keahlian bidang, rekomendasi komunitas/bengkel lokal, dan sertifikasi BNSP jika ada. Lapis 3 rekam jejak terukur: jumlah job selesai, rasio bebas sengketa, waktu respons rata-rata, dan ulasan terverifikasi dari order yang benar-benar selesai lewat escrow.

### 5. "Bagaimana mencegah double-booking kalau dua orang memesan teknisi dan jam yang sama bersamaan?"
> Kami mengunci di level database PostgreSQL memakai partial unique index `idx_bookings_active_slot` untuk semua status booking aktif. Jadi meskipun dua request lolos cek awal di milidetik yang sama, PostgreSQL menolak insert kedua dengan error `23505` dan API langsung mengembalikan HTTP `409` tanpa membuat jadwal bentrok. Saat teknisi menerima job, slot berdekatan juga otomatis terkunci untuk travel buffer 30 menit.

### 6. "Kenapa alamat lengkap tidak langsung ditampilkan ke teknisi?"
> Mengacu prinsip minimisasi data UU PDP, sebelum teknisi resmi menerima pesanan, API `/api/bookings` secara paksa menghapus `full_address` di sisi server dan hanya mengirim `masked_area` seperti Kukusan atau Margonda. Alamat jalan lengkap baru terbuka setelah status booking menjadi `ACCEPTED`.

### 7. "Kalau quote perbaikan ditolak homeowner, uang Rp 35.000-nya hilang percuma?"
> Tidak. Homeowner tidak membayar untuk nol hasil. Ketika quote ditolak, teknisi wajib mengunggah Diagnostic Handover Report berisi foto titik kerusakan, akar masalah, dan rekomendasi suku cadang sebelum Rp 35.000 dilepas. Laporan itu tersimpan untuk homeowner sehingga bisa langsung dibawa ke teknisi lain tanpa bayar diagnosis ulang.
