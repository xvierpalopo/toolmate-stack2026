/**
 * Lightweight phonetic + fuzzy post-processor for Web Speech API transcripts.
 * Uses active homeowner name, live technician names from GET /api/technicians,
 * and Depok area names to fix common Indonesian/English STT mishearings.
 */

export const DEPOK_AREA_NAMES: readonly string[] = [
  "Depok",
  "Kukusan",
  "Margonda",
  "Beji",
  "Pondok Cina",
  "Kelapa Dua",
  "Cinere",
  "UI Campus",
  "Sawangan",
  "Pancoran Mas",
  "Bandung",
  "Dago",
  "Coblong",
  "Cihampelas",
  "Ganesha",
  "Dipatiukur",
  "Cisitu",
  "Cianjur",
  "Cipanas",
  "Bogor",
  "Tangerang",
  "Bekasi",
  "Kemang",
  "Tebet",
  "Bintaro",
];

const PROTECTED_COMMON_WORDS = new Set([
  "water",
  "leak",
  "leaking",
  "pipe",
  "unit",
  "room",
  "wall",
  "near",
  "warm",
  "cold",
  "wire",
  "wiring",
  "trip",
  "trips",
  "burn",
  "burning",
  "smell",
  "drain",
  "noise",
  "noisy",
  "back",
  "body",
  "outlet",
  "socket",
  "breaker",
  "sink",
  "pump",
  "door",
  "rain",
  "running",
  "repair",
  "check",
  "please",
  "house",
  "home",
  "air",
  "fan",
]);

export function buildSttNameDictionary(params: {
  userName?: string | null;
  technicianNames: string[];
  extraAreas?: string[];
}): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushName = (raw: string | null | undefined) => {
    const cleaned = (raw || "").trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length < 3) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(cleaned);
  };

  pushName(params.userName);
  for (const name of params.technicianNames) {
    pushName(name);
  }
  for (const area of params.extraAreas ?? DEPOK_AREA_NAMES) {
    pushName(area);
  }

  // Sort multi-word entries first so longer names match before single words
  return result.sort(
    (a, b) => b.split(" ").length - a.split(" ").length || b.length - a.length
  );
}

function phoneticSkeleton(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/ph/g, "f")
    .replace(/sh|sy|ch/g, "s")
    .replace(/dh/g, "d")
    .replace(/th/g, "t")
    .replace(/kh/g, "h")
    .replace(/ee|ie|ea/g, "i")
    .replace(/oo/g, "u")
    .replace(/[cq]/g, "k")
    .replace(/v/g, "f")
    .replace(/z/g, "s")
    .replace(/y/g, "i")
    .replace(/o/g, "u")
    .replace(/(.)\1+/g, "$1");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function splitWordPunctuation(token: string): {
  lead: string;
  core: string;
  trail: string;
} {
  const match = /^([^A-Za-z0-9]*)([A-Za-z0-9'-]+)([^A-Za-z0-9]*)$/.exec(token);
  if (!match) return { lead: "", core: token, trail: "" };
  return { lead: match[1], core: match[2], trail: match[3] };
}

function wordsMatchPhonetically(spokenCore: string, targetWord: string): boolean {
  const sLower = spokenCore.toLowerCase();
  const tLower = targetWord.toLowerCase();
  if (sLower === tLower) return true;

  const sSkel = phoneticSkeleton(sLower);
  const tSkel = phoneticSkeleton(tLower);
  if (!sSkel || !tSkel) return false;
  if (sSkel === tSkel) return true;

  const maxLen = Math.max(sSkel.length, tSkel.length);
  const dist = levenshtein(sSkel, tSkel);
  if (maxLen >= 5 && dist <= 1) return true;
  if (maxLen >= 3 && dist <= 1 && sSkel[0] === tSkel[0]) return true;
  return false;
}

export function applySttNameCorrections(
  transcript: string,
  dictionary: readonly string[]
): string {
  const trimmed = transcript.trim();
  if (!trimmed || dictionary.length === 0) return transcript;

  const tokens = transcript.split(/(\s+)/);
  const wordIndices: number[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i] && !/^\s+$/.test(tokens[i])) {
      wordIndices.push(i);
    }
  }

  const parsedDict = dictionary.map((canonical) => {
    const words = canonical.split(/\s+/).filter(Boolean);
    return { canonical, words };
  });

  const multiWordEntries = parsedDict.filter((e) => e.words.length > 1);
  const singleWordEntries = parsedDict.filter(
    (e) => e.words.length === 1 && e.words[0].length >= 4
  );

  const lockedWordPositions = new Set<number>();

  // 1. Match multi-word canonical names (e.g., "pak body" -> "Pak Budi", "mas andy" -> "Mas Andi")
  for (const entry of multiWordEntries) {
    const n = entry.words.length;
    for (let wi = 0; wi <= wordIndices.length - n; wi += 1) {
      let alreadyLocked = false;
      for (let k = 0; k < n; k += 1) {
        if (lockedWordPositions.has(wi + k)) {
          alreadyLocked = true;
          break;
        }
      }
      if (alreadyLocked) continue;

      let allMatch = true;
      for (let k = 0; k < n; k += 1) {
        const { core } = splitWordPunctuation(tokens[wordIndices[wi + k]]);
        if (!core || !wordsMatchPhonetically(core, entry.words[k])) {
          allMatch = false;
          break;
        }
      }

      if (allMatch) {
        for (let k = 0; k < n; k += 1) {
          const tokenIdx = wordIndices[wi + k];
          const { lead, trail } = splitWordPunctuation(tokens[tokenIdx]);
          tokens[tokenIdx] = `${lead}${entry.words[k]}${trail}`;
          lockedWordPositions.add(wi + k);
        }
      }
    }
  }

  // 2. Match single-word canonical names (length >= 4, skip common repair words)
  for (let wi = 0; wi < wordIndices.length; wi += 1) {
    if (lockedWordPositions.has(wi)) continue;
    const tokenIdx = wordIndices[wi];
    const { lead, core, trail } = splitWordPunctuation(tokens[tokenIdx]);
    if (!core || core.length < 4) continue;
    const lowerCore = core.toLowerCase();
    if (PROTECTED_COMMON_WORDS.has(lowerCore)) continue;

    for (const entry of singleWordEntries) {
      const target = entry.words[0];
      const sSkel = phoneticSkeleton(lowerCore);
      const tSkel = phoneticSkeleton(target);
      const exactPhonetic = sSkel === tSkel;
      const closeEnough =
        target.length >= 5 &&
        levenshtein(sSkel, tSkel) <= 1 &&
        sSkel[0] === tSkel[0];

      if (exactPhonetic || closeEnough) {
        tokens[tokenIdx] = `${lead}${target}${trail}`;
        lockedWordPositions.add(wi);
        break;
      }
    }
  }

  return tokens.join("");
}
