/**
 * Private Contact Phone Normalization & Formatting Helpers
 * Phones are collected strictly for SuperAdmin operations and verification.
 */

export const PHONE_VALIDATION_ERROR_TR =
  "Geçerli bir telefon numarası giriniz (Örn: 05XX XXX XX XX veya +90 5XX XXX XX XX).";

/**
 * Normalizes Turkish mobile/landline and international E.164 phone inputs into
 * canonical E.164 format (e.g. "+905514549432"), or returns null if invalid/empty.
 */
export function normalizePhoneNumber(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let compact = raw.trim().replace(/[\s\-().]+/g, "");
  if (!compact) return null;

  if (compact.startsWith("00")) {
    compact = `+${compact.slice(2)}`;
  }

  if (!/^\+?\d+$/.test(compact)) {
    return null;
  }

  let normalized: string | null = null;

  if (/^0[1-9]\d{9}$/.test(compact)) {
    normalized = `+90${compact.slice(1)}`;
  } else if (/^[2-9]\d{9}$/.test(compact)) {
    normalized = `+90${compact}`;
  } else if (/^90[1-9]\d{9}$/.test(compact)) {
    normalized = `+${compact}`;
  } else if (/^\+900([1-9]\d{9})$/.test(compact)) {
    normalized = `+90${compact.slice(4)}`;
  } else if (/^\+90[1-9]\d{9}$/.test(compact)) {
    normalized = compact;
  } else if (/^\+(?!90)[1-9]\d{7,14}$/.test(compact)) {
    normalized = compact;
  }

  if (!normalized) return null;

  const digits = normalized.slice(1);
  if (/^(\d)\1+$/.test(digits)) return null;
  if (normalized.startsWith("+90") && /^(\d)\1{9}$/.test(normalized.slice(3))) {
    return null;
  }

  return normalized;
}

export function isValidPhoneInput(raw: unknown): boolean {
  return normalizePhoneNumber(raw) !== null;
}

/**
 * Formats normalized or raw phone numbers for clear SuperAdmin/owner display.
 * Turkish numbers display as "0551 454 94 32"; others display in E.164.
 */
export function formatPhoneDisplay(raw?: string | null): string {
  if (!raw || !raw.trim()) return "";
  const normalized = normalizePhoneNumber(raw);
  if (!normalized) return raw.trim();

  const trMatch = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(normalized);
  if (trMatch) {
    return `0${trMatch[1]} ${trMatch[2]} ${trMatch[3]} ${trMatch[4]}`;
  }
  return normalized;
}

export function buildTelHref(raw?: string | null): string | null {
  const normalized = normalizePhoneNumber(raw);
  return normalized ? `tel:${normalized}` : null;
}

export function buildWhatsAppUrl(raw?: string | null): string | null {
  const normalized = normalizePhoneNumber(raw);
  return normalized ? `https://wa.me/${normalized.slice(1)}` : null;
}
