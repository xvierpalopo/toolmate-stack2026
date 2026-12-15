import { ID_PHRASES } from "@/lib/idPhrases";
import type { Locale } from "@/lib/i18n";

/**
 * Display-layer localization for Indonesian mode.
 *
 * Pure helpers only: nothing here touches the database, SQL, enum values or
 * API contracts. English stays untouched. Real account text that does not match
 * the phrase map (names, free-text notes, addresses) is returned as-is.
 */

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

interface TemplatePhrase {
  anchor: string;
  re: RegExp;
  out: string;
}

const EXACT = new Map<string, string>();
const TEMPLATES: TemplatePhrase[] = [];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

for (const [en, id] of ID_PHRASES) {
  if (!en.includes("{}")) {
    EXACT.set(en, id);
    continue;
  }
  const literals = en.split("{}");
  const anchor = literals.reduce((a, b) => (b.trim().length > a.trim().length ? b : a), "");
  const totalLiteral = literals.reduce((sum, part) => sum + collapse(part).length, 0);
  // Skip templates that are mostly placeholders ("{} for {}"): they would match unrelated sentences.
  if (collapse(anchor).length < 5 || totalLiteral < 8) continue;
  let n = 0;
  TEMPLATES.push({
    anchor: collapse(anchor),
    re: new RegExp(`^${literals.map(escapeRegExp).join("(.+?)")}$`),
    out: id.replace(/\{\}/g, () => `$${++n}`),
  });
}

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

  for (const t of TEMPLATES) {
    if (!core.includes(t.anchor)) continue;
    const m = core.match(t.re);
    if (m) return core.replace(t.re, t.out);
  }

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

/** True when the string has an Indonesian mapping (used by tests and audits). */
export function hasIndonesianMapping(text: string): boolean {
  return translateCore(collapse(text)) !== null;
}

/** Technician specialization / trade label (e.g. "AC Specialist" -> "Spesialis AC"). */
export function localizeSpecialty(locale: Locale, specialty: string): string {
  return localizeUiText(locale, specialty);
}

/** Service category label (e.g. "Plumbing" -> "Pipa & Air"). */
export function localizeCategory(locale: Locale, category: string): string {
  return localizeUiText(locale, category);
}

/** Symptom chip or short issue note. */
export function localizeSymptom(locale: Locale, symptom: string): string {
  return localizeUiText(locale, symptom);
}

/** Complaint title / issue summary from pilot or demo data. */
export function localizeComplaint(locale: Locale, text: string): string {
  return localizeUiText(locale, text);
}

/** Order stage name shown to users. */
export function localizeStageName(locale: Locale, stage: string): string {
  return localizeUiText(locale, stage);
}

/** Verification document label shown in admin or technician screens. */
export function localizeDocumentLabel(locale: Locale, label: string): string {
  return localizeUiText(locale, label);
}

/** User-facing toast, alert or error message captured from helpers or APIs. */
export function localizeMessage(locale: Locale, message: string): string {
  return localizeUiText(locale, message);
}

const ATTRS_TO_LOCALIZE = ["placeholder", "title", "aria-label", "alt"] as const;
export const LOCALIZED_ATTRIBUTES: readonly string[] = ATTRS_TO_LOCALIZE;
