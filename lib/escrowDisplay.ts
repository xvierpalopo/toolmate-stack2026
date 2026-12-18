import type { Locale } from "@/lib/i18n";
import type {
  BookingStatus,
  EscrowStatus,
  EscrowTransaction,
} from "@/types/database";

export type EscrowViewerRole = "homeowner" | "technician" | "admin";
export type EscrowPositionTone =
  | "mediation"
  | "hold48h"
  | "held"
  | "released"
  | "refunded"
  | "pending"
  | "neutral";

export interface EscrowFundPosition {
  tone: EscrowPositionTone;
  badge: string;
  headline: string;
  detail: string;
  stage1Amount: number;
  stage1Status: EscrowStatus | null;
  consultCreditApplied: boolean;
  stage2Amount: number;
  stage2Status: EscrowStatus | null;
  totalProtected: number;
  isHeld: boolean;
  isMediationPaused: boolean;
  isHoldWindow48h: boolean;
  isReleased: boolean;
  isRefunded: boolean;
}

const VALID_PAID_STATUSES = new Set<EscrowStatus>([
  "HELD_IN_ESCROW",
  "DISPUTED",
  "PAID_OUT",
  "REFUNDED",
]);

export function formatEscrowOrderCode(bookingId?: string | null): string {
  if (!bookingId) return "TM-ORDER";
  return `TM-${bookingId.slice(0, 6).toUpperCase()}`;
}

export function formatEscrowPaymentMethod(
  raw?: string | null,
  locale: Locale = "en"
): string {
  const val = (raw || "").toUpperCase();
  if (
    val.includes("VA") ||
    val.includes("BCA") ||
    val.includes("MANDIRI") ||
    val.includes("BNI") ||
    val.includes("BRI")
  ) {
    return locale === "id" ? "Virtual Account Bank" : "Bank VA";
  }
  return "QRIS";
}

export function formatSingleTxEscrowLabel(
  txStatus: EscrowStatus,
  bookingStatus: BookingStatus | null | undefined,
  locale: Locale,
  isConsult = false
): string {
  const isId = locale === "id";
  if (
    txStatus === "DISPUTED" ||
    bookingStatus === "DISPUTED" ||
    bookingStatus === "UNDER_CS_REVIEW"
  ) {
    if (bookingStatus === "UNDER_CS_REVIEW") {
      return isId
        ? "Dana ditahan · Mediasi tim bantuan"
        : "Held in escrow · Support mediation";
    }
    return isId ? "Dana ditahan · Mediasi" : "Held in escrow · Mediation";
  }
  if (txStatus === "HELD_IN_ESCROW") {
    if (bookingStatus === "PENDING_CONFIRMATION") {
      return isId
        ? "Dana ditahan · Masa tahan 48 jam"
        : "Held in escrow · 48h window";
    }
    return isId ? "Dana ditahan di escrow" : "Held in escrow";
  }
  if (txStatus === "PAID_OUT") {
    if (isConsult) return isId ? "Lunas" : "Paid";
    return isId ? "Dana dicairkan" : "Released";
  }
  if (txStatus === "REFUNDED") {
    return isId ? "Dana dikembalikan" : "Refunded";
  }
  if (txStatus === "PENDING") {
    return isId ? "Menunggu pembayaran" : "Awaiting payment";
  }
  if (txStatus === "EXPIRED") {
    return isId ? "Kedaluwarsa" : "Expired";
  }
  if (txStatus === "FAILED") {
    return isId ? "Gagal" : "Failed";
  }
  return isId ? "Pembaruan pembayaran" : "Payment update";
}

