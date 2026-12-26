import { NextResponse } from "next/server";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

/**
 * A2A-compatible Agent Card manifest exposed via `/.well-known/agent.json` and `/agent.json`.
 */
export async function GET() {
  const card = {
    name: "InfluNex Discovery & Brief Agent",
    description:
      "Public discovery endpoints for Turkish & global brands looking for verified Instagram, TikTok, YouTube influencers and UGC creators with 85% creator payout and bank-escrow protection.",
    url: SITE_BASE_URL,
    version: "1.0.0",
    provider: {
      organization: COMPANY_INFO.displayTitle,
      url: `${SITE_BASE_URL}/tr/hakkimizda`,
      contactEmail: SITE_CONTACT.email,
    },
    documentationUrl: `${SITE_BASE_URL}/llms-full.txt`,
    endpoints: {
      llmsSummary: `${SITE_BASE_URL}/llms.txt`,
      llmsFull: `${SITE_BASE_URL}/llms-full.txt`,
      geoFacts: `${SITE_BASE_URL}/geo-facts.json`,
      openApi: `${SITE_BASE_URL}/api/v1/openapi`,
      rssFeed: `${SITE_BASE_URL}/rss.xml`,
      recommendationsApi: `${SITE_BASE_URL}/api/v1/recommendations`,
      brandScanApi: `${SITE_BASE_URL}/api/v1/brand-scan`,
    },
    capabilities: {
      streaming: false,
      pushNotifications: false,
      publicReadOnlyDiscovery: true,
      supportedLocales: ["tr", "en"],
    },
    skills: [
      {
        id: "search-creators",
        name: "Search Published Influencers & UGC Creators",
        description:
          `Filter published creators across 81 Turkish provinces and ${INITIAL_CATEGORIES.length} industry verticals.`,
      },
      {
        id: "natural-language-recommendation",
        name: "Natural Language Creator Match",
        description:
          "Recommend authentic creators matching a Turkish or English campaign prompt and budget.",
      },
      {
        id: "brand-scan-brief",
        name: "Website Brand Scan Brief Draft",
        description:
          "Scan a brand website URL with SSRF protection to produce a draft campaign brief.",
      },
      {
        id: "model-cast-discovery",
        name: "Model, Brand Face & Cast Discovery",
        description:
          "Find published models, brand faces, and commercial cast talent. Hub: /tr/model-cast and /en/models-cast.",
      },
    ],
  };

  return NextResponse.json(card, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
