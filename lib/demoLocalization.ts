import { intlTag, type BilingualText, type Locale } from "@/lib/i18n";

/**
 * Display-layer localization for dynamic DB/demo strings in Indonesian mode.
 *
 * Pure helpers only: nothing here touches the database, SQL, enum values or
 * API contracts. English stays untouched. Real account text that does not match
 * the curated phrase map (names, free-text notes, addresses) is returned as-is.
 */

const CURATED_ID_PHRASES: ReadonlyArray<readonly [string, string]> = [
  // Specialties & Categories
  ["AC Specialist", "Spesialis AC"],
  ["Plumbing Specialist", "Spesialis Pipa & Air"],
  ["Electrical Specialist", "Spesialis Kelistrikan"],
  ["Appliance Specialist", "Spesialis Peralatan Rumah"],
  ["General Repair", "Perbaikan Umum"],
  ["AC Repair", "Servis AC"],
  ["Plumbing", "Saluran & Pipa"],
  ["Electrical", "Kelistrikan"],
  ["Appliance", "Peralatan Rumah"],

  // Common Symptoms & Complaints
  ["Water dripping from indoor unit", "Air menetes dari unit indoor"],
  ["Dripping water", "Air menetes"],
  ["Near electrical outlet / socket", "Dekat stopkontak / colokan listrik"],
  ["Strange burning smell or sparks", "Bau gosong atau percikan api"],
  ["Weak cooling / blowing warm air", "Kurang dingin / keluar angin hangat"],
  ["Pipe leak or clogged drain", "Pipa bocor atau saluran mampet"],
  ["MCB breaker trips repeatedly", "MCB listrik sering jeglek"],
  ["AC Indoor Unit Leaking", "Unit Indoor AC Bocor Air"],
  [
    "Likely clogged drain line or frozen coil. Symptoms: Dripping water + warm air.",
    "Kemungkinan saluran pembuangan tersumbat atau koil membeku. Gejala: Air menetes + angin hangat.",
  ],
  ["AC Drain Line & Coil Leak", "Saluran Pembuangan & Koil AC Bocor"],
  ["Clogged AC drain line", "Saluran pembuangan AC tersumbat"],
  [
    "Water is leaking near a wall outlet. Turn off the room MCB breaker immediately. Do not open the AC unit yourself.",
    "Air bocor di dekat stopkontak. Segera matikan MCB ruangan. Jangan membuka unit AC sendiri.",
  ],
  [
    "Water is dripping near a wall outlet. Turn off the room MCB breaker before inspection.",
    "Air menetes di dekat stopkontak. Matikan MCB ruangan sebelum pengecekan.",
  ],
  [
    "Water dripping from indoor AC unit near wall electrical outlet",
    "Air menetes dari unit indoor AC di dekat stopkontak dinding",
  ],
  ["High risk of electrical short circuit or shock", "Risiko tinggi korsleting atau tersengat listrik"],
  ["AC Blowing Weak Cool Air", "AC Kurang Dingin"],
  [
    "Bedroom AC turns on normally with no water drip or electrical smell, but airflow feels weak. Safe for a quick online filter and thermostat check.",
    "AC kamar menyala normal tanpa tetesan air atau bau listrik, tetapi hembusan anginnya lemah. Aman untuk cek filter dan termostat lewat konsultasi online.",
  ],
  ["Home Repair Pre-Visit Assessment", "Penilaian Pra-Kunjungan Perbaikan Rumah"],
  ["Repair issue not fixed", "Masalah belum teratasi"],
  [
    "Water started dripping again from the right tray 25 minutes after the technician left.",
    "Air kembali menetes dari wadah kanan 25 menit setelah teknisi pergi.",
  ],
  ["Drain Hose Replacement", "Penggantian Selang Pembuangan"],
  ["AC Drain Flush & Service Labor", "Jasa Cuci & Servis Saluran AC"],
  [
    "Drain pipe severely clogged with sludge and elbow joint cracked, causing water overflow.",
    "Pipa pembuangan tersumbat lumpur parah dan sambungan siku retak, sehingga air meluap.",
  ],
  [
    "Drain Hose Elbow (Rp 65,000) + Flush Service (Rp 120,000)",
    "Siku Selang Pembuangan (Rp 65.000) + Jasa Cuci Saluran (Rp 120.000)",
  ],

  // Praise Tags
  ["On time", "Tepat waktu"],
  ["On Time", "Tepat Waktu"],
  ["Clean work", "Kerja rapi"],
  ["Clean Work", "Kerja Rapi"],
  ["Transparent price", "Harga transparan"],
  ["Transparent Price", "Harga Transparan"],
  ["Clear explanation", "Penjelasan jelas"],
  ["Clear Explanation", "Penjelasan Jelas"],

  // Wave 1 Technician & Admin labels
  ["Online · Taking Jobs", "Online · Terima Tugas"],
  ["Offline · Not Taking Jobs", "Offline · Tidak Terima Tugas"],
  ["Protected Earnings", "Pendapatan Terlindungi"],
  ["Verified Jobs Done", "Tugas Terverifikasi Selesai"],
  ["Off", "Nonaktif"],
  ["On", "Aktif"],
  ["Flag Safety Hazard", "Laporkan Bahaya Keselamatan"],
  ["New Job Request", "Permintaan Pekerjaan Baru"],
  ["Waiting for homeowner payment", "Menunggu pembayaran pemilik rumah"],
  ["Exact street hidden until you accept", "Alamat lengkap tersembunyi sampai Anda menerima pesanan"],
  [
    "Receive paid low-risk DIY chat requests",
    "Terima permintaan chat konsultasi berbayar berisiko rendah",
  ],
  ["Online Tech Consultant (Rp 15,000)", "Konsultan Teknis Online (Rp 15.000)"],
  ["On-Site Verified Pro (Rp 35,000)", "Teknisi Kunjungan Terverifikasi (Rp 35.000)"],
  ["Online Tech Consultant", "Konsultan Teknis Online"],
  ["On-Site Verified Pro", "Teknisi Kunjungan Terverifikasi"],
  ["Reset Password", "Atur Ulang Kata Sandi"],
  ["Inspection Fee", "Biaya Pengecekan"],
  ["Repair Balance", "Sisa Biaya Perbaikan"],

  // Common Quote / Handover / Error strings
  ["AC Drain Flush & Seal", "Cuci & Perbaikan Saluran AC"],
  ["AC Chemical Wash", "Cuci AC"],
  ["Technician Visit & Check", "Kunjungan & Pengecekan Teknisi"],
  ["Capacitor replacement", "Penggantian kapasitor"],
  ["Could not send message right now.", "Pesan belum bisa dikirim sekarang."],
  ["Unable to process request right now.", "Permintaan belum bisa diproses sekarang."],
];

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

