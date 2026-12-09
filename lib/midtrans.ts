import { createHash, timingSafeEqual } from "node:crypto";
export {
  getMidtransSimulatorCopyPayload,
  type MidtransSimulatorCopyField,
} from "@/lib/midtransCopy";

export type MidtransPaymentMethod = "QRIS" | "VA";
export type MidtransVaBank = "BCA" | "MANDIRI" | "BNI" | "BRI";

export const VALID_MIDTRANS_METHODS: readonly MidtransPaymentMethod[] = [
  "QRIS",
  "VA",
];

export const VALID_MIDTRANS_BANKS: readonly MidtransVaBank[] = [
  "BCA",
  "MANDIRI",
  "BNI",
  "BRI",
];

export interface CreateMidtransChargeInput {
  orderId: string;
  grossAmount: number;
  method: MidtransPaymentMethod;
  bank?: MidtransVaBank;
  customerName?: string;
  itemName?: string;
}

export interface MidtransChargeResult {
  mode: "midtrans_sandbox" | "local_fallback";
  reason?: string;
  orderId: string;
  transactionId: string;
  method: MidtransPaymentMethod;
  bank: MidtransVaBank | null;
  amount: number;
  qrUrl: string | null;
  qrString: string | null;
  vaNumber: string | null;
  billerCode: string | null;
  billKey: string | null;
  expiryTime: string | null;
  simulatorUrl: string;
}

export interface MidtransStatusResult {
  ok: boolean;
  mode: "midtrans_sandbox" | "local_fallback";
  reason?: string;
  order_id: string;
  transaction_id?: string | null;
  transaction_status?: string;
  fraud_status?: string;
  status_code?: string;
  gross_amount?: string;
  payment_type?: string;
  settlement_time?: string | null;
}

export interface MidtransSignaturePayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
}

const MIDTRANS_TIMEOUT_MS = 12000;
const HEX_SHA512_REGEX = /^[0-9a-f]{128}$/i;

function getMidtransBaseUrl(): string {
  return process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
}

