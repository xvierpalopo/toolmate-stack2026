import type {
  BookingStatus,
  EscrowTransaction,
  TradeCategory,
} from "@/types/database";

export interface CompletionProofMeta {
  category: TradeCategory;
  photoUrl: string | null;
  useIllustration: boolean;
  badgeLabel: string;
  title: string;
  subtitle: string;
  alt: string;
}

export function canConfirmBookingCompletion(
  status?: BookingStatus | null
): boolean {
  return status === "PENDING_CONFIRMATION";
}

export function isRepairBalancePaid(params: {
  bookingStatus?: BookingStatus | null;
  totalQuote?: number | null;
  remainingAmount?: number | null;
  transactions?: Pick<EscrowTransaction, "stage" | "status">[] | null;
}): boolean {
  const txs = Array.isArray(params.transactions) ? params.transactions : [];
  const repairTx = txs.find((tx) => tx.stage === "REPAIR_BALANCE");
  if (
    repairTx &&
    (repairTx.status === "HELD_IN_ESCROW" || repairTx.status === "PAID_OUT")
  ) {
    return true;
  }

  const inspectionPaid = txs.some(
    (tx) =>
      tx.stage === "INSPECTION_FEE" &&
      (tx.status === "HELD_IN_ESCROW" || tx.status === "PAID_OUT")
  );
  const hasZeroRemaining =
    typeof params.remainingAmount === "number" &&
    params.remainingAmount === 0 &&
    typeof params.totalQuote === "number" &&
    params.totalQuote > 0;
  const pastQuoteApproval =
    params.bookingStatus === "IN_PROGRESS" ||
    params.bookingStatus === "PENDING_CONFIRMATION" ||
    params.bookingStatus === "COMPLETED";

  return Boolean(inspectionPaid && hasZeroRemaining && pastQuoteApproval);
}

export function resolveBookingCategory(params: {
  techCategory?: TradeCategory | null;
  triageCategory?: TradeCategory | null;
  specialty?: string | null;
}): TradeCategory {
  if (
    params.techCategory === "ac" ||
    params.techCategory === "plumbing" ||
    params.techCategory === "electrical"
  ) {
    return params.techCategory;
  }

  if (
    params.triageCategory === "ac" ||
    params.triageCategory === "plumbing" ||
    params.triageCategory === "electrical"
  ) {
    return params.triageCategory;
  }

  const spec = (params.specialty || "").toLowerCase();
  if (/plumb|pipe|drain|pump|water/.test(spec)) return "plumbing";
  if (/electric|mcb|wiring|breaker|panel/.test(spec)) return "electrical";
  return "ac";
}

export function getCompletionProofMeta(
  category: TradeCategory,
  customPhotoUrl?: string | null,
  locale: "en" | "id" = "en"
): CompletionProofMeta {
  const isId = locale === "id";
  const cleanedPhoto =
    typeof customPhotoUrl === "string" && customPhotoUrl.trim()
      ? customPhotoUrl.trim()
      : null;
  const isDefaultAcPhoto = cleanedPhoto === "/demo/ac-fixed.jpg";
  const hasCustomNonAcPhoto = Boolean(cleanedPhoto && !isDefaultAcPhoto);

  if (category === "plumbing") {
    return {
      category,
      photoUrl: hasCustomNonAcPhoto ? cleanedPhoto : null,
      useIllustration: !hasCustomNonAcPhoto,
      badgeLabel: isId ? "Sudah Diuji" : "Verified Complete",
      title: isId
        ? "Sambungan pipa dirapatkan dan diuji bebas bocor"
        : "Pipe joint resealed and tested dry",
      subtitle: isId
        ? "Aliran pembuangan lancar dan katup air sudah diperiksa"
        : "Drain flow cleared and shutoff valve checked",
      alt: isId ? "Bukti perbaikan saluran dan pipa selesai" : "Completed plumbing repair proof",
    };
  }

  if (category === "electrical") {
    return {
      category,
      photoUrl: hasCustomNonAcPhoto ? cleanedPhoto : null,
      useIllustration: !hasCustomNonAcPhoto,
      badgeLabel: isId ? "Sudah Diuji" : "Verified Complete",
      title: isId
        ? "Jalur listrik dirapikan dan diuji sesuai beban"
        : "Circuit isolated, terminal secured and tested",
      subtitle: isId
        ? "Beban MCB dan grounding stopkontak sudah diperiksa"
        : "MCB load and outlet grounding verified safe",
      alt: isId ? "Bukti perbaikan kelistrikan selesai" : "Completed electrical repair proof",
    };
  }

  return {
    category: "ac",
    photoUrl: cleanedPhoto || "/demo/ac-fixed.jpg",
    useIllustration: false,
    badgeLabel: isId ? "Terverifikasi Selesai" : "Verified Complete",
    title: isId
      ? "Saluran AC dibersihkan dan diuji bebas bocor"
      : "AC drain flushed and tested leak-free",
    subtitle: isId
      ? "Unit indoor dirapikan dan hembusan dingin sudah diperiksa"
      : "Indoor unit sealed and cooling checked",
    alt: isId ? "Bukti perbaikan AC selesai" : "Completed AC repair proof",
  };
}

export function validateReviewSubmission(input: {
  rating: number;
  tags: string[];
  comment: string;
}):
  | { ok: true; rating: number; tags: string[]; comment: string }
  | { ok: false; error: string } {
  const rating = Math.round(Number(input.rating));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Select a star rating from 1 to 5." };
  }

  const tags = Array.from(
    new Set(
      (Array.isArray(input.tags) ? input.tags : [])
        .map((t) => String(t).trim())
        .filter(Boolean)
    )
  ).slice(0, 6);

  const comment =
    typeof input.comment === "string"
      ? input.comment.trim().slice(0, 400)
      : "";

  return { ok: true, rating, tags, comment };
}
