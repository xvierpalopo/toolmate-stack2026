import type {
  EscrowStage,
  MidtransChargePaymentView,
  PaymentGatewayMethod,
  PaymentVaBank,
} from "@/types/database";

export const DEMO_QRIS_IMAGE_PATH = "/demo/qris-dynamic.svg";

export interface DemoSeededVaInfo {
  vaNumber: string | null;
  billerCode: string | null;
  billKey: string | null;
}

export const DEMO_VA_ACCOUNTS: Record<PaymentVaBank, DemoSeededVaInfo> = {
  BCA: {
    vaNumber: "8801008123456789",
    billerCode: null,
    billKey: null,
  },
  BNI: {
    vaNumber: "8808008123456789",
    billerCode: null,
    billKey: null,
  },
  BRI: {
    vaNumber: "8802008123456789",
    billerCode: null,
    billKey: null,
  },
  MANDIRI: {
    vaNumber: null,
    billerCode: "70012",
    billKey: "990812345678",
  },
};

export function isDemoAccountSession(
  authUser: { email?: string | null } | null | undefined
): boolean {
  if (!authUser) return true;
  const email = typeof authUser.email === "string" ? authUser.email.trim().toLowerCase() : "";
  return email.endsWith("@toolmate.demo");
}

export interface InstantDemoChargeBundle {
  mode: "local_fallback";
  reason: "demo_fast_path";
  payment: MidtransChargePaymentView;
}

export function buildInstantDemoCharge(input: {
  stage: EscrowStage | "ONLINE_CONSULT";
  method: PaymentGatewayMethod;
  bank?: PaymentVaBank;
  amount: number;
  referenceId?: string | null;
}): InstantDemoChargeBundle {
  const safeAmount = Math.max(0, Math.round(input.amount));
  const bank: PaymentVaBank | null =
    input.method === "VA" ? input.bank ?? "BCA" : null;
  const stageCode =
    input.stage === "ONLINE_CONSULT"
      ? "CONS"
      : input.stage === "REPAIR_BALANCE"
        ? "REPR"
        : "INSP";
  const shortRef = (input.referenceId || "DEMO01")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase() || "DEMO01";
  const orderId = `TM-DEMO-${stageCode}-${shortRef}`;
  const seededVa = bank ? DEMO_VA_ACCOUNTS[bank] : null;
  const expiryTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  return {
    mode: "local_fallback",
    reason: "demo_fast_path",
    payment: {
      orderId,
      transactionId: `demo-${orderId}`,
      method: input.method,
      bank,
      amount: safeAmount,
      qrUrl: input.method === "QRIS" ? DEMO_QRIS_IMAGE_PATH : null,
      qrString: null,
      vaNumber: input.method === "VA" ? seededVa?.vaNumber ?? null : null,
      billerCode: input.method === "VA" ? seededVa?.billerCode ?? null : null,
      billKey: input.method === "VA" ? seededVa?.billKey ?? null : null,
      expiryTime,
      simulatorUrl: "",
    },
  };
}