function buildBasicAuthHeader(serverKey: string): string {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

export interface MidtransExtractedDetails {
  qrUrl: string | null;
  qrString: string | null;
  vaNumber: string | null;
  billerCode: string | null;
  billKey: string | null;
}

export function extractMidtransChargeDetails(
  data: Record<string, unknown> | null | undefined,
  method: MidtransPaymentMethod,
  bank: MidtransVaBank | null
): MidtransExtractedDetails {
  const actions = Array.isArray(data?.actions)
    ? (data.actions as Array<{ name?: unknown; url?: unknown }>)
    : [];
  const normalizeName = (name: unknown): string =>
    typeof name === "string" ? name.trim().toLowerCase() : "";
  const hasUrl = (
    a: { name?: unknown; url?: unknown } | null | undefined
  ): a is { name?: unknown; url: string } =>
    typeof a?.url === "string" && a.url.trim().length > 0;

  const qrAction =
    actions.find((a) => normalizeName(a?.name) === "generate-qr-code" && hasUrl(a)) ??
    actions.find(
      (a) => normalizeName(a?.name) === "generate-qr-code-v2" && hasUrl(a)
    ) ??
    actions.find((a) => normalizeName(a?.name).includes("qr") && hasUrl(a));

  const qrUrl =
    method === "QRIS" && qrAction && typeof qrAction.url === "string"
      ? qrAction.url.trim()
      : null;

  const qrString =
    method === "QRIS" &&
    typeof data?.qr_string === "string" &&
    data.qr_string.trim()
      ? data.qr_string.trim()
      : null;

  const vaNumbers = Array.isArray(data?.va_numbers)
    ? (data.va_numbers as Array<{ bank?: string; va_number?: string }>)
    : [];
  const vaNumber =
    method === "VA" && bank !== "MANDIRI"
      ? vaNumbers[0]?.va_number
        ? String(vaNumbers[0].va_number).trim()
        : typeof data?.permata_va_number === "string" &&
            data.permata_va_number.trim()
          ? data.permata_va_number.trim()
          : null
      : null;

  const billerCode =
    method === "VA" &&
    typeof data?.biller_code === "string" &&
    data.biller_code.trim()
      ? data.biller_code.trim()
      : null;

  const billKey =
    method === "VA" && typeof data?.bill_key === "string" && data.bill_key.trim()
      ? data.bill_key.trim()
      : null;

  return { qrUrl, qrString, vaNumber, billerCode, billKey };
}

export function getMidtransSimulatorUrl(
  method: MidtransPaymentMethod,
  bank?: MidtransVaBank | null
): string {
  if (method === "QRIS") {
    return "https://simulator.sandbox.midtrans.com/v2/qris/index";
  }
  switch (bank) {
    case "BCA":
      return "https://simulator.sandbox.midtrans.com/bca/va/index";
    case "BNI":
      return "https://simulator.sandbox.midtrans.com/bni/va/index";
    case "BRI":
      return "https://simulator.sandbox.midtrans.com/bri/va/index";
    case "MANDIRI":
      return "https://simulator.sandbox.midtrans.com/openapi/va/index?bank=mandiri";
    default:
      return "https://simulator.sandbox.midtrans.com/";
  }
}

function buildLocalFallbackCharge(
  input: CreateMidtransChargeInput,
  reason: string
): MidtransChargeResult {
  const amount = Math.max(0, Math.round(input.grossAmount));
  const bank: MidtransVaBank | null =
    input.method === "VA" ? input.bank ?? "BCA" : null;
  const numericSeed = input.orderId.replace(/\D/g, "").slice(-10).padStart(10, "7");
  const expiryTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  return {
    mode: "local_fallback",
    reason,
    orderId: input.orderId,
    transactionId: `local-${input.orderId}`,
    method: input.method,
    bank,
    amount,
    qrUrl: null,
    qrString:
      input.method === "QRIS"
        ? `TOOLMATE-LOCAL-QRIS|${input.orderId}|IDR${amount}`
        : null,
    vaNumber:
      input.method === "VA" && bank !== "MANDIRI"
        ? `88010${numericSeed}`
        : null,
    billerCode: input.method === "VA" && bank === "MANDIRI" ? "70012" : null,
    billKey:
      input.method === "VA" && bank === "MANDIRI" ? `99${numericSeed}` : null,
    expiryTime,
    simulatorUrl: getMidtransSimulatorUrl(input.method, bank),
  };
}

interface MidtransChargeAttemptResult {
  ok: boolean;
  httpStatus: number;
  statusCode: string;
  statusMessage: string;
  data: Record<string, unknown> | null;
}

async function sendMidtransChargeRequest(
  serverKey: string,
  payload: Record<string, unknown>,
  signal: AbortSignal
): Promise<MidtransChargeAttemptResult> {
  const res = await fetch(`${getMidtransBaseUrl()}/v2/charge`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: buildBasicAuthHeader(serverKey),
    },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await res.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const statusCode =
    data?.status_code !== undefined && data?.status_code !== null
      ? String(data.status_code).trim()
      : "";
  const statusMessage =
    typeof data?.status_message === "string" && data.status_message.trim()
      ? data.status_message.trim()
      : `Midtrans charge failed with HTTP ${res.status}`;

  return {
    ok: res.ok && (statusCode === "201" || statusCode === "200"),
    httpStatus: res.status,
    statusCode,
    statusMessage,
    data,
  };
}

export async function createMidtransCharge(
  input: CreateMidtransChargeInput
): Promise<MidtransChargeResult> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() || "";
  if (!serverKey) {
    return buildLocalFallbackCharge(
      input,
      "MIDTRANS_SERVER_KEY is not configured"
    );
  }

  const amount = Math.max(0, Math.round(input.grossAmount));
  const bank: MidtransVaBank | null =
    input.method === "VA" ? input.bank ?? "BCA" : null;
  const itemName = (input.itemName || "ToolMate Escrow").slice(0, 50);
  const customerName = (input.customerName || "ToolMate Homeowner").slice(0, 50);

  const payload: Record<string, unknown> = {
    transaction_details: {
      order_id: input.orderId,
      gross_amount: amount,
    },
    customer_details: {
      first_name: customerName,
    },
    item_details: [
      {
        id: input.orderId.slice(0, 40),
        price: amount,
        quantity: 1,
        name: itemName,
      },
    ],
  };

  if (input.method === "QRIS") {
    payload.payment_type = "qris";
    payload.qris = { acquirer: "gopay" };
  } else if (bank === "MANDIRI") {
    payload.payment_type = "echannel";
    payload.echannel = {
      bill_info1: "ToolMate Escrow",
      bill_info2: itemName.slice(0, 30),
    };
  } else {
    payload.payment_type = "bank_transfer";
    payload.bank_transfer = {
      bank: (bank ?? "BCA").toLowerCase(),
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MIDTRANS_TIMEOUT_MS);

  try {
    let attempt = await sendMidtransChargeRequest(
      serverKey,
      payload,
      controller.signal
    );

    if (!attempt.ok) {
      console.error("[Midtrans] Charge API failed:", {
        orderId: input.orderId,
        method: input.method,
        bank,
        httpStatus: attempt.httpStatus,
        statusCode: attempt.statusCode || null,
        statusMessage: attempt.statusMessage,
        validationMessages: Array.isArray(attempt.data?.validation_messages)
          ? attempt.data.validation_messages
          : undefined,
      });

      // Retry once with airpay shopee acquirer if gopay QRIS channel is not activated on the Sandbox merchant.
      if (
        input.method === "QRIS" &&
        (attempt.httpStatus === 402 || attempt.statusCode === "402")
      ) {
        try {
          const retryPayload = {
            ...payload,
            qris: { acquirer: "airpay shopee" },
          };
          const retryAttempt = await sendMidtransChargeRequest(
            serverKey,
            retryPayload,
            controller.signal
          );
          if (retryAttempt.ok) {
            attempt = retryAttempt;
          } else {
            console.error("[Midtrans] QRIS fallback acquirer charge failed:", {
              orderId: input.orderId,
              httpStatus: retryAttempt.httpStatus,
              statusCode: retryAttempt.statusCode || null,
              statusMessage: retryAttempt.statusMessage,
            });
          }
        } catch {
          // Keep original attempt error if retry transport fails.
        }
      }
    }

    if (!attempt.ok) {
      return buildLocalFallbackCharge(input, attempt.statusMessage);
    }

    const data = attempt.data;
    const extracted = extractMidtransChargeDetails(data, input.method, bank);

    if (input.method === "QRIS" && !extracted.qrUrl && !extracted.qrString) {
      console.error("[Midtrans] QRIS charge succeeded without qrUrl or qrString:", {
        orderId: input.orderId,
        httpStatus: attempt.httpStatus,
        statusCode: attempt.statusCode || null,
        statusMessage: attempt.statusMessage,
      });
    }

    return {
      mode: "midtrans_sandbox",
      orderId:
        typeof data?.order_id === "string" ? data.order_id : input.orderId,
      transactionId:
        typeof data?.transaction_id === "string"
          ? data.transaction_id
          : input.orderId,
      method: input.method,
      bank,
      amount,
      qrUrl: extracted.qrUrl,
      qrString: extracted.qrString,
      vaNumber: extracted.vaNumber,
      billerCode: extracted.billerCode,
      billKey: extracted.billKey,
      expiryTime:
        typeof data?.expiry_time === "string" ? data.expiry_time : null,
      simulatorUrl: getMidtransSimulatorUrl(input.method, bank),
    };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === "AbortError"
        ? `Midtrans charge timed out after ${MIDTRANS_TIMEOUT_MS}ms`
        : "Midtrans charge request failed";
    console.error("[Midtrans] Charge request exception:", {
      orderId: input.orderId,
      method: input.method,
      bank,
      httpStatus: null,
      statusCode: null,
      statusMessage: reason,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return buildLocalFallbackCharge(input, reason);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getMidtransTransactionStatus(
  orderId: string
): Promise<MidtransStatusResult> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() || "";
  if (!serverKey) {
    return {
      ok: false,
      mode: "local_fallback",
      reason: "MIDTRANS_SERVER_KEY is not configured",
      order_id: orderId,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MIDTRANS_TIMEOUT_MS);

  try {
    const res = await fetch(
      `${getMidtransBaseUrl()}/v2/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: buildBasicAuthHeader(serverKey),
        },
        signal: controller.signal,
      }
    );

    const data = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!res.ok || !data) {
      const statusCode =
        data?.status_code !== undefined && data?.status_code !== null
          ? String(data.status_code).trim()
          : undefined;
      const statusMessage =
        typeof data?.status_message === "string"
          ? data.status_message
          : `Midtrans status check failed with HTTP ${res.status}`;
      console.error("[Midtrans] Status API failed:", {
        orderId,
        httpStatus: res.status,
        statusCode: statusCode ?? null,
        statusMessage,
      });
      return {
        ok: false,
        mode: "midtrans_sandbox",
        reason: statusMessage,
        order_id: orderId,
        status_code: statusCode,
      };
    }

    return {
      ok: true,
      mode: "midtrans_sandbox",
      order_id: typeof data.order_id === "string" ? data.order_id : orderId,
      transaction_id:
        typeof data.transaction_id === "string" ? data.transaction_id : null,
      transaction_status:
        typeof data.transaction_status === "string"
          ? data.transaction_status
          : undefined,
      fraud_status:
        typeof data.fraud_status === "string" ? data.fraud_status : undefined,
      status_code:
        typeof data.status_code === "string" ? data.status_code : undefined,
      gross_amount:
        typeof data.gross_amount === "string" ? data.gross_amount : undefined,
      payment_type:
        typeof data.payment_type === "string" ? data.payment_type : undefined,
      settlement_time:
        typeof data.settlement_time === "string" ? data.settlement_time : null,
    };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === "AbortError"
        ? `Midtrans status check timed out after ${MIDTRANS_TIMEOUT_MS}ms`
        : "Midtrans status check failed";
    console.error("[Midtrans] Status request exception:", {
      orderId,
      httpStatus: null,
      statusCode: null,
      statusMessage: reason,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      mode: "local_fallback",
      reason,
      order_id: orderId,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function verifyMidtransSignature(
  payload: MidtransSignaturePayload,
  keysOverride?: { signatureSecretKey?: string; serverKey?: string }
): boolean {
  const { order_id, status_code, gross_amount, signature_key } = payload;

  if (
    typeof order_id !== "string" ||
    !order_id ||
    typeof status_code !== "string" ||
    !status_code ||
    typeof gross_amount !== "string" ||
    !gross_amount ||
    typeof signature_key !== "string" ||
    !HEX_SHA512_REGEX.test(signature_key)
  ) {
    return false;
  }

  const rawCandidates = [
    keysOverride?.signatureSecretKey ??
      process.env.MIDTRANS_SIGNATURE_SECRET_KEY,
    keysOverride?.serverKey ?? process.env.MIDTRANS_SERVER_KEY,
  ];
  const candidateKeys = Array.from(
    new Set(
      rawCandidates
        .map((k) => (typeof k === "string" ? k.trim() : ""))
        .filter(Boolean)
    )
  );

  if (candidateKeys.length === 0) {
    return false;
  }

  const providedBuf = Buffer.from(signature_key.toLowerCase(), "hex");
  const baseString = `${order_id}${status_code}${gross_amount}`;

  for (const key of candidateKeys) {
    const expectedHex = createHash("sha512")
      .update(`${baseString}${key}`)
      .digest("hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (
      expectedBuf.length === providedBuf.length &&
      timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return true;
    }
  }

  return false;
}
