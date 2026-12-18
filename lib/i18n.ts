export type Locale = "en" | "id";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "toolmate_locale";

export function sanitizeLocale(raw: unknown): Locale {
  if (typeof raw === "string" && raw.trim().toLowerCase() === "id") {
    return "id";
  }
  return "en";
}

const EN_DICT = {
  // Navigation
  "nav.home": "Home",
  "nav.techs": "Techs",
  "nav.scan": "Scan",
  "nav.bookings": "Bookings",
  "nav.profile": "Profile",
  "nav.jobs": "Jobs",
  "nav.activeJob": "Active Job",
  "nav.schedule": "Schedule",

  // Services & Service Separation (Strict)
  "service.ac": "AC Repair",
  "service.acDesc": "Leaks, weak cooling, wash",
  "service.plumbing": "Plumbing",
  "service.plumbingDesc": "Pipe leaks, clogs, pump fix",
  "service.electrical": "Electrical",
  "service.electricalDesc": "Tripping MCB, outlets, wiring",
  "service.onlineConsultName": "Online Tech Consultant",
  "service.onlineConsultPrice": "Rp 15,000",
  "service.onSiteProName": "On-Site Verified Pro",
  "service.onSiteProPrice": "Rp 35,000",

  // Login / Entry (/)
  "login.heroTitle": "Verified Home Repairs, Made Simple.",
  "login.welcomeBack": "Welcome back",
  "login.subtitle": "Sign in to book verified home repair technicians.",
  "login.email": "Email",
  "login.password": "Password",
  "login.passwordPlaceholder": "Enter your password",
  "login.forgotPassword": "Forgot password?",
  "login.signIn": "Sign In",
  "login.signingIn": "Signing In...",
  "login.noAccount": "Don't have an account?",
  "login.signUp": "Sign Up",
  "login.tryDemo": "Try Instant Demo →",
  "login.support": "Support: help@toolmate.id",

  // Demo Selector (/demo)
  "demo.title": "Instant Demo",
  "demo.subtitle": "Choose a role to preview ToolMate.",
  "demo.homeowner": "Homeowner",
  "demo.technician": "Technician",
  "demo.reset": "Reset Demo Data",
  "demo.resetting": "Resetting...",

  // Home (/home)
  "home.hi": "Hi, {name}",
  "home.heroTitle": "Safe, verified\nhome repairs.",
  "home.heroSubtitle":
    "Rp 35,000 inspection fee deducts 100% from your repair bill. Pay repair after approval.",
  "home.scanCta": "Scan Issue Photo",
  "home.askHandy": "Not sure yet? Ask Handy AI",
  "home.services": "Services",
  "home.activeBooking": "Active Booking",
  "home.noActiveBooking": "No active booking yet — pick a service above",
  "home.startNewRepair": "Start a New Home Repair",
  "home.waitingTech": "Waiting for {name} · {time} left",
  "home.acceptedVisit": "{name} accepted · Preparing visit",
  "theme.question": "Light or dark mode?",
  "theme.subtitle": "Flip the switch anytime",

  // Signup (/signup) & 4-Step Wizard
  "signup.title": "Create Account",
  "signup.subtitleHomeowner": "Join ToolMate for verified home repairs.",
  "signup.subtitleTech": "Apply as an Individual Partner in 4 quick steps.",
  "signup.roleHomeowner": "Homeowner",
  "signup.roleTech": "Technician",
  "signup.stepOf": "Step {step} of 4",
  "signup.step1Short": "Profile",
  "signup.step1Title": "Profile & Trade",
  "signup.step2Short": "Identity",
  "signup.step2Title": "Identity & Background",
  "signup.step3Short": "Skills",
  "signup.step3Title": "Competency & Certification",
  "signup.step4Short": "Payout",
  "signup.step4Title": "Payout Account & Consent",
  "signup.fullName": "Full Name",
  "signup.phone": "Active Phone / WhatsApp",
  "signup.tradeCategory": "Trade Category",
  "signup.experience": "Years of Experience",
  "signup.ktpLabel": "ID Card (KTP) Photo",
  "signup.selfieKtpLabel": "Selfie Holding ID Card (Selfie + KTP)",
  "signup.domicileLabel": "Proof of Residence (Surat Domisili)",
  "signup.skckLabel": "Police Clearance (SKCK)",
  "signup.skckDomicileNote":
    "SKCK is preferred; if unavailable yet, Proof of Residence (Surat Domisili) can substitute during initial review.",
  "signup.kkLabel": "Family Card (Kartu Keluarga / KK)",
  "signup.kkHelper":
    "Optional family card photo to further strengthen identity verification.",
  "signup.workToolsLabel": "Photo with Work Tools",
  "signup.workToolsHelper":
    "Optional photo showing your service tools (e.g. AC gauge, pipe wrench, or multimeter) to confirm field readiness.",
  "signup.portfolioRatingLabel": "Work Portfolio or Rating Screenshot",
  "signup.portfolioRatingHelper":
    "Optional past work photos or rating screenshots from other service apps as alternative proof of experience.",
  "signup.recommendedBadge": "Recommended — speeds up review",
  "signup.requiredBadge": "Required",
  "signup.optionalBadge": "Optional",
  "signup.skipOptionalBadge": "Skip / Optional",
  "signup.certPhotoLabel": "Professional Certificate Photo (BNSP or equivalent)",
  "signup.partnerTrainingLabel":
    "I don't have a formal certificate yet — I'm interested in joining ToolMate's partner training & competency assessment.",
  "signup.payoutBank": "Payout Bank",
  "signup.bcaPreferred": "BCA preferred for faster payouts",
  "signup.accountNumber": "Account Number",
  "signup.accountHolder": "Account Holder Name",
  "signup.bankBookLabel": "Bank Passbook / Savings Book Photo",
  "signup.back": "Back",
  "signup.nextPrefix": "Next: {step}",
  "signup.submitHomeowner": "Create Account",
  "signup.submitTech": "Submit Technician Application",
  "signup.alreadyHaveAccount": "Already have an account?",

  // Diagnosis (/diagnosis)
  "diagnosis.title": "Safety & Consultation Report",
  "diagnosis.safetyAlert": "Safety Alert",
  "diagnosis.lowRisk": "Low Safety Risk",
  "diagnosis.riskScore": "Risk {score}/100",
  "diagnosis.emergencyHotlines": "Emergency hotlines",
  "diagnosis.lowRiskBody":
    "No immediate electrical or flood hazard detected. Handy shares possible causes and initial safety steps only—never DIY repair steps. Choose Online Tech Consultant (Rp 15,000) or book an On-Site Verified Pro (Rp 35,000) below.",
  "diagnosis.jobBriefHeader": "CONSULTATION REPORT",
  "diagnosis.marketPrice": "Estimated Market Price Range",
  "diagnosis.chooseHow": "CHOOSE HOW TO FIX THIS",
  "diagnosis.bookOnSite": "Book Technician (Rp 35,000)",
  "diagnosis.startOnlineConsult": "Start Online Consultation (Rp 15,000)",
  "diagnosis.resumeOnlineConsult": "Resume Online Consultation",
  "diagnosis.lockedForSafety":
    "Locked for your safety. High-risk issues require an On-Site Verified Pro so you stay safe.",
  "diagnosis.creditedToRepair": "Credited to repair",
  "diagnosis.recommended": "Recommended",
  "diagnosis.liveHumanPro": "Live human pro",
  "diagnosis.locked": "Locked",
  "diagnosis.autoAttached": "Auto-attached to technician dispatch",

  // Handy Quick Chat
  "handy.title": "Ask Handy",
  "handy.disclaimer":
    "Handy checks possible causes & initial safety steps only, without DIY repair steps",
  "handy.hazardBanner": "Safety Hazard Detected",
  "handy.scanForSafety": "Scan Issue for Safety Check",
  "handy.scanPhoto": "Scan Issue Photo",
  "handy.checking": "Handy is checking",
  "handy.readyForSafety": "Ready for a proper safety check?",
  "handy.escalationBody":
    "Scan a photo of the issue to run a safety check and unlock Online Tech Consultant (Rp 15,000) or On-Site Verified Pro (Rp 35,000).",

  // Profile (/profile)
  "profile.title": "Profile",
  "profile.languageTitle": "Language / Bahasa",
  "profile.languageSubtitle": "Switch app and Handy AI language anytime",
  "profile.english": "English",
  "profile.indonesian": "Bahasa Indonesia",
  "profile.languageSaved": "Language updated to English.",
  "profile.signOut": "Sign Out",
  "profile.resetDemo": "Reset Demo Data",
  "profile.privacyTitle": "Privacy & Data Ethics",
  "profile.helpTitle": "Help & Safety",
  "profile.underVerificationTitle": "Under Verification",
  "profile.underVerificationBody":
    "Our verification team is reviewing your documents and will notify you once your partner account is active.",
  "profile.paymentRefunds": "Payment & Refunds",
  "profile.payoutAccounts": "Payout Accounts",
  "profile.replayHomeTour": "Replay Welcome & Tour",
  "profile.replayTechTour": "Replay Technician Tour",

  // Refund & Payment Protection Clarity (No E-Wallet / Original Payment Method)
  "refund.originalMethodBanner":
    "Your protected fee is never forfeited and never locked in a forced wallet balance. If you cancel after a technician declines or misses the 15-minute window, or if a dispute is resolved as a refund, funds return directly to your original payment method.",
  "refund.originalMethodShort":
    "Cancelled or dispute-approved refunds return directly to your original payment method—never forfeited.",
  "refund.fallbackTitle": "Switch Technician (No Extra Fee)",
  "refund.fallbackSafeTitle": "Your Rp 35,000 is still protected",
  "refund.fallbackBody":
    "Your fee is never forfeited. Tap 1-Tap Backup Rebook to move this booking to another verified technician at zero extra fee, or cancel for a full refund to your original payment method.",
  "refund.cancelAndRefundBtn": "Cancel & Refund to Original Payment Method",

  // Secondary Screens: Technicians, Checkout, Bookings, Tech Jobs, Pro Chat
  "technicians.title": "Verified Technicians",
  "technicians.allPros": "All Pros",
  "checkout.title": "Checkout & Payment Protection",
  "checkout.payInspection": "Pay Protected Inspection Fee",
  "bookings.title": "Booking Status",
  "bookings.feeProtected": "Fee Protected",
  "techJobs.title": "Technician Dashboard",
  "techJobs.onsiteTab": "On-Site Verified Pro",
  "techJobs.consultTab": "Online Tech Consultant",
  "techJobs.onlineTaking": "Online · Taking Jobs",
  "techJobs.offlineNotTaking": "Offline · Not Taking Jobs",
  "techJobs.protectedEarnings": "Protected Earnings",
  "proChat.orderChannel": "Order Chat",
  "proChat.supportChannel": "Support Mediation",
  "proChat.placeholder": "Write a message...",
  // Batch 14B-1 shared wave-1 terms (entry/auth, profile, technician, admin)
  "common.demo": "Demo",
  "common.back": "Back",
  "common.close": "Close",
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.saving": "Saving...",
  "common.on": "On",
  "common.off": "Off",
  "common.loading": "Loading...",
  "common.jobsCount": "{count} jobs",
  "common.slot": "Slot",
  "common.currentRole": "Currently: {role}",
  "common.roleHomeowner": "Homeowner",
  "common.roleTechnician": "Technician",
  "schedule.weekdayHours": "Mon – Fri Window",
  "schedule.weekendHours": "Sat – Sun Window",
  "schedule.travelBuffer": "30-min travel buffer",
  "schedule.slotClosed": "Blocked",
  "schedule.closedOfflineDesc": "Blocked for offline work",
  "schedule.manageTitle": "Manage Schedule Blocks",
  "schedule.manageSubtitle": "1-tap block offline jobs & working hours",
  "profile.workBaseTitle": "Work Base & Service Radius",
  "profile.coverageUpTo": "Covers up to {km} km",
} as const;

