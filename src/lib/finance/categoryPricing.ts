import { INITIAL_CATEGORIES } from "@/lib/data/catalog";

export const CATEGORY_PRICING_COLLECTION = "influnex_platformSettings";
export const CATEGORY_PRICING_DOC_ID = "category_pricing";

const CACHE_TTL_MS = 300_000;
let cachedPrices: { expiresAt: number; prices: Record<string, number> } | null =
  null;

export function invalidateCategoryPricingCache(): void {
  cachedPrices = null;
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

export function normalizeFloorPriceMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [slug, val] of Object.entries(raw as Record<string, unknown>)) {
    const num = Number(val);
    if (Number.isInteger(num) && num >= 0 && num <= 500_000_000) {
      out[slug] = num;
    }
  }
  return out;
}

/**
 * Loads admin-configured category minimum/floor prices (integer kuruş).
 * Categories without a configured floor are omitted or 0 (never invented).
 */
export async function getCategoryFloorPrices(
  db: FirestoreLike | null | undefined,
  options?: { bypassCache?: boolean }
): Promise<Record<string, number>> {
  const now = Date.now();
  if (!options?.bypassCache && cachedPrices && cachedPrices.expiresAt > now) {
    return cachedPrices.prices;
  }
  if (typeof db?.collection !== "function") {
    return {};
  }
  try {
    const snap = await db
      .collection(CATEGORY_PRICING_COLLECTION)
      .doc(CATEGORY_PRICING_DOC_ID)
      .get();
    const prices = snap.exists
      ? normalizeFloorPriceMap(snap.data?.()?.pricesMinorUnits)
      : {};
    cachedPrices = { expiresAt: now + CACHE_TTL_MS, prices };
    return prices;
  } catch {
    return {};
  }
}

export interface EffectiveCreatorFloor {
  minPriceMinorUnits: number;
  categorySlug: string | null;
  categoryNameTr: string | null;
}

/**
 * Returns the highest configured floor price among a creator's assigned categories.
 * Returns 0 when none of the creator's categories have a floor set.
 */
export function getEffectiveCreatorFloor(
  categorySlugs: string[] | undefined,
  floorMap: Record<string, number>
): EffectiveCreatorFloor {
  let maxFloor = 0;
  let maxSlug: string | null = null;
  for (const slug of categorySlugs || []) {
    const floor = floorMap[slug] || 0;
    if (floor > maxFloor) {
      maxFloor = floor;
      maxSlug = slug;
    }
  }
  if (!maxSlug || maxFloor <= 0) {
    return { minPriceMinorUnits: 0, categorySlug: null, categoryNameTr: null };
  }
  const cat = INITIAL_CATEGORIES.find((c) => c.slugTr === maxSlug);
  return {
    minPriceMinorUnits: maxFloor,
    categorySlug: maxSlug,
    categoryNameTr: cat?.nameTr || maxSlug,
  };
}
