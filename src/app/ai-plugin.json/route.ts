import { NextResponse } from "next/server";
import { SITE_CONTACT } from "@/lib/config/contact";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

/**
 * Standard AI Plugin manifest reachable via `/.well-known/ai-plugin.json` and `/ai-plugin.json`.
 */
export async function GET() {
  const manifest = {
    schema_version: "v1",
    name_for_human: "InfluNex Türkiye",
    name_for_model: "influnex_marketplace",
    description_for_human:
      "Türkiye'nin 81 ilindeki Instagram, TikTok, YouTube influencer'ları ve UGC içerik üreticileriyle iş birliği pazaryeri.",
    description_for_model:
      "Search approved Turkish influencers and UGC content creators by city, category, platform, and package price; generate free campaign briefs via Brand Scan; inspect transparent 85% creator payout economics, live benchmarks (/geo-facts.json), and bilingual directories (/llms.txt, /llms-full.txt). All metrics attribute API_VERIFIED, ADMIN_VERIFIED, or USER_DECLARED sources.",
    auth: {
      type: "none",
    },
    api: {
      type: "openapi",
      url: `${SITE_BASE_URL}/api/v1/openapi`,
      is_user_authenticated: false,
    },
    logo_url: `${SITE_BASE_URL}/logo.png`,
    contact_email: SITE_CONTACT.email,
    legal_info_url: `${SITE_BASE_URL}/tr/hukuki/kullanim-kosullari`,
  };

  return NextResponse.json(manifest, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
