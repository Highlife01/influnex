// Mirrors the server-side limits in src/lib/validators/schemas.ts (kuruş / 100).
export const MIN_LISTING_PRICE_TL = 100;
export const MIN_CAMPAIGN_BUDGET_TL = 500;
export const MAX_TL_AMOUNT = 5_000_000;

/**
 * Parses a typed TL amount into whole lira. Separators followed by three digits
 * are thousands groups ("3.500", "3,500"); a trailing separator with at most two
 * digits is a kuruş part and is dropped ("3500,50").
 */
export function parseTlAmountInput(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  const wholePart = cleaned.replace(/[.,]\d{0,2}$/, "");
  const digits = wholePart.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

/** "2.5" and "2.50" are an unfinished 2.500, not 2 TL. */
export function isIncompleteThousandsDraft(raw: string): boolean {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return false;
  if (/[.,]$/.test(cleaned)) return true;
  const dotParts = cleaned.split(".");
  if (dotParts.length !== 2) return false;
  const head = dotParts[0] ?? "";
  const tail = (dotParts[1] ?? "").split(",")[0] ?? "";
  return head.length <= 3 && tail.length > 0 && tail.length < 3;
}

export function tlAmountError(
  valueTl: number,
  label: string,
  minTl: number = MIN_LISTING_PRICE_TL
): string | null {
  if (!Number.isFinite(valueTl) || valueTl < minTl) {
    return `${label} en az ${minTl.toLocaleString("tr-TR")} TL olmalıdır.`;
  }
  if (valueTl > MAX_TL_AMOUNT) {
    return `${label} en fazla ${MAX_TL_AMOUNT.toLocaleString("tr-TR")} TL olabilir.`;
  }
  return null;
}
