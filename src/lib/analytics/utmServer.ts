import { createHash } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { normalizeAttributionData } from "@/lib/analytics/utmAttribution";
import type { UtmAttributionData } from "@/lib/types/domain";

/**
 * Computes a daily salted, zero-PII visitor fingerprint from request headers so
 * unique sessions per campaign can be counted without storing IPs or user-agents.
 */
export function computeAttributionSessionFingerprint(
  headers: Headers,
  dateKey = new Date().toISOString().slice(0, 10)
): string {
  const forwarded = headers.get("x-forwarded-for") || "";
  const clientIp =
    forwarded
      .split(",")
      .map((s) => s.trim())
      .find(Boolean) ||
    headers.get("x-real-ip") ||
    "unknown";
  const ua = (headers.get("user-agent") || "unknown").slice(0, 200);
  const salt = process.env.ATTRIBUTION_HASH_SALT || "influnex_utm_salt_v1";

  return createHash("sha256")
    .update(`${salt}|${dateKey}|${clientIp}|${ua}`)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Resolves attribution for conversion events (campaigns, orders, offers):
 * prefers explicit client-submitted session attribution, falling back to the
 * actor's persisted acquisition attribution on `influnex_users/{actorUid}`.
 */
export async function resolveActorConversionAttribution(
  db: Firestore,
  actorUid: string,
  bodyAttribution?: unknown
): Promise<UtmAttributionData | undefined> {
  const fromBody = normalizeAttributionData(bodyAttribution);
  if (fromBody) return fromBody;

  if (!actorUid || typeof db?.collection !== "function") {
    return undefined;
  }

  try {
    const userSnap = await db.collection("influnex_users").doc(actorUid).get();
    if (!userSnap.exists) return undefined;
    return normalizeAttributionData(userSnap.data()?.attribution);
  } catch {
    return undefined;
  }
}