const EXACT = new Map<string, string>(CURATED_ID_PHRASES);

/** Rp 35,000 -> Rp 35.000 (Indonesian thousands separator). */
export function localizeCurrency(text: string): string {
  return text.replace(/Rp\s?\d{1,3}(?:,\d{3})+/g, (m) => m.replace(/,/g, "."));
}

const PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^(\d+)\.(\d) \((\d+) jobs?\)$/, (m) => `${m[1]},${m[2]} (${m[3]} tugas)`],
  [/^(\d+)\.(\d) \((\d+) (?:reviews?|ratings?)\)$/, (m) => `${m[1]},${m[2]} (${m[3]} ulasan)`],
  [/^(\d+) jobs? · New$/, (m) => `${m[1]} tugas · Baru`],
  [/^(\d+) jobs? · (\d+)\.(\d)$/, (m) => `${m[1]} tugas · ${m[2]},${m[3]}`],
  [/^(\d+) jobs? done$/i, (m) => `${m[1]} tugas selesai`],
  [/^(\d+) jobs?$/, (m) => `${m[1]} tugas`],
  [/^\+?(\d+) jobs?$/, (m) => `${m[1]} tugas`],
  [/^(\d+) slots? open$/, (m) => `${m[1]} jadwal terbuka`],
  [/^(\d+) open$/, (m) => `${m[1]} buka`],
  [/^(\d+) unread updates?$/, (m) => `${m[1]} pembaruan belum dibaca`],
  [/^(\d+) days? ago$/, (m) => `${m[1]} hari lalu`],
  [/^(\d+) weeks? ago$/, (m) => `${m[1]} minggu lalu`],
  [/^(\d+) months? ago$/, (m) => `${m[1]} bulan lalu`],
  [/^(\d+) ?m ago$/, (m) => `${m[1]} mnt lalu`],
  [/^(\d+) ?h ago$/, (m) => `${m[1]} jam lalu`],
  [/^(\d+) min(?:ute)?s? left$/, (m) => `${m[1]} menit lagi`],
  [/^(\d+) min(?:ute)?s?$/, (m) => `${m[1]} mnt`],
  [/^(\d+) hours?$/, (m) => `${m[1]} jam`],
  [/^(\d+) years?$/, (m) => `${m[1]} tahun`],
  [/^You · (.+)$/, (m) => `Anda · ${m[1]}`],
  [/^CRITICAL: (.+)$/, (m) => `KRITIS: ${translateCore(m[1]) ?? m[1]}`],
  [/^Slot (\d.*)$/, (m) => `Jadwal ${m[1]}`],
  [/^Slot: (.+)$/, (m) => `Jadwal: ${m[1]}`],
  [/^Booked • (.+)$/, (m) => `Dipesan • ${m[1]}`],
  [/^Order #(.+)$/, (m) => `Pesanan #${m[1]}`],
  [/^Case #(.+)$/, (m) => `Kasus #${m[1]}`],
];

const SEPARATORS = /( [·•] )/;

function translateCore(core: string): string | null {
  const exact = EXACT.get(core);
  if (exact !== undefined) return exact;

  for (const [re, fn] of PATTERNS) {
    const m = core.match(re);
    if (m) return fn(m);
  }

  if (SEPARATORS.test(core)) {
    const parts = core.split(SEPARATORS);
    let changed = false;
    const mapped = parts.map((part, i) => {
      if (i % 2 === 1) return part;
      const out = translateCore(part.trim());
      if (out === null) return part;
      changed = true;
      return out;
    });
    if (changed) return mapped.join("");
  }

  return null;
}

/**
 * Translate one rendered UI string. Returns the input unchanged for `en`
 * and for text that has no Indonesian mapping (e.g. real user input).
 */
export function localizeUiText(locale: Locale, text: string): string {
  if (locale !== "id" || !text) return text;
  const lead = text.match(/^\s*/)?.[0] ?? "";
  const trail = text.match(/\s*$/)?.[0] ?? "";
  const core = collapse(text);
  if (!core) return text;
  const translated = translateCore(core);
  const result = translated ?? core;
  const withCurrency = localizeCurrency(result);
  if (translated === null && withCurrency === core) return text;
  return `${lead}${withCurrency}${trail}`;
}

/** Technician experience/trade helpers */
export function localizeSpecialty(locale: Locale, specialty: string): string {
  return localizeUiText(locale, specialty);
}

export function localizeCategory(locale: Locale, category: string): string {
  return localizeUiText(locale, category);
}

export function localizeSymptom(locale: Locale, symptom: string): string {
  return localizeUiText(locale, symptom);
}

export function localizeComplaint(locale: Locale, text: string): string {
  return localizeUiText(locale, text);
}

export function localizeStageName(locale: Locale, stage: string): string {
  return localizeUiText(locale, stage);
}

export function localizeDocumentLabel(locale: Locale, label: string): string {
  return localizeUiText(locale, label);
}

export function localizeMessage(locale: Locale, message: string): string {
  return localizeUiText(locale, message);
}

/**
 * Marker for screens that render every visible string natively through
 * `useLanguage()`.
 */
export const I18N_NATIVE_ATTR = "data-i18n-native";

/** Rp 35,000 (en) / Rp 35.000 (id). */
export function formatRupiahLocale(locale: Locale, amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp ${safe.toLocaleString(locale === "id" ? "id-ID" : "en-US")}`;
}

/** Date/time with the active locale's month names ("15 Des" in id, "15 Dec" in en). */
export function formatDateTimeLocale(
  locale: Locale,
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }
): string {
  if (value === null || value === undefined || value === "") return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(intlTag(locale), options);
}

/**
 * Resolve a stored UI message: our own copy is kept as `{ en, id }`; raw
 * strings come from helpers or APIs and go through the message localizer.
 */
export function resolveText(
  locale: Locale,
  message: string | BilingualText | null | undefined
): string {
  if (!message) return "";
  if (typeof message === "string") return localizeMessage(locale, message);
  return locale === "id" ? message.id : message.en;
}

const WEEKDAY_SHORT: Record<string, { en: string; id: string }> = {
  mon: { en: "Mon", id: "Sen" },
  tue: { en: "Tue", id: "Sel" },
  wed: { en: "Wed", id: "Rab" },
  thu: { en: "Thu", id: "Kam" },
  fri: { en: "Fri", id: "Jum" },
  sat: { en: "Sat", id: "Sab" },
  sun: { en: "Sun", id: "Min" },
};

/** Short weekday label for a `mon`..`sun` key ("Mon" / "Sen"). */
export function localizeWeekday(locale: Locale, key: string): string {
  const entry = WEEKDAY_SHORT[key.toLowerCase()];
  if (!entry) return key;
  return locale === "id" ? entry.id : entry.en;
}

/** Schedule day chip label: Today / Tomorrow / "Wed 16" in both languages. */
export function localizeScheduleDay(
  locale: Locale,
  day: {
    label: string;
    short_label?: string;
    shortLabel?: string;
    weekday: string;
    is_today?: boolean;
    isToday?: boolean;
    is_tomorrow?: boolean;
    isTomorrow?: boolean;
  }
): string {
  const isToday = Boolean(day.is_today ?? day.isToday);
  const isTomorrow = Boolean(day.is_tomorrow ?? day.isTomorrow);
  if (locale !== "id") {
    if (isToday) return "Today";
    if (isTomorrow) return "Tomorrow";
    return day.label;
  }
  if (isToday) return "Hari ini";
  if (isTomorrow) return "Besok";
  const num = (day.short_label || day.shortLabel || day.label).match(/(\d+)\s*$/)?.[1];
  const wd = localizeWeekday("id", day.weekday);
  return num ? `${wd} ${num}` : wd;
}

const DAY_PREFIX_EN_TO_ID: Record<string, string> = {
  Today: "Hari ini",
  Tomorrow: "Besok",
  Mon: "Sen",
  Tue: "Sel",
  Wed: "Rab",
  Thu: "Kam",
  Fri: "Jum",
  Sat: "Sab",
  Sun: "Min",
};

const DAY_PREFIX_ID_TO_EN: Record<string, string> = {
  "Hari ini": "Today",
  Besok: "Tomorrow",
  Sen: "Mon",
  Sel: "Tue",
  Rab: "Wed",
  Kam: "Thu",
  Jum: "Fri",
  Sab: "Sat",
  Min: "Sun",
};

/** Localizes stored slot labels like "Today · 10:00 – 12:00" or "Thu 17 · 13:00 – 15:00". */
export function localizeSlotLabel(locale: Locale, rawLabel: string): string {
  if (!rawLabel) return "";
  const map = locale === "id" ? DAY_PREFIX_EN_TO_ID : DAY_PREFIX_ID_TO_EN;
  let out = rawLabel;
  for (const [from, to] of Object.entries(map)) {
    out = out.replace(new RegExp(`\\b${from}\\b`, "g"), to);
  }
  return out;
}

/** Localizes relative review dates ("3 weeks ago" -> "3 minggu lalu", "1 month ago" -> "1 bulan lalu"). */
export function localizeRelativeDate(locale: Locale, label: string): string {
  if (locale !== "id" || !label) return label;
  const trimmed = label.trim();
  if (/^just now$/i.test(trimmed)) return "Baru saja";
  if (/^today$/i.test(trimmed)) return "Hari ini";
  if (/^yesterday$/i.test(trimmed)) return "Kemarin";
  return localizeUiText("id", trimmed);
}

const HAZARD_COPY_ID: Record<string, { label: string; note: string }> = {
  live_electrical: {
    label: "Listrik terbuka / kabel terkelupas",
    note: "Matikan MCB ruangan atau MCB utama bila aman dan kering untuk dijangkau, lalu jauhi kabel yang terbuka.",
  },
  water_near_socket: {
    label: "Air di dekat stopkontak",
    note: "Matikan MCB terdekat bila aman dan kering, jangan sentuh colokan basah, lalu tutup keran air.",
  },
  gas_or_burning: {
    label: "Bocor gas / bau terbakar",
    note: "Matikan regulator gas atau MCB, buka jendela, hindari saklar atau api, lalu keluar ruangan.",
  },
  other: {
    label: "Lainnya",
    note: "Hentikan pengecekan langsung, jauhkan orang dan hewan dari area, lalu tunggu teknisi kunjungan terverifikasi.",
  },
};

export function localizeHazardCategory(
  locale: Locale,
  category: string,
  englishLabel: string
): string {
  if (locale !== "id") return englishLabel;
  return HAZARD_COPY_ID[category]?.label ?? "Bahaya keselamatan";
}

export function localizeHazardNote(
  locale: Locale,
  category: string,
  englishNote: string
): string {
  if (locale !== "id") return englishNote;
  return HAZARD_COPY_ID[category]?.note ?? englishNote;
}

const QUOTE_ERROR_ID: Record<string, string> = {
  "Enter a part or labor description.": "Isi nama suku cadang atau jasa.",
  "Enter a positive amount in Rupiah.": "Isi nominal Rupiah yang lebih dari nol.",
  "Choose Parts or Labor.": "Pilih Suku Cadang atau Jasa.",
};

export function quoteErrorText(error: string): BilingualText {
  return { en: error, id: QUOTE_ERROR_ID[error] ?? error };
}

const TECH_SAFETY_CHIPS_ID: Record<string, string> = {
  "Please switch off the room MCB breaker now": "Mohon matikan MCB ruangan sekarang",
  "Keep plugs and electronics away from the leak":
    "Jauhkan colokan dan barang elektronik dari area bocor",
  "I'm on the way, arriving in ~15 mins": "Saya sedang menuju lokasi, tiba sekitar 15 menit lagi",
  "Please clear space around the unit before I arrive":
    "Mohon kosongkan area sekitar unit sebelum saya tiba",
};

export function localizeTechSafetyChips(
  locale: Locale,
  chips: readonly string[]
): string[] {
  if (locale !== "id") return [...chips];
  return chips.map((chip) => TECH_SAFETY_CHIPS_ID[chip] ?? chip);
}

const EXPERIENCE_ID: Record<string, string> = {
  "< 1 year": "< 1 tahun",
  "1–3 years": "1–3 tahun",
  "3–5 years": "3–5 tahun",
  "5+ years": "5+ tahun",
};

export function localizeExperience(locale: Locale, label: string): string {
  if (locale !== "id") return label;
  return EXPERIENCE_ID[label] ?? label.replace(/\byears?\b/i, "tahun");
}

export function localizeCertification(locale: Locale, label: string): string {
  if (locale !== "id") return label;
  if (label === "None") return "Tidak ada";
  if (label === "Other") return "Lainnya";
  return label;
}
