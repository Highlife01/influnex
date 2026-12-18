import { PLATFORM_COMMISSION_BPS } from "./commission";

/**
 * Validates an admin-configured per-creator commission override (0..1500 bps).
 * Null or invalid values mean "use platform default 1500 bps (15%)".
 */
export function normalizeCommissionBpsOverride(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  if (
    !Number.isInteger(num) ||
    num < 0 ||
    num > PLATFORM_COMMISSION_BPS
  ) {
    return null;
  }
  return num;
}

export function formatCommissionPercent(bps: number): string {
  const pct = bps / 100;
  return Number.isInteger(pct)
    ? String(pct)
    : pct.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

interface FirestoreLike {
  collection?: (name: string) => {
    doc: (id: string) => {
      get: () => Promise<{
        exists?: boolean;
        data?: () => Record<string, unknown> | undefined;
      }>;
    };
  };
}

/**
 * Reads a creator's private custom commission rate (if lowered by admin) from
 * `influnex_privateCreatorProfiles`. Always defaults to PLATFORM_COMMISSION_BPS (1500).
 */
export async function resolveCreatorCommissionBps(
  db: FirestoreLike | null | undefined,
  creatorId: string
): Promise<number> {
  if (!creatorId || typeof db?.collection !== "function") {
    return PLATFORM_COMMISSION_BPS;
  }
  try {
    const snap = await db
      .collection("influnex_privateCreatorProfiles")
      .doc(creatorId)
      .get();
    if (!snap.exists) return PLATFORM_COMMISSION_BPS;
    const data = snap.data?.();
    const override = normalizeCommissionBpsOverride(data?.commissionBpsOverride);
    return override === null ? PLATFORM_COMMISSION_BPS : override;
  } catch {
    return PLATFORM_COMMISSION_BPS;
  }
}
