/**
 * Private bank-receipt object paths.
 * Files live at influnex/private/receipts/{advertiserId}/{orderOrCampaignId}/{fileName}.
 */

const RECEIPT_PREFIX = "influnex/private/receipts/";

export interface ParsedReceiptPath {
  advertiserId: string;
  ownerId: string;
  fileName: string;
}

function isSafeSegment(value: string): boolean {
  return Boolean(value) && !value.includes("..") && !value.includes("\\") && !value.includes("/");
}

export function buildReceiptObjectPath(
  advertiserId: string,
  ownerId: string,
  fileName: string
): string {
  return `${RECEIPT_PREFIX}${advertiserId}/${ownerId}/${fileName}`;
}

export function parseReceiptObjectPath(path: string): ParsedReceiptPath | null {
  const clean = path.trim();
  if (
    !clean.startsWith(RECEIPT_PREFIX) ||
    clean.includes("..") ||
    clean.includes("\\") ||
    clean.includes("//") ||
    clean.length > 400
  ) {
    return null;
  }
  const parts = clean.slice(RECEIPT_PREFIX.length).split("/");
  if (parts.length !== 3) return null;
  const advertiserId = parts[0] || "";
  const ownerId = parts[1] || "";
  const fileName = parts[2] || "";
  if (!isSafeSegment(advertiserId) || !isSafeSegment(ownerId) || !isSafeSegment(fileName)) {
    return null;
  }
  return { advertiserId, ownerId, fileName };
}

export function isOwnedReceiptPath(
  path: string,
  advertiserId: string,
  ownerId: string
): boolean {
  const parsed = parseReceiptObjectPath(path);
  return Boolean(
    parsed && parsed.advertiserId === advertiserId && parsed.ownerId === ownerId
  );
}
