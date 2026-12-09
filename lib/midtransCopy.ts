import type {
  MidtransChargePaymentView,
  PaymentGatewayMethod,
  PaymentVaBank,
} from "@/types/database";

export interface MidtransSimulatorCopyField {
  key: "qrisUrl" | "qrisString" | "vaNumber" | "billerCode" | "billKey";
  label: string;
  buttonLabel: string;
  value: string;
  stripWhitespace: boolean;
}

export function getMidtransSimulatorCopyPayload(
  payment: Pick<
    MidtransChargePaymentView,
    "qrUrl" | "qrString" | "vaNumber" | "billerCode" | "billKey"
  > & {
    method: PaymentGatewayMethod;
    bank: PaymentVaBank | null;
  }
): MidtransSimulatorCopyField[] {
  if (payment.method === "QRIS") {
    if (payment.qrUrl && payment.qrUrl.trim()) {
      return [
        {
          key: "qrisUrl",
          label: "QRIS Image URL",
          buttonLabel: "Copy QRIS URL",
          value: payment.qrUrl.trim(),
          stripWhitespace: false,
        },
      ];
    }
    if (payment.qrString && payment.qrString.trim()) {
      return [
        {
          key: "qrisString",
          label: "QRIS Payload",
          buttonLabel: "Copy QRIS Code",
          value: payment.qrString.trim(),
          stripWhitespace: false,
        },
      ];
    }
    return [];
  }

  const isMandiri =
    payment.bank === "MANDIRI" || Boolean(payment.billerCode || payment.billKey);
  if (isMandiri) {
    const fields: MidtransSimulatorCopyField[] = [];
    if (payment.billerCode) {
      fields.push({
        key: "billerCode",
        label: "Mandiri Biller Code",
        buttonLabel: "Copy Biller Code",
        value: payment.billerCode.trim(),
        stripWhitespace: true,
      });
    }
    if (payment.billKey) {
      fields.push({
        key: "billKey",
        label: "Mandiri Bill Key",
        buttonLabel: "Copy Bill Key",
        value: payment.billKey.trim(),
        stripWhitespace: true,
      });
    }
    return fields;
  }

  if (payment.vaNumber && payment.vaNumber.trim()) {
    return [
      {
        key: "vaNumber",
        label: `${payment.bank ?? "BCA"} Virtual Account`,
        buttonLabel: "Copy VA Number",
        value: payment.vaNumber.trim(),
        stripWhitespace: true,
      },
    ];
  }

  return [];
}
