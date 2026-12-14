import { NextResponse } from "next/server";
import { recommendCreatorsFromNaturalLanguage } from "@/lib/ai/recommendationEngine";
import { searchLiveCreators } from "@/lib/data/liveStore";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";
import { AiRecommendationQuerySchema } from "@/lib/validators/schemas";

const recommendationLimiter = createRateLimiter();

export async function POST(req: Request) {
  if (
    !allowClientRequest(
      recommendationLimiter,
      "ai-recommendations",
      getClientRateKeys(req),
      30,
      60_000
    )
  ) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED" },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = AiRecommendationQuerySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "INVALID_QUERY",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const live = await searchLiveCreators({
      authenticOnly: true,
      limit: 1000,
    });
    const response = recommendCreatorsFromNaturalLanguage(
      parsed.data.query,
      parsed.data.maxResults,
      live.items
    );
    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    console.error("[recommendations] Failed to load creator recommendations", err);
    return NextResponse.json(
      { error: "RECOMMENDATION_ERROR" },
      { status: 500 }
    );
  }
}
