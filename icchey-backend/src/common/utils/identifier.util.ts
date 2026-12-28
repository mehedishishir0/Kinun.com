export type ParsedIdentifier =
  | { type: "email"; value: string }
  | { type: "phone"; value: string };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Normalizes Bangladesh mobile numbers into canonical `8801XXXXXXXXX` form.
 * Accepts: `01712345678`, `+8801712345678`, `8801712345678`, `017-1234-5678`.
 */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length === 11 && digits.startsWith("01")) {
    return `88${digits}`;
  }
  if (digits.length === 13 && digits.startsWith("8801")) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 14) {
    return digits;
  }
  return null;
}

export function parseIdentifier(raw: string): ParsedIdentifier | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (EMAIL_REGEX.test(trimmed)) {
    return { type: "email", value: normalizeEmail(trimmed) };
  }

  const phone = normalizePhone(trimmed);
  if (phone) {
    return { type: "phone", value: phone };
  }

  return null;
}