export type TranslationKey = keyof typeof EN_DICT;

const ID_DICT: Record<TranslationKey, string> = {
  // Navigation
  "nav.home": "Beranda",
  "nav.techs": "Teknisi",
  "nav.scan": "Pindai",
  "nav.bookings": "Pesanan",
  "nav.profile": "Profil",
  "nav.jobs": "Tugas",
  "nav.activeJob": "Tugas Aktif",
  "nav.schedule": "Jadwal",

  // Services & Service Separation (Strict)
  "service.ac": "Servis AC",
  "service.acDesc": "Bocor, cuci, kurang dingin",
  "service.plumbing": "Saluran & Pipa",
  "service.plumbingDesc": "Bocor, mampet, pompa",
  "service.electrical": "Kelistrikan",
  "service.electricalDesc": "MCB jeglek, saklar, kabel",
  "service.onlineConsultName": "Konsultan Teknis Online",
  "service.onlineConsultPrice": "Rp 15.000",
  "service.onSiteProName": "Teknisi Kunjungan Terverifikasi",
  "service.onSiteProPrice": "Rp 35.000",

  // Login / Entry (/)
  "login.heroTitle": "Perbaikan Rumah Terverifikasi, Lebih Praktis.",
  "login.welcomeBack": "Selamat datang kembali",
  "login.subtitle": "Masuk untuk memesan teknisi perbaikan rumah terverifikasi.",
  "login.email": "Email",
  "login.password": "Kata Sandi",
  "login.passwordPlaceholder": "Masukkan kata sandi Anda",
  "login.forgotPassword": "Lupa kata sandi?",
  "login.signIn": "Masuk",
  "login.signingIn": "Sedang masuk...",
  "login.noAccount": "Belum punya akun?",
  "login.signUp": "Daftar",
  "login.tryDemo": "Coba Demo Instan →",
  "login.support": "Bantuan: help@toolmate.id",

  // Demo Selector (/demo)
  "demo.title": "Demo Instan",
  "demo.subtitle": "Pilih peran untuk mencoba ToolMate.",
  "demo.homeowner": "Pemilik Rumah",
  "demo.technician": "Teknisi",
  "demo.reset": "Atur Ulang Data Demo",
  "demo.resetting": "Mengatur ulang...",

  // Home (/home)
  "home.hi": "Halo, {name}",
  "home.heroTitle": "Perbaikan rumah\naman & terverifikasi.",
  "home.heroSubtitle":
    "Biaya pengecekan Rp 35.000 memotong 100% tagihan perbaikan. Bayar perbaikan setelah setuju.",
  "home.scanCta": "Foto & Cek Masalah",
  "home.askHandy": "Belum yakin? Tanya Handy AI",
  "home.services": "Layanan",
  "home.activeBooking": "Pesanan Aktif",
  "home.noActiveBooking": "Belum ada pesanan aktif — pilih layanan di atas",
  "home.startNewRepair": "Mulai Perbaikan Rumah Baru",
  "home.waitingTech": "Menunggu {name} · sisa {time}",
  "home.acceptedVisit": "{name} menerima · Menyiapkan kunjungan",
  "theme.question": "Mode terang atau gelap?",
  "theme.subtitle": "Geser saklar kapan saja",

  // Signup (/signup) & 4-Step Wizard
  "signup.title": "Buat Akun",
  "signup.subtitleHomeowner": "Gabung ToolMate untuk perbaikan rumah terverifikasi.",
  "signup.subtitleTech": "Daftar sebagai Mitra Perseorangan dalam 4 langkah singkat.",
  "signup.roleHomeowner": "Pemilik Rumah",
  "signup.roleTech": "Teknisi",
  "signup.stepOf": "Langkah {step} dari 4",
  "signup.step1Short": "Profil",
  "signup.step1Title": "Profil & Keahlian",
  "signup.step2Short": "Identitas",
  "signup.step2Title": "Identitas & Latar Belakang",
  "signup.step3Short": "Sertifikasi",
  "signup.step3Title": "Kompetensi & Sertifikasi",
  "signup.step4Short": "Rekening",
  "signup.step4Title": "Rekening Pencairan & Persetujuan",
  "signup.fullName": "Nama Lengkap",
  "signup.phone": "Nomor HP / WhatsApp Aktif",
  "signup.tradeCategory": "Kategori Keahlian",
  "signup.experience": "Pengalaman Kerja",
  "signup.ktpLabel": "Foto KTP",
  "signup.selfieKtpLabel": "Selfie Memegang KTP (Selfie + KTP)",
  "signup.domicileLabel": "Surat Domisili",
  "signup.skckLabel": "SKCK",
  "signup.skckDomicileNote":
    "SKCK diutamakan; jika belum tersedia, Surat Domisili dapat menjadi pengganti saat peninjauan awal.",
  "signup.kkLabel": "Kartu Keluarga (KK)",
  "signup.kkHelper":
    "Foto Kartu Keluarga opsional untuk memperkuat verifikasi identitas mitra.",
  "signup.workToolsLabel": "Foto dengan Peralatan Kerja",
  "signup.workToolsHelper":
    "Foto opsional bersama peralatan kerja Anda (mis. alat servis AC, kunci pipa, atau multimeter) sebagai bukti kesiapan kerja.",
  "signup.portfolioRatingLabel": "Portofolio atau Screenshot Rating Aplikasi Lain",
  "signup.portfolioRatingHelper":
    "Foto hasil kerja atau tangkapan layar rating dari aplikasi lain sebagai bukti pengalaman alternatif tanpa sertifikat formal.",
  "signup.recommendedBadge": "Disarankan — mempercepat peninjauan",
  "signup.requiredBadge": "Wajib",
  "signup.optionalBadge": "Opsional",
  "signup.skipOptionalBadge": "Lewati / Opsional",
  "signup.certPhotoLabel": "Foto Sertifikat Profesi (BNSP atau setara)",
  "signup.partnerTrainingLabel":
    "Saya belum memiliki sertifikat resmi — saya bersedia mengikuti pelatihan mitra & asesmen kompetensi ToolMate.",
  "signup.payoutBank": "Bank Pencairan",
  "signup.bcaPreferred": "BCA diutamakan agar pencairan lebih cepat",
  "signup.accountNumber": "Nomor Rekening",
  "signup.accountHolder": "Nama Pemilik Rekening",
  "signup.bankBookLabel": "Foto Buku Tabungan",
  "signup.back": "Kembali",
  "signup.nextPrefix": "Lanjut: {step}",
  "signup.submitHomeowner": "Buat Akun",
  "signup.submitTech": "Kirim Pendaftaran Teknisi",
  "signup.alreadyHaveAccount": "Sudah punya akun?",

  // Diagnosis (/diagnosis)
  "diagnosis.title": "Hasil Cek & Laporan Konsultasi",
  "diagnosis.safetyAlert": "Peringatan Bahaya",
  "diagnosis.lowRisk": "Risiko Keamanan Rendah",
  "diagnosis.riskScore": "Risiko {score}/100",
  "diagnosis.emergencyHotlines": "Nomor darurat",
  "diagnosis.lowRiskBody":
    "Tidak ada bahaya listrik atau banjir langsung. Handy hanya membantu cek kemungkinan penyebab dan pengamanan awal—tanpa langkah perbaikan mandiri. Pilih Konsultan Teknis Online (Rp 15.000) atau pesan Teknisi Kunjungan Terverifikasi (Rp 35.000) di bawah.",
  "diagnosis.jobBriefHeader": "LAPORAN KONSULTASI",
  "diagnosis.marketPrice": "Perkiraan Harga Pasar",
  "diagnosis.chooseHow": "PILIH CARA PENANGANAN",
  "diagnosis.bookOnSite": "Pesan Teknisi (Rp 35.000)",
  "diagnosis.startOnlineConsult": "Mulai Konsultasi Online (Rp 15.000)",
  "diagnosis.resumeOnlineConsult": "Lanjutkan Konsultasi Online",
  "diagnosis.lockedForSafety":
    "Dikunci demi keselamatan Anda. Masalah berisiko tinggi memerlukan Teknisi Kunjungan Terverifikasi.",
  "diagnosis.creditedToRepair": "Dipotong dari perbaikan",
  "diagnosis.recommended": "Disarankan",
  "diagnosis.liveHumanPro": "Spesialis langsung",
  "diagnosis.locked": "Terkunci",
  "diagnosis.autoAttached": "Otomatis terlampir ke teknisi",

  // Handy Quick Chat
  "handy.title": "Tanya Handy",
  "handy.disclaimer":
    "Handy hanya membantu cek kemungkinan penyebab & pengamanan awal, tanpa langkah perbaikan mandiri",
  "handy.hazardBanner": "Potensi Bahaya Terdeteksi",
  "handy.scanForSafety": "Pindai Masalah untuk Cek Keamanan",
  "handy.scanPhoto": "Pindai Foto Masalah",
  "handy.checking": "Handy sedang memeriksa",
  "handy.readyForSafety": "Siap cek keamanan lebih menyeluruh?",
  "handy.escalationBody":
    "Pindai foto masalah untuk cek keamanan dan membuka Konsultan Teknis Online (Rp 15.000) atau Teknisi Kunjungan Terverifikasi (Rp 35.000).",

  // Profile (/profile)
  "profile.title": "Profil",
  "profile.languageTitle": "Bahasa / Language",
  "profile.languageSubtitle": "Ubah bahasa aplikasi dan Handy AI kapan saja",
  "profile.english": "English",
  "profile.indonesian": "Bahasa Indonesia",
  "profile.languageSaved": "Bahasa diubah ke Bahasa Indonesia.",
  "profile.signOut": "Keluar",
  "profile.resetDemo": "Atur Ulang Data Demo",
  "profile.privacyTitle": "Privasi & Etika Data",
  "profile.helpTitle": "Bantuan & Keamanan",
  "profile.underVerificationTitle": "Sedang Dalam Verifikasi",
  "profile.underVerificationBody":
    "Tim kami sedang meninjau dokumen Anda dan akan menghubungi segera setelah akun mitra aktif.",
  "profile.paymentRefunds": "Pembayaran & Pengembalian Dana",
  "profile.payoutAccounts": "Rekening Pencairan",
  "profile.replayHomeTour": "Ulangi Panduan Awal",
  "profile.replayTechTour": "Ulangi Panduan Teknisi",

  // Refund & Payment Protection Clarity (No E-Wallet / Original Payment Method)
  "refund.originalMethodBanner":
    "Dana terlindungi Anda tidak pernah hangus dan tidak ditahan sebagai saldo dompet paksa. Jika Anda membatalkan setelah teknisi menolak atau melewati batas 15 menit, atau sengketa diputuskan pengembalian dana, dana dikembalikan ke metode pembayaran asal.",
  "refund.originalMethodShort":
    "Pembatalan atau keputusan pengembalian dana dikembalikan langsung ke metode pembayaran asal—tidak hangus.",
  "refund.fallbackTitle": "Pindah Teknisi (Tanpa Biaya Tambahan)",
  "refund.fallbackSafeTitle": "Biaya Rp 35.000 Anda tetap terlindungi",
  "refund.fallbackBody":
    "Dana Anda tidak hangus. Ketuk Pindah Teknisi 1-Tap untuk mengalihkan pesanan ke teknisi terverifikasi cadangan tanpa biaya tambahan, atau batalkan untuk pengembalian dana penuh ke metode pembayaran asal.",
  "refund.cancelAndRefundBtn": "Batalkan & Kembalikan ke Metode Bayar Asal",

  // Secondary Screens: Technicians, Checkout, Bookings, Tech Jobs, Pro Chat
  "technicians.title": "Teknisi Terverifikasi",
  "technicians.allPros": "Semua Teknisi",
  "checkout.title": "Pembayaran & Perlindungan Dana",
  "checkout.payInspection": "Bayar Biaya Pengecekan Terlindungi",
  "bookings.title": "Status Pesanan",
  "bookings.feeProtected": "Dana Terlindungi",
  "techJobs.title": "Dasbor Teknisi",
  "techJobs.onsiteTab": "Teknisi Kunjungan Terverifikasi",
  "techJobs.consultTab": "Konsultan Teknis Online",
  "techJobs.onlineTaking": "Online · Terima Tugas",
  "techJobs.offlineNotTaking": "Offline · Tidak Menerima Tugas",
  "techJobs.protectedEarnings": "Pendapatan Terlindungi",
  "proChat.orderChannel": "Chat Pesanan",
  "proChat.supportChannel": "Mediasi Bantuan",
  "proChat.placeholder": "Tulis pesan...",
  // Batch 14B-1 shared wave-1 terms (entry/auth, profile, technician, admin)
  "common.demo": "Demo",
  "common.back": "Kembali",
  "common.close": "Tutup",
  "common.cancel": "Batal",
  "common.save": "Simpan",
  "common.saving": "Menyimpan...",
  "common.on": "Aktif",
  "common.off": "Nonaktif",
  "common.loading": "Memuat...",
  "common.jobsCount": "{count} tugas",
  "common.slot": "Jadwal",
  "common.currentRole": "Peran saat ini: {role}",
  "common.roleHomeowner": "Pemilik Rumah",
  "common.roleTechnician": "Teknisi",
  "schedule.weekdayHours": "Jam Kerja Sen – Jum",
  "schedule.weekendHours": "Jam Kerja Sab – Min",
  "schedule.travelBuffer": "Jeda perjalanan 30 mnt",
  "schedule.slotClosed": "Tutup",
  "schedule.closedOfflineDesc": "Tutup — jadwal di luar aplikasi",
  "schedule.manageTitle": "Atur Jadwal Tutup",
  "schedule.manageSubtitle": "Tutup jadwal 1-ketuk untuk pekerjaan di luar aplikasi",
  "profile.workBaseTitle": "Area Kerja & Jangkauan",
  "profile.coverageUpTo": "Jangkauan hingga {km} km",
};

export const DICTIONARY: Record<Locale, Record<TranslationKey, string>> = {
  en: EN_DICT,
  id: ID_DICT,
};

/** Inline bilingual pick for page-specific copy: `pick(locale, "Save", "Simpan")`. */
export function pick(locale: Locale, en: string, id: string): string {
  return sanitizeLocale(locale) === "id" ? id : en;
}

/** A message kept in both languages so stored UI state never goes stale on toggle. */
export interface BilingualText {
  en: string;
  id: string;
}

export function bi(en: string, id: string): BilingualText {
  return { en, id };
}

/** BCP 47 tag for Intl number/date formatting of the active locale. */
export function intlTag(locale: Locale): "id-ID" | "en-GB" {
  return sanitizeLocale(locale) === "id" ? "id-ID" : "en-GB";
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const safeLocale = sanitizeLocale(locale);
  const template = DICTIONARY[safeLocale]?.[key] || DICTIONARY.en[key] || "";
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_match, token: string) =>
    params[token] !== undefined ? String(params[token]) : ""
  );
}
