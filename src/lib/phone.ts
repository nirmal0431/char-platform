export interface NormalizedIndianPhone {
  /** Strictly 10-digit Indian mobile number, e.g. "9840119842" */
  digits10: string;
  /** Internal normalized E.164 storage format, e.g. "+919840119842" */
  e164: string;
  /** Masked representation for counter displays, e.g. "••••••9842" */
  masked: string;
}

/**
 * Normalizes an Indian mobile number:
 * 1. Strips all non-digits.
 * 2. Strips leading "91" when length is 12 (or leading "0" when length is 11).
 * 3. Validates strictly 10 digits.
 * 4. Returns 10-digit form, internal "+91" normalized E.164 string, and masked display.
 */
export function normalizeIndianPhone(raw: string): NormalizedIndianPhone | null {
  if (!raw || typeof raw !== "string") return null;
  let digits = raw.replace(/\D+/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }

  return {
    digits10: digits,
    e164: `+91${digits}`,
    masked: `••••••${digits.slice(-4)}`,
  };
}

export function maskStoredPhone(stored: string | null | undefined): string {
  if (!stored) return "••••••••••";
  const digits = stored.replace(/\D+/g, "");
  const last4 = digits.slice(-4).padStart(4, "•");
  return `••••••${last4}`;
}

export function extractDigits10(stored: string | null | undefined): string {
  if (!stored) return "";
  const digits = stored.replace(/\D+/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits.slice(-10);
}
