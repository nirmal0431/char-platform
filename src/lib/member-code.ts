import crypto from "node:crypto";

const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generates an opaque Member QR identifier (e.g. "CHAR-8F3A9C").
 * Never encodes or derives from the guest's raw mobile number.
 */
export function generateMemberCode(): string {
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return `CHAR-${suffix}`;
}

/**
 * Generates a unique single-use voucher code (e.g. "CHR-VCH-7K4M9P").
 */
export function generateVoucherCode(): string {
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return `CHR-${suffix}`;
}