export function getEscrowFundPosition(params: {
  bookingStatus?: BookingStatus | null;
  transactions?: EscrowTransaction[] | null;
  totalQuote?: number | null;
  role: EscrowViewerRole;
  locale: Locale;
}): EscrowFundPosition {
  const { bookingStatus, role, locale } = params;
  const isId = locale === "id";
  const txs = Array.isArray(params.transactions) ? params.transactions : [];

  const stage1Tx = txs.find((tx) => tx.stage === "INSPECTION_FEE") ?? null;
  const stage2Tx =
    txs.find((tx) => tx.stage === "REPAIR_BALANCE") ?? null;

  const stage1Paid = stage1Tx && VALID_PAID_STATUSES.has(stage1Tx.status);
  const stage2Paid = stage2Tx && VALID_PAID_STATUSES.has(stage2Tx.status);

  const stage1Amount = stage1Tx ? Math.max(0, Math.round(Number(stage1Tx.amount ?? 0))) : 0;
  const stage2Amount = stage2Tx ? Math.max(0, Math.round(Number(stage2Tx.amount ?? 0))) : 0;
  const consultCreditApplied =
    stage1Tx !== null && stage1Amount > 0 && stage1Amount < 35000;

  const paidSum =
    (stage1Paid ? stage1Amount : 0) + (stage2Paid ? stage2Amount : 0);
  const totalProtected =
    paidSum > 0
      ? paidSum
      : typeof params.totalQuote === "number" && params.totalQuote > 0
        ? Math.round(params.totalQuote)
        : stage1Amount;

  const hasDisputedTx = txs.some((tx) => tx.status === "DISPUTED");
  const isMediationPaused =
    bookingStatus === "DISPUTED" ||
    bookingStatus === "UNDER_CS_REVIEW" ||
    hasDisputedTx;
  const isHoldWindow48h =
    !isMediationPaused && bookingStatus === "PENDING_CONFIRMATION";
  const isRefunded =
    bookingStatus === "REFUNDED" ||
    (!isMediationPaused &&
      txs.length > 0 &&
      txs.every((tx) => tx.status === "REFUNDED"));
  const isReleased =
    bookingStatus === "COMPLETED" ||
    bookingStatus === "HANDOVER_COMPLETED" ||
    (!isMediationPaused &&
      !isRefunded &&
      txs.length > 0 &&
      txs.every((tx) => tx.status === "PAID_OUT"));
  const isCancelled = bookingStatus === "CANCELLED";
  const isAwaitingPayment =
    bookingStatus === "WAITING_TECH" && !stage1Paid;

  if (isMediationPaused) {
    if (role === "technician") {
      return {
        tone: "mediation",
        badge: isId
          ? "Dana ditahan · Mediasi"
          : "Funds held · Mediation",
        headline: isId
          ? "Dana ditahan (menunggu verifikasi / mediasi)"
          : "Funds held (awaiting verification / mediation)",
        detail: isId
          ? "Dana tercatat aman di sistem escrow dan belum dicairkan sampai peninjauan kendala selesai."
          : "Funds are safely recorded in escrow and payout stays paused until dispute review finishes.",
        stage1Amount,
        stage1Status: stage1Tx?.status ?? null,
        consultCreditApplied,
        stage2Amount,
        stage2Status: stage2Tx?.status ?? null,
        totalProtected,
        isHeld: true,
        isMediationPaused: true,
        isHoldWindow48h: false,
        isReleased: false,
        isRefunded: false,
      };
    }
    if (role === "admin") {
      return {
        tone: "mediation",
        badge: isId
          ? "Dana ditahan · Mediasi"
          : "Held in escrow · Mediation",
        headline: isId
          ? "Dana dibekukan sementara untuk mediasi"
          : "Funds paused in escrow for mediation",
        detail: isId
          ? "Belum diteruskan ke teknisi maupun dikembalikan sampai keputusan mediasi tercatat."
          : "Neither released to technician nor refunded until mediation decision is recorded.",
        stage1Amount,
        stage1Status: stage1Tx?.status ?? null,
        consultCreditApplied,
        stage2Amount,
        stage2Status: stage2Tx?.status ?? null,
        totalProtected,
        isHeld: true,
        isMediationPaused: true,
        isHoldWindow48h: false,
        isReleased: false,
        isRefunded: false,
      };
    }
    return {
      tone: "mediation",
      badge: isId ? "Dana ditahan · Mediasi" : "Funds held · Mediation",
      headline: isId
        ? "Dana aman ditahan di escrow — belum diteruskan ke teknisi hingga mediasi selesai"
        : "Funds safely held in escrow — payout paused during mediation",
      detail: isId
        ? "Pencairan ke teknisi dihentikan sementara agar kendala Anda bisa ditinjau secara adil."
        : "Technician payout is paused so your report can be reviewed fairly before any release.",
      stage1Amount,
      stage1Status: stage1Tx?.status ?? null,
      consultCreditApplied,
      stage2Amount,
      stage2Status: stage2Tx?.status ?? null,
      totalProtected,
      isHeld: true,
      isMediationPaused: true,
      isHoldWindow48h: false,
      isReleased: false,
      isRefunded: false,
    };
  }

  if (isHoldWindow48h) {
    if (role === "technician") {
      return {
        tone: "hold48h",
        badge: isId
          ? "Dana ditahan · Masa tahan 48 jam"
          : "Funds held · 48h window",
        headline: isId
          ? "Dana ditahan (menunggu verifikasi pemilik rumah — masa tahan 48 jam)"
          : "Funds held (awaiting homeowner confirmation — 48-hour window)",
        detail: isId
          ? "Pembayaran tercatat aman di escrow dan cair otomatis ke rekening Anda setelah dikonfirmasi atau melewati 48 jam tanpa kendala."
          : "Payment is safely recorded in escrow and releases to your account once confirmed or after 48 hours without an issue.",
        stage1Amount,
        stage1Status: stage1Tx?.status ?? null,
        consultCreditApplied,
        stage2Amount,
        stage2Status: stage2Tx?.status ?? null,
        totalProtected,
        isHeld: true,
        isMediationPaused: false,
        isHoldWindow48h: true,
        isReleased: false,
        isRefunded: false,
      };
    }
    if (role === "admin") {
      return {
        tone: "hold48h",
        badge: isId
          ? "Dana ditahan · Masa tahan 48 jam"
          : "Held in escrow · 48h hold",
        headline: isId
          ? "Dana berada di masa tahan 48 jam"
          : "Funds in 48-hour protection hold",
        detail: isId
          ? "Menunggu konfirmasi pemilik rumah sebelum pencairan otomatis."
          : "Waiting for homeowner confirmation before automatic payout.",
        stage1Amount,
        stage1Status: stage1Tx?.status ?? null,
        consultCreditApplied,
        stage2Amount,
        stage2Status: stage2Tx?.status ?? null,
        totalProtected,
        isHeld: true,
        isMediationPaused: false,
        isHoldWindow48h: true,
        isReleased: false,
        isRefunded: false,
      };
    }
    return {
      tone: "hold48h",
      badge: isId ? "Masa tahan 48 jam" : "48-hour protection hold",
      headline: isId
        ? "Dana aman ditahan di escrow selama masa tahan 48 jam — belum diteruskan ke teknisi"
        : "Funds safely held in escrow during the 48-hour window — not released yet",
      detail: isId
        ? "Periksa hasil perbaikan dulu. Dana baru diteruskan ke teknisi saat Anda konfirmasi atau setelah 48 jam tanpa kendala."
        : "Check the finished repair first. Payout only releases when you confirm or after 48 hours with no issue reported.",
      stage1Amount,
      stage1Status: stage1Tx?.status ?? null,
      consultCreditApplied,
      stage2Amount,
      stage2Status: stage2Tx?.status ?? null,
      totalProtected,
      isHeld: true,
      isMediationPaused: false,
      isHoldWindow48h: true,
      isReleased: false,
      isRefunded: false,
    };
  }

  if (isReleased) {
    return {
      tone: "released",
      badge: isId ? "Dana dicairkan" : "Payment released",
      headline:
        role === "technician"
          ? isId
            ? "Dana sudah dicairkan ke rekening Anda"
            : "Funds released to your payout account"
          : isId
            ? "Dana sudah diteruskan ke teknisi"
            : "Funds released to technician",
      detail:
        role === "technician"
          ? isId
            ? "Pesanan selesai dan pendapatan Anda telah dirilis dari escrow."
            : "Job completed and your earnings have been released from escrow."
          : isId
            ? "Pesanan telah dikonfirmasi selesai dan pembayaran diteruskan ke teknisi."
            : "Order confirmed complete and protected payment was released to your technician.",
      stage1Amount,
      stage1Status: stage1Tx?.status ?? null,
      consultCreditApplied,
      stage2Amount,
      stage2Status: stage2Tx?.status ?? null,
      totalProtected,
      isHeld: false,
      isMediationPaused: false,
      isHoldWindow48h: false,
      isReleased: true,
      isRefunded: false,
    };
  }

  if (isRefunded) {
    return {
      tone: "refunded",
      badge: isId ? "Dana dikembalikan" : "Refunded",
      headline:
        role === "technician"
          ? isId
            ? "Dana dikembalikan ke pemilik rumah"
            : "Funds refunded to homeowner"
          : isId
            ? "Dana dikembalikan ke metode pembayaran asal"
            : "Funds refunded to your original payment method",
      detail:
        role === "technician"
          ? isId
            ? "Pembayaran yang ditahan telah dikembalikan sesuai penyelesaian pesanan."
            : "Held funds were returned according to order resolution."
          : isId
            ? "Pembayaran tidak hangus dan telah dikembalikan penuh ke metode bayar asal Anda."
            : "Your payment was returned in full to your original payment method.",
      stage1Amount,
      stage1Status: stage1Tx?.status ?? null,
      consultCreditApplied,
      stage2Amount,
      stage2Status: stage2Tx?.status ?? null,
      totalProtected,
      isHeld: false,
      isMediationPaused: false,
      isHoldWindow48h: false,
      isReleased: false,
      isRefunded: true,
    };
  }

  if (isCancelled || isAwaitingPayment) {
    return {
      tone: isCancelled ? "neutral" : "pending",
      badge: isCancelled
        ? isId
          ? "Dibatalkan"
          : "Cancelled"
        : isId
          ? "Menunggu pembayaran"
          : "Awaiting payment",
      headline: isCancelled
        ? isId
          ? "Pesanan dibatalkan sebelum pembayaran ditahan"
          : "Order cancelled before funds were held"
        : isId
          ? "Menunggu penyelesaian pembayaran awal"
          : "Waiting for initial payment completion",
      detail: isCancelled
        ? isId
          ? "Tidak ada dana yang ditahan untuk pesanan ini."
          : "No funds are held for this order."
        : isId
          ? "Selesaikan pembayaran agar dana masuk ke perlindungan escrow."
          : "Complete checkout so funds are protected in escrow.",
      stage1Amount,
      stage1Status: stage1Tx?.status ?? null,
      consultCreditApplied,
      stage2Amount,
      stage2Status: stage2Tx?.status ?? null,
      totalProtected,
      isHeld: false,
      isMediationPaused: false,
      isHoldWindow48h: false,
      isReleased: false,
      isRefunded: false,
    };
  }

  return {
    tone: "held",
    badge: isId ? "Dana ditahan di escrow" : "Held in escrow",
    headline:
      role === "technician"
        ? isId
          ? "Dana ditahan di escrow — tercatat aman, cair setelah selesai"
          : "Funds held in escrow — safely recorded, released on completion"
        : isId
          ? "Dana aman ditahan di escrow — belum diteruskan ke teknisi"
          : "Funds safely held in escrow — not released to technician yet",
    detail:
      role === "technician"
        ? isId
          ? "Pembayaran pelanggan sudah diamankan di sistem dan akan cair setelah pekerjaan dikonfirmasi."
          : "Customer payment is secured in escrow and releases once work is confirmed."
        : isId
          ? "Dana Anda dilindungi selama kunjungan dan perbaikan hingga Anda mengonfirmasi hasil kerja."
          : "Your payment stays protected throughout the visit and repair until you confirm completion.",
    stage1Amount,
    stage1Status: stage1Tx?.status ?? null,
    consultCreditApplied,
    stage2Amount,
    stage2Status: stage2Tx?.status ?? null,
    totalProtected,
    isHeld: true,
    isMediationPaused: false,
    isHoldWindow48h: false,
    isReleased: false,
    isRefunded: false,
  };
}
