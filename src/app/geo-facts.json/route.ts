import { NextResponse } from "next/server";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { getLiveMarketplaceGeoStats } from "@/lib/seo/marketplaceStats";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

/**
 * Public, zero-PII machine-readable GEO facts & real-time marketplace benchmark endpoint
 * consumed by AI search crawlers, comparison tools, and external partners.
 */
export async function GET() {
  const stats = await getLiveMarketplaceGeoStats();

  const payload = {
    schemaVersion: "2026-12",
    platform: {
      name: "InfluNex",
      canonicalUrl: SITE_BASE_URL,
      taglineTr: "İş birliği yap. Birlikte kazan.",
      taglineEn: "Connect. Collaborate. Earn.",
      company: {
        legalTitle: COMPANY_INFO.legalTitle,
        displayTitle: COMPANY_INFO.displayTitle,
        foundedDate: COMPANY_INFO.foundedDateIso,
        taxOffice: COMPANY_INFO.taxOffice,
        taxNumber: COMPANY_INFO.taxNumber,
        city: COMPANY_INFO.city,
        country: COMPANY_INFO.country,
        contactEmail: SITE_CONTACT.email,
      },
    },
    commercialPolicy: {
      currency: "TRY",
      creatorNetSharePercent: 85,
      platformFeeIncludedPercent: 15,
      extraBrandFeePercent: 0,
      membershipFeeTry: 0,
      campaignBriefFeeTry: 0,
      minPackagePriceTry: 100,
      minCampaignBudgetTry: 500,
      maxBudgetTry: 5_000_000,
      adDisclosureMandatory: true,
      requiredHashtags: ["#reklam", "#işbirliği"],
    },
    collaborationModels: ["PAID", "UGC", "PRODUCT", "EXPERIENCE", "HYBRID"],
    metricAttributionLevels: ["API_VERIFIED", "ADMIN_VERIFIED", "USER_DECLARED"],
    liveMetrics: {
      generatedAt: stats.generatedAt,
      latestUpdatedAt: stats.latestUpdatedAt,
      approvedCreatorCount: stats.approvedCreatorCount,
      indexableCreatorCount: stats.indexableCreatorCount,
      pricedCreatorCount: stats.pricedCreatorCount,
      activePackageCount: stats.activePackageCount,
      openCampaignCount: stats.openCampaignCount,
      verificationBreakdown: stats.verificationBreakdown,
      platformBenchmarks: stats.platformBenchmarks,
      topCities: stats.topCities,
      topCategories: stats.topCategories,
      modelCast: stats.modelCast,
    },
    discoveryResources: {
      llmsTxt: `${SITE_BASE_URL}/llms.txt`,
      llmsFullTxt: `${SITE_BASE_URL}/llms-full.txt`,
      sitemapXml: `${SITE_BASE_URL}/sitemap.xml`,
      rssXml: `${SITE_BASE_URL}/rss.xml`,
      openApiJson: `${SITE_BASE_URL}/api/v1/openapi`,
      glossaryTr: `${SITE_BASE_URL}/tr/sozluk`,
      glossaryEn: `${SITE_BASE_URL}/en/glossary`,
      comparisonTr: `${SITE_BASE_URL}/tr/karsilastirma`,
      comparisonEn: `${SITE_BASE_URL}/en/compare`,
      pricingGuideTr: `${SITE_BASE_URL}/tr/influencer-reklam-fiyatlari`,
      brandScanTr: `${SITE_BASE_URL}/tr/marka-tarama`,
      brandScanEn: `${SITE_BASE_URL}/en/brand-scan`,
      modelCastTr: `${SITE_BASE_URL}/tr/model-cast`,
      modelCastEn: `${SITE_BASE_URL}/en/models-cast`,
      advertisingFaceTr: `${SITE_BASE_URL}/tr/reklam-yuzu`,
      advertisingFaceEn: `${SITE_BASE_URL}/en/advertising-faces`,
    },
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
