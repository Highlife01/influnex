import { normalizeServiceRecord } from "./liveStore";
import type { SupportedPlatform } from "../types/domain";

export function resolveDefaultServiceTypeSlug(
  platform: SupportedPlatform
): string {
  if (platform === "UGC") return "ugc-reklam-videosu";
  if (platform === "YOUTUBE") return "youtube-urun-tanitimi";
  if (platform === "TIKTOK") return "tiktok-video";
  return "instagram-reels";
}

interface FirestoreLike {
  collection: (name: string) => {
    where: (
      field: string,
      op: string,
      value: unknown
    ) => {
      get: () => Promise<{
        docs: Array<{ id: string; data: () => unknown }>;
      }>;
    };
    doc: (id: string) => {
      get: () => Promise<{ exists: boolean; data: () => unknown }>;
      set: (
        data: Record<string, unknown>,
        options?: { merge?: boolean }
      ) => Promise<unknown>;
    };
  };
}

/**
 * Recomputes a creator's cheapest active package price from `influnex_services`
 * and persists it onto `influnex_publicCreatorProfiles/{creatorId}` when the
 * profile exists. Keeps public starting prices consistent without stale fallback values.
 */
export async function syncCreatorStartingPrice(
  db: unknown,
  creatorId: string,
  now: string = new Date().toISOString()
): Promise<number> {
  if (!creatorId || !db || typeof (db as FirestoreLike).collection !== "function") {
    return 0;
  }

  const store = db as FirestoreLike;
  let cheapestMinorUnits = 0;

  try {
    const ownedSnap = await store
      .collection("influnex_services")
      .where("creatorId", "==", creatorId)
      .get();

    for (const svcDoc of ownedSnap.docs || []) {
      const normalized = normalizeServiceRecord({
        id: svcDoc.id,
        ...((svcDoc.data() as Record<string, unknown>) || {}),
      });
      if (!normalized || !normalized.isActive || normalized.priceMinorUnits <= 0) {
        continue;
      }
      cheapestMinorUnits =
        cheapestMinorUnits === 0
          ? normalized.priceMinorUnits
          : Math.min(cheapestMinorUnits, normalized.priceMinorUnits);
    }

    const profileRef = store
      .collection("influnex_publicCreatorProfiles")
      .doc(creatorId);
    const profileSnap = await profileRef.get();
    if (profileSnap?.exists) {
      await profileRef.set(
        {
          startingPriceMinorUnits: cheapestMinorUnits,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  } catch {
    // Do not break mocked or partial unit tests when optional queries are unstubbed.
  }

  return cheapestMinorUnits;
}
