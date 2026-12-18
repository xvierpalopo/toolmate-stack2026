import type { Locale } from "@/lib/i18n";
import type { TradeCategory, UserRole } from "@/types/database";

export interface HandySuggestedAction {
  label: string;
  href: string;
}

export interface HandyPageContextPayload {
  pathname: string;
  screenName: string;
  activeRole: UserRole;
}

export interface HandyAppSnapshot {
  locationArea: string;
  tradeCategory: TradeCategory;
  issueSummary: string;
  safetyAlert: string | null;
  estimatedMin: number;
  estimatedMax: number;
  technicianName: string;
  selectedSlot: string;
  bookingStage: string;
  completionStatus: string;
  quoteTotal: number;
  quoteRemaining: number;
  isOnline: boolean;
  privacyHideAddress: boolean;
}

export interface HandyPageConfig {
  screenName: string;
  quickQuestions: string[];
  defaultWelcome: string;
}

function formatK(amount: number): string {
  return `${Math.round(Math.max(0, amount) / 1000)}k`;
}

export function getHandyPageConfig({
  pathname,
  activeRole,
  technicianName = "Pak Budi",
  estimatedMin = 150000,
  estimatedMax = 300000,
  completionStatus = "pending_confirm",
  locale = "en",
}: {
  pathname: string;
  activeRole: UserRole;
  technicianName?: string;
  estimatedMin?: number;
  estimatedMax?: number;
  completionStatus?: string;
  locale?: Locale;
}): HandyPageConfig {
  const isId = locale === "id";
  if (pathname === "/home") {
    return {
      screenName: isId ? "Beranda" : "Home",
      quickQuestions: isId
        ? [
            "Bagaimana cara kerja ToolMate?",
            "Kisaran biaya servis AC bocor?",
            "Bagaimana teknisi diverifikasi?",
          ]
        : [
            "How does ToolMate work?",
            "Typical AC leak cost in your area?",
            "How are technicians verified?",
          ],
      defaultWelcome: isId
        ? "Ada kendala di rumah atau ingin tahu cara perlindungan pembayaran ToolMate? Pilih pertanyaan di bawah atau langsung ketik saja."
        : "Need help with a home repair or curious how ToolMate protects your booking? Tap a question below or ask me anything!",
    };
  }

  if (pathname.startsWith("/scan")) {
    return {
      screenName: isId ? "Deteksi Masalah Berbasis AI" : "AI Issue Detection",
      quickQuestions: isId
        ? [
            "Tips foto masalah yang jelas?",
            "Gejala apa yang perlu diwaspadai?",
            "Bagaimana jika belum tahu penyebabnya?",
          ]
        : [
            "How to take a clear repair photo?",
            "What symptoms are urgent?",
            "What if I don't know the cause?",
          ],
      defaultWelcome: isId
        ? "Foto atau unggah bagian yang bermasalah. Handy akan bantu cek potensi bahaya listrik atau air serta kisaran biaya wajarnya."
        : "Snap or upload a photo of the problem area—I can check electrical or water hazards and estimate fair local costs.",
    };
  }

  if (pathname.startsWith("/diagnosis")) {
    return {
      screenName: isId ? "Laporan Konsultasi" : "Consultation Report",
      quickQuestions: isId
        ? [
            "Kenapa MCB perlu dimatikan?",
            `Kenapa estimasinya Rp ${formatK(estimatedMin)}–${formatK(estimatedMax)}?`,
            "Apakah teknisi melihat foto saya?",
          ]
        : [
            "Why should I turn off the MCB?",
            `How is Rp ${formatK(estimatedMin)}–${formatK(estimatedMax)} estimated?`,
            "Does the tech see my photo?",
          ],
      defaultWelcome: isId
        ? "Saya sudah menyiapkan hasil cek keamanan dan Laporan Konsultasi. Tanyakan saja soal peringatan listrik atau kisaran biayanya."
        : "I prepared your safety check and Consultation Report. Ask me about the electrical warning or local repair pricing!",
    };
  }

  if (pathname.startsWith("/technicians")) {
    return {
      screenName: isId ? "Pilih Teknisi" : "Choose Technician",
      quickQuestions: isId
        ? [
            "Untuk apa biaya pengecekan Rp 35.000?",
            "Apa arti KTP Terverifikasi?",
            "Bagaimana jika jadwal tidak tersedia?",
          ]
        : [
            "Why is there a Rp 35,000 fee?",
            "What does KTP Verified mean?",
            "What if my schedule isn't available?",
          ],
      defaultWelcome: isId
        ? "Semua teknisi di sini sudah lolos verifikasi KTP dan keahlian, dengan jadwal kunjungan dan jeda perjalanan 30 menit."
        : "All technicians shown here are KTP Verified nearby in your area with live arrival schedules and 30-min travel buffers.",
    };
  }

  if (pathname.startsWith("/checkout")) {
    return {
      screenName: isId ? "Pembayaran Pengecekan" : "Inspection Payment",
      quickQuestions: isId
        ? [
            "Apakah ini memakai uang sungguhan?",
            "Bagaimana jika teknisi menolak?",
            "Bagaimana Rp 35.000 memotong tagihan?",
          ]
        : [
            "Is real money charged here?",
            "What if the tech declines after I pay?",
            "How is my Rp 35k protected?",
          ],
      defaultWelcome: isId
        ? "Mode demo aktif (tanpa transaksi uang sungguhan). Biaya pengecekan Rp 35.000 langsung memotong 100% tagihan perbaikan jika Anda setuju."
        : "Demo checkout is active (no real money charged). Your Rp 35,000 inspection fee stays held and deducts 100% from an approved repair quote.",
    };
  }

  if (pathname === "/bookings/quote") {
    return {
      screenName: isId ? "Persetujuan Penawaran" : "Quote Approval",
      quickQuestions: isId
        ? [
            "Apakah rincian harga ini wajar?",
            "Kenapa Rp 35.000 langsung memotong?",
            "Apa yang terjadi jika saya tolak?",
          ]
        : [
            "Is this itemized quote fair?",
            "Why is Rp 35,000 deducted?",
            "What happens if I decline the quote?",
          ],
      defaultWelcome: isId
        ? "Periksa rincian suku cadang dan jasa terhadap kisaran harga pasar sebelum menyetujui atau menolak penawaran."
        : "Review each spare part and labor fee here against my local reference range before deciding to approve or decline.",
    };
  }

  if (pathname === "/bookings/fallback") {
    return {
      screenName: isId ? "Pindah Teknisi 1-Tap" : "1-Tap Rebook",
      quickQuestions: isId
        ? [
            "Apakah saya perlu bayar Rp 35.000 lagi?",
            "Apakah teknisi pengganti dapat laporan saya?",
            "Seberapa cepat pindah teknisi?",
          ]
        : [
            "Do I have to pay Rp 35,000 again?",
            "Does the replacement pro get my report?",
            "How fast is 1-Tap Rebook?",
          ],
      defaultWelcome: isId
        ? "Tidak perlu mengulang dari awal. Biaya pengecekan Rp 35.000 dan laporan Anda otomatis diteruskan saat memilih teknisi pengganti."
        : "No need to start over—your Rp 35,000 inspection fee and report transfer automatically when you tap 1-Tap Rebook.",
    };
  }

  if (pathname === "/bookings/complete") {
    if (completionStatus === "disputed") {
      return {
        screenName: isId ? "Kendala Ditinjau" : "Issue Under Review",
        quickQuestions: isId
          ? [
              "Berapa lama dana ditahan?",
              "Apa yang terjadi saat ditinjau?",
              "Bisakah saya tarik laporan kendala?",
            ]
          : [
              "How long is the payout paused?",
              "What happens during review?",
              "Can I withdraw my report?",
            ],
        defaultWelcome: isId
          ? "Pencairan dana ditahan sementara selama laporan kendala Anda ditinjau. Tanyakan jika ingin tahu proses penyelesaiannya."
          : "Your payout is paused while your issue report is reviewed. Ask me how resolution or withdrawing works!",
      };
    }

    if (completionStatus === "completed") {
      return {
        screenName: isId ? "Selesai & Ulasan" : "Completed & Review",
        quickQuestions: isId
          ? [
              "Bagaimana cara kerja ulasan terverifikasi?",
              "Bagaimana jika masalah muncul lagi?",
              "Cara pesan perbaikan baru?",
            ]
          : [
              "How do Verified Reviews work?",
              "What if an issue appears later?",
              "How to book another repair?",
            ],
        defaultWelcome: isId
          ? "Perbaikan selesai dan pembayaran telah diteruskan. Silakan beri ulasan terverifikasi untuk membantu pemilik rumah lain."
          : "Repair complete and payment released! Leave a Verified Review—only real completed bookings can review technicians.",
      };
    }

    return {
      screenName: isId ? "Konfirmasi Selesai" : "Completion Confirmation",
      quickQuestions: isId
        ? [
            "Kapan pembayaran cair otomatis?",
            "Bagaimana jika AC masih bocor?",
            "Bagaimana cara lapor kendala?",
          ]
        : [
            "When does payment auto-release?",
            "What if the AC is still leaking?",
            "How do I report an issue?",
          ],
      defaultWelcome: isId
        ? "Periksa hasil perbaikan sebelum konfirmasi selesai. Dana Anda terlindungi selama 48 jam untuk konfirmasi atau lapor kendala."
        : "Inspect the completed repair before confirming. Your payment stays protected for 48 hours to confirm or report an issue.",
    };
  }

  if (pathname === "/bookings" || pathname.startsWith("/bookings/tracking")) {
    return {
      screenName: isId ? "Lacak Pesanan" : "Live Order Tracking",
      quickQuestions: isId
        ? [
            `Bagaimana jika ${technicianName} tidak membalas 15 mnt?`,
            "Apakah teknisi sudah lihat alamat lengkap?",
            "Bisakah saya batalkan & refund?",
          ]
        : [
            `What if ${technicianName} doesn't reply in 15m?`,
            "Can the tech see my full address now?",
            "Can I cancel and get a refund?",
          ],
      defaultWelcome: isId
        ? `Menunggu konfirmasi ${technicianName} dalam 15 menit. Alamat lengkap Anda tetap tersembunyi sampai teknisi menerima.`
        : `Waiting on ${technicianName}'s 15-minute response window. Your exact street address stays private until acceptance.`,
    };
  }

  if (pathname === "/profile") {
    return {
      screenName: isId ? "Profil & Pengaturan" : "Profile & Settings",
      quickQuestions: isId
        ? [
            "Cara ganti peran demo?",
            "Bagaimana verifikasi 3 lapis bekerja?",
            "Bagaimana privasi alamat dijaga?",
          ]
        : [
            "How do I switch demo roles?",
            "How does 3-layer verification work?",
            "How is my address kept private?",
          ],
      defaultWelcome: isId
        ? "Atur profil, ganti peran demo Pemilik Rumah atau Teknisi, serta sesuaikan preferensi bahasa dan tampilan di sini."
        : "Customize your profile, switch between Homeowner and Technician demo roles, or adjust privacy settings here.",
    };
  }

  if (pathname.startsWith("/tech/jobs")) {
    return {
      screenName: isId ? "Dasbor Teknisi" : "Technician Dashboard",
      quickQuestions: isId
        ? [
            "Apa yang terjadi jika lewat batas 15 menit?",
            "Apakah biaya Rp 35.000 sudah aman?",
            "Kapan alamat pelanggan dibuka?",
          ]
        : [
            "What happens if I miss the 15m timer?",
            "Is the Rp 35,000 fee already secured?",
            "When is the customer's address unlocked?",
          ],
      defaultWelcome: isId
        ? "Anda melihat Permintaan Pekerjaan Masuk sebagai teknisi terverifikasi KTP. Peringatan keselamatan dan biaya sudah terlampir di awal."
        : "You are viewing Incoming Job Requests as a KTP-verified technician. Pre-visit safety alerts and fees are attached upfront.",
    };
  }

  if (
    pathname.startsWith("/tech/active-job") ||
    pathname.startsWith("/tech/quote")
  ) {
    return {
      screenName: isId ? "Pekerjaan Aktif & Penawaran" : "Active Job & Quote",
      quickQuestions: isId
        ? [
            "Bagaimana sisa pembayaran dihitung?",
            "Kapan saya boleh mulai perbaikan?",
            "Bagaimana jika butuh suku cadang tambahan?",
          ]
        : [
            "How is remaining payment calculated?",
            "When should I start the repair?",
            "What if I need extra spare parts?",
          ],
      defaultWelcome: isId
        ? "Kirim rincian penawaran suku cadang dan jasa yang jelas sebelum mulai perbaikan—biaya pengecekan Rp 35.000 pelanggan otomatis memotong tagihan."
        : "Send a clear itemized quote of spare parts and labor before beginning repairs—the customer's Rp 35,000 fee is auto-deducted.",
    };
  }

  if (pathname.startsWith("/tech/inspection-report")) {
    return {
      screenName: isId ? "Laporan Pengecekan" : "Inspection Report",
      quickQuestions: isId
        ? [
            "Kenapa laporan ini wajib diisi?",
            "Kapan saya menerima Rp 35.000?",
            "Foto apa yang harus diunggah?",
          ]
        : [
            "Why is this report required?",
            "When do I receive my Rp 35,000?",
            "What photo should I upload?",
          ],
      defaultWelcome: isId
        ? "Saat pemilik rumah menolak penawaran, unggah 1 foto unit terbuka dan catatan penyebab agar biaya pengecekan Rp 35.000 cair."
        : "When a homeowner declines a quote, uploading 1 opened-unit photo and root-cause notes unlocks your Rp 35,000 inspection fee.",
    };
  }

  if (pathname.startsWith("/tech/schedule")) {
    return {
      screenName: isId ? "Jadwal Saya" : "My Schedule",
      quickQuestions: isId
        ? [
            "Bagaimana jeda perjalanan 30 mnt bekerja?",
            "Bisakah saya tutup jadwal untuk pekerjaan di luar aplikasi?",
            "Cara ubah jam kerja mingguan?",
          ]
        : [
            "How does the 30m travel time work?",
            "Can I block slots for offline jobs?",
            "How do I change weekly default hours?",
          ],
      defaultWelcome: isId
        ? "Ketuk jadwal 2 jam yang tersedia untuk menutup jadwal pekerjaan di luar aplikasi. ToolMate menjaga jeda perjalanan 30 menit di sekitar pesanan."
        : "Tap any open 2-hour block to reserve it for offline work. ToolMate keeps a 30-minute travel buffer around accepted jobs.",
    };
  }

  return {
    screenName:
      activeRole === "technician"
        ? isId
          ? "Ruang Kerja Teknisi"
          : "Technician Workspace"
        : isId
          ? "Asisten ToolMate"
          : "ToolMate Assistant",
    quickQuestions: isId
      ? [
          "Bagaimana cara kerja ToolMate?",
          "Kisaran biaya AC bocor di area ini?",
          "Bagaimana biaya Rp 35 rb dilindungi?",
        ]
      : [
          "How does ToolMate work?",
          "Typical AC leak cost in your area?",
          "How is my Rp 35k protected?",
        ],
    defaultWelcome: isId
      ? "Tanyakan apa saja soal perbaikan AC, saluran & pipa, kelistrikan, kisaran harga lokal, atau perlindungan pembayaran ToolMate."
      : "Ask me anything about AC, plumbing, or electrical repairs, local pricing, or how ToolMate protection works.",
  };
}
