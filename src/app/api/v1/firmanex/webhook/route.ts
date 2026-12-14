import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { recommendCreatorsFromNaturalLanguage } from "@/lib/ai/recommendationEngine";
import { searchLiveCreators } from "@/lib/data/liveStore";
import { verifyApiTokenRequest } from "@/lib/security/apiGuard";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";

const webhookLimiter = createRateLimiter();

function safeSecretEqual(expected: string, provided: string): boolean {
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * FIRMANEX PARTNER INTEGRATION ENDPOINT (Section 33)
 * - Operates independently with zero shared database coupling.
 * - Requires partner secret (`FIRMANEX_WEBHOOK_SECRET`) or authenticated Firebase token, plus rate limiting.
 * - Requires explicit user consent (`userConsentConfirmed === true`) before recommending creators.
 */
export async function POST(req: Request) {
  if (
    !allowClientRequest(
      webhookLimiter,
      "firmanex-webhook",
      getClientRateKeys(req),
      20,
      60_000
    )
  ) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED" },
      { status: 429 }
    );
  }

  const configuredSecret = process.env.FIRMANEX_WEBHOOK_SECRET?.trim() || "";
  if (configuredSecret) {
    const authHeader = req.headers.get("authorization") || "";
    const bearerSecret = authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : "";
    const headerSecret =
      (req.headers.get("x-firmanex-webhook-secret") || "").trim() ||
      bearerSecret;
    if (!headerSecret || !safeSecretEqual(configuredSecret, headerSecret)) {
      return NextResponse.json(
        { error: "FIRMANEX_WEBHOOK_UNAUTHORIZED" },
        { status: 401 }
      );
    }
  } else {
    const authRes = await verifyApiTokenRequest(req, {
      allowedRoles: ["ADMIN"],
    });
    if (!authRes.allowed) {
      return NextResponse.json(
        { error: authRes.error },
        { status: authRes.status }
      );
    }
  }

  try {
    const body = await req.json();

    if (body.userConsentConfirmed !== true) {
      return NextResponse.json(
        {
          error:
            "FIRMANEX_USER_CONSENT_REQUIRED: Açık kullanıcı onayı olmadan Firmanex firma verileri InfluNex'e aktarılamaz.",
        },
        { status: 403 }
      );
    }

    const companySector = String(body.sector || "e-ticaret");
    const companyCity = String(body.city || "istanbul");
    // Recommend real profiles only; without a pool the engine would fall back to the sample catalogue.
    const live = await searchLiveCreators({ limit: 1000 });
    const recommendations = recommendCreatorsFromNaturalLanguage(
      `${companyCity} ${companySector} influencer`,
      4,
      live.items
    );

    return NextResponse.json({
      status: "FIRMANEX_LINK_READY",
      isolatedTenantId: "influnex",
      firmanexCompanyId: String(body.firmanexCompanyId || ""),
      suggestedCreators: recommendations.recommendations,
    });
  } catch {
    return NextResponse.json(
      { error: "FIRMANEX_INTEGRATION_ERROR" },
      { status: 400 }
    );
  }
}
