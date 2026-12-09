export { maskIban } from "@/lib/security/rbac";

const TR_IBAN_REGEX = /^TR\d{24}$/;

/** Strips whitespace and uppercases a Turkish IBAN string. */
export function normalizeTurkishIban(raw: string): string {
  return String(raw || "")
    .replace(/\s+/g, "")
    .toUpperCase();
}

/** Formats a 26-character Turkish IBAN into 4-character groups for display. */
export function formatIbanDisplay(raw: string): string {
  const clean = normalizeTurkishIban(raw);
  if (!clean) return "";
  return clean.replace(/(.{4})/g, "$1 ").trim();
}

/**
 * Computes ISO 13616 / ISO 7064 Mod-97-10 checksum by streaming digits without
 * overflowing IEEE-754 integers.
 */
function computeIbanMod97(iban: string): number {
  const rearranged = `${iban.slice(4)}${iban.slice(0, 4)}`;
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i += 1) {
    const ch = rearranged.charCodeAt(i);
    if (ch >= 48 && ch <= 57) {
      remainder = (remainder * 10 + (ch - 48)) % 97;
    } else if (ch >= 65 && ch <= 90) {
      const val = ch - 55; // A=10 ... Z=35
      remainder = (remainder * 100 + val) % 97;
    } else {
      return -1;
    }
  }
  return remainder;
}

export type IbanValidationResult =
  | { ok: true; iban: string; formatted: string }
  | { ok: false; error: string };

/** Validates a Turkish IBAN (`TR` + 24 digits) including the Mod-97 check digit. */
export function validateTurkishIban(raw: string): IbanValidationResult {
  const clean = normalizeTurkishIban(raw);
  if (!clean) {
    return { ok: false, error: "Lütfen IBAN numaranızı girin." };
  }
  if (!TR_IBAN_REGEX.test(clean)) {
    return {
      ok: false,
      error: "TR IBAN numarası TR ile başlamalı ve toplam 26 karakter olmalıdır.",
    };
  }
  if (computeIbanMod97(clean) !== 1) {
    return {
      ok: false,
      error: "Girilen IBAN numarasının kontrol basamağı geçersiz.",
    };
  }
  return {
    ok: true,
    iban: clean,
    formatted: formatIbanDisplay(clean),
  };
}
