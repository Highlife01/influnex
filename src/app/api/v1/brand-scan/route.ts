import { NextResponse } from "next/server";
import { z } from "zod";
import { searchLiveCreators } from "@/lib/data/liveStore";
import { allowBrandScan } from "@/lib/brandScan/rateLimit";
import {
  BrandScanError,
  scanBrandWebsite,
  summarizeMarketplace,
  type MatchedCreatorPublic,
} from "@/lib/brandScan/scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BodySchema = z.object({
  url: z.string().trim().min(4).max(300),
  budgetTl: z.number().int().min(500).max(5_000_000).optional(),
  locale: z.enum(["tr", "en"]).default("tr"),
});

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) {
    const allowed = [
      "https://www.influnex.com.tr",
      "https://influnex.com.tr",
      "http://localhost:3000",
    ];
    if (!allowed.includes(origin)) {
      return NextResponse.json({ error: "CSRF_ORIGIN_MISMATCH" }, { status: 403 });
    }
  }

  const ipKey =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowBrandScan(ipKey)) {
    return NextResponse.json(
      {
        error:
          "Kısa sürede çok fazla tarama yaptınız. Lütfen birkaç dakika sonra tekrar deneyin.",
        code: "RATE_LIMIT_EXCEEDED",
      },
      { status: 429 }
    );
  }

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçerli bir web sitesi adresi girin.", code: "INVALID_URL" },
      { status: 400 }
    );
  }

  try {
    const report = await scanBrandWebsite(parsed.data.url, {
      budgetMinorUnits: parsed.data.budgetTl
        ? parsed.data.budgetTl * 100
        : undefined,
    });

    const categorySlug = report.suggestions.detectedCategorySlug || undefined;
    const live = await searchLiveCreators({
      categorySlug,
      sortBy: "RECOMMENDED",
      limit: 6,
      authenticOnly: true,
    });
    const creators: MatchedCreatorPublic[] = live.items.map((c) => ({
      username: c.username,
      displayName: c.displayName,
      cityNameTr: c.cityNameTr,
      platforms: c.platforms,
      totalFollowers: c.totalFollowers,
      averageEngagementRate: c.averageEngagementRate,
      startingPriceMinorUnits: c.startingPriceMinorUnits,
      metricVerificationSource: c.metricVerificationSource,
      profilePath:
        parsed.data.locale === "en"
          ? `/en/creators/${c.username}`
          : `/tr/influencer/${c.username}`,
    }));

    return NextResponse.json({
      ...report,
      marketplace: summarizeMarketplace(creators, live.total),
    });
  } catch (err) {
    if (err instanceof BrandScanError) {
      const status =
        err.code === "INVALID_URL" || err.code === "URL_BLOCKED"
          ? 422
          : err.code === "ROBOTS_DISALLOWED"
            ? 403
            : 502;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    return NextResponse.json(
      { error: "Tarama sırasında beklenmeyen bir hata oluştu.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
