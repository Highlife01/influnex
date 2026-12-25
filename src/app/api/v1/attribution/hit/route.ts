import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeAttributionData } from "@/lib/analytics/utmAttribution";
import { computeAttributionSessionFingerprint } from "@/lib/analytics/utmServer";
import {
  FirebaseAdminConfigurationError,
  getInfluNexAdminServices,
} from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";
import { UtmAttributionDataSchema } from "@/lib/validators/schemas";
import type { AttributionHitRecord } from "@/lib/types/domain";

export const runtime = "nodejs";

const hitRateLimiter = createRateLimiter();

const AttributionHitBodySchema = UtmAttributionDataSchema.and(
  z.object({
    locale: z.enum(["tr", "en"]).optional(),
  })
);

export async function POST(req: Request) {
  const rateAllowed = allowClientRequest(
    hitRateLimiter,
    "/api/v1/attribution/hit",
    getClientRateKeys(req),
    30,
    60_000
  );
  if (!rateAllowed) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED" },
      { status: 429, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const rawBody = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const parsed = AttributionHitBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const now = new Date().toISOString();
  const normalized = normalizeAttributionData(parsed.data, now);
  if (!normalized) {
    return NextResponse.json(
      { error: "EMPTY_ATTRIBUTION" },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const dateKey = now.slice(0, 10);
  const sessionFingerprint = computeAttributionSessionFingerprint(
    req.headers,
    dateKey
  );
  const hitId = `hit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const hitRecord: AttributionHitRecord = {
    id: hitId,
    tenantId: INFLUNEX_TENANT_ID,
    ...(normalized.utmSource ? { utmSource: normalized.utmSource } : {}),
    ...(normalized.utmMedium ? { utmMedium: normalized.utmMedium } : {}),
    ...(normalized.utmCampaign ? { utmCampaign: normalized.utmCampaign } : {}),
    ...(normalized.utmContent ? { utmContent: normalized.utmContent } : {}),
    ...(normalized.utmTerm ? { utmTerm: normalized.utmTerm } : {}),
    landingPath: normalized.landingPath || "/tr",
    ...(normalized.referrerHost ? { referrerHost: normalized.referrerHost } : {}),
    ...(parsed.data.locale ? { locale: parsed.data.locale } : {}),
    dateKey,
    sessionFingerprint,
    createdAt: now,
  };

  try {
    const db = getInfluNexAdminServices().firestore;
    await db
      .collection("influnex_attributionHits")
      .doc(hitId)
      .set(hitRecord);

    return NextResponse.json(
      { ok: true, id: hitId },
      { status: 201, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    if (err instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: err.message },
        { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }
    console.error("[ATTRIBUTION_HIT_FAILED]", err);
    return NextResponse.json(
      { error: "ATTRIBUTION_PERSIST_FAILED" },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
