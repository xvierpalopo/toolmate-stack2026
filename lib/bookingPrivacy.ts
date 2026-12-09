import type { UserRole } from "@/types/database";

export const DEFAULT_MASKED_AREA = "Kukusan, Depok";

export const MASKED_ADDRESS_BOOKING_STATUSES = [
  "WAITING_TECH",
  "REBOOK_REQUIRED",
  "CANCELLED",
  "REFUNDED",
] as const;

export function deriveMaskedArea(
  fullAddress?: string | null,
  explicitMaskedArea?: string | null
): string {
  if (typeof explicitMaskedArea === "string" && explicitMaskedArea.trim()) {
    return explicitMaskedArea.trim();
  }

  if (typeof fullAddress === "string" && fullAddress.trim()) {
    const parts = fullAddress
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return parts.slice(-2).join(", ");
    }
  }

  return DEFAULT_MASKED_AREA;
}

export function maskBookingAddressForRole<
  T extends {
    status: string;
    masked_area?: string | null;
    full_address?: string | null;
  },
>(
  booking: T,
  viewerRole: UserRole
): T & {
  masked_area: string;
  full_address: string | null;
  address_masked: boolean;
} {
  const maskedArea =
    typeof booking.masked_area === "string" && booking.masked_area.trim()
      ? booking.masked_area.trim()
      : DEFAULT_MASKED_AREA;

  const shouldMask =
    viewerRole === "technician" &&
    (MASKED_ADDRESS_BOOKING_STATUSES as readonly string[]).includes(
      booking.status
    );

  if (shouldMask) {
    return {
      ...booking,
      masked_area: maskedArea,
      full_address: null,
      address_masked: true,
    };
  }

  return {
    ...booking,
    masked_area: maskedArea,
    full_address: booking.full_address ?? null,
    address_masked: false,
  };
}
