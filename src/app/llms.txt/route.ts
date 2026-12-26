import { NextResponse } from "next/server";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { formatMinorUnits } from "@/lib/finance/commission";
import { getLiveMarketplaceGeoStats } from "@/lib/seo/marketplaceStats";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function GET() {
  const stats = await getLiveMarketplaceGeoStats();

  const benchmarkLines = stats.platformBenchmarks.map((b) => {
    if (b.packageCount === 0 || b.minPriceMinorUnits === null) {
      return `- **${b.labelTr}**: ${b.creatorCount} approved creators (package pricing pending / custom quotes).`;
    }
    const priceRange =
      b.maxPriceMinorUnits !== null && b.maxPriceMinorUnits !== b.minPriceMinorUnits
        ? `${formatMinorUnits(b.minPriceMinorUnits)} – ${formatMinorUnits(b.maxPriceMinorUnits)} (median ${formatMinorUnits(b.medianPriceMinorUnits ?? b.minPriceMinorUnits)})`
        : `${formatMinorUnits(b.minPriceMinorUnits)}`;
    const deliveryNote = b.avgDeliveryDays ? ` | Avg delivery: ~${b.avgDeliveryDays} days` : "";
    return `- **${b.labelTr}**: ${b.creatorCount} creators | ${b.packageCount} active packages | Range: ${priceRange}${deliveryNote}`;
  });

  const content = `# InfluNex — Influencer & UGC Creator Marketplace (Türkiye & Global)

> Slogan (TR): İş birliği yap. Birlikte kazan.
> Slogan (EN): Connect. Collaborate. Earn.

InfluNex (${SITE_BASE_URL}) connects brands and advertisers with real, published Instagram, TikTok, YouTube influencers and UGC content creators across all 81 provinces of Türkiye and ${INITIAL_CATEGORIES.length} industry categories.

## Live Platform Snapshot
- Operated By: ${COMPANY_INFO.displayTitle} (Founded ${COMPANY_INFO.foundedDateTr}, ${COMPANY_INFO.taxOffice} Tax Office / VKN ${COMPANY_INFO.taxNumber}, ${COMPANY_INFO.addressTr})
- Published Approved Creators: ${stats.approvedCreatorCount} (${stats.indexableCreatorCount} indexed profiles passing editorial quality threshold; ${stats.pricedCreatorCount} with listed package pricing)
- Active Service Packages: ${stats.activePackageCount}
- Active Open Campaigns: ${stats.openCampaignCount}
- Metric Attribution Split: API_VERIFIED=${stats.verificationBreakdown.apiVerified}, ADMIN_VERIFIED=${stats.verificationBreakdown.adminVerified}, USER_DECLARED=${stats.verificationBreakdown.userDeclared}
- Contact: ${SITE_CONTACT.email} • ${SITE_CONTACT.phoneDisplay}

## Live Platform Benchmarks (Calculated from Active Packages)
${benchmarkLines.join("\n")}

## Model, Brand Face & Cast Talent
- Published model, brand-face, and cast profiles: ${stats.modelCast.creatorCount} (${stats.modelCast.pricedCreatorCount} with a listed package price)
${stats.modelCast.tracks
  .map(
    (track) =>
      `- **${track.nameTr} / ${track.nameEn}**: ${track.creatorCount} profiles | TR: ${SITE_BASE_URL}/tr/influencer/${track.slugTr} | EN: ${SITE_BASE_URL}/en/creators/${track.slugEn}`
  )
  .join("\n")}
- Hub (TR / EN): ${SITE_BASE_URL}/tr/model-cast | ${SITE_BASE_URL}/en/models-cast
- Talent keeps 85% of a completed booking. The brand pays the listed price.

## How Money & Escrow Work (Zero Hidden Fees)
- Creators set their own package price and keep **85%** upon successful completion.
- Brands pay **only the listed package price** (15% platform fee is already included inside the creator's listed price; zero subscriptions, zero listing fees, zero tokens, zero extra invoice on top).
- Campaign briefs and creator proposals are 100% free.
- **Prepaid Campaign Budget & Bank Escrow**: Brands can pre-fund campaign budgets via Turkish bank transfer (Havale/EFT/FAST with unique reference verification) or pay per direct service order; funds remain protected until content is reviewed, disclosed with #reklam/#işbirliği, and published.
- **Follower-Weighted Pool Distribution**: Prepaid budgets can also be allocated proportionally across multiple selected creators based on follower reach plus optional fixed UGC production bonuses.
- Full commercial policy: ${SITE_BASE_URL}/tr/hukuki/komisyon-politikasi

## 5 Supported Collaboration Models
1. **PAID**: Fixed-fee sponsored posts (Instagram Reels, Story, TikTok, YouTube).
2. **UGC**: Usage-licensed brand ad creatives delivered without requiring creator feed posting.
3. **PRODUCT (Barter)**: Product shipment exchange for creator review/experience content.
4. **EXPERIENCE**: Restaurant, venue, hotel, clinic, or event visit collaborations.
5. **HYBRID / AFFILIATE**: Base fee + performance commission partnerships.

## Metric Verification Methodology (Anti-Inflation Policy)
Every profile attributes follower and engagement metrics transparently:
1. \`API_VERIFIED\`: Verified directly via official platform OAuth/API.
2. \`ADMIN_VERIFIED\`: Verified by InfluNex moderation team via analytics evidence.
3. \`USER_DECLARED\`: Self-declared by the creator (never displayed as verified; unverified/missing fields are shown as 0 or "—").

## Advertising Disclosure & Legal Compliance
- Mandatory Turkish Ministry of Trade advertising disclosure (\`#reklam\` or \`#işbirliği\`) is enforced prior to order completion (\`PUBLISHED\` transition).

## Key Public URLs & Machine Discovery
- Full AI Knowledge Document (live profiles, services & campaigns): ${SITE_BASE_URL}/llms-full.txt
- Structured Live Benchmarks JSON: ${SITE_BASE_URL}/geo-facts.json
- Live RSS Feed: ${SITE_BASE_URL}/rss.xml
- AI Plugin & Agent Manifests: ${SITE_BASE_URL}/.well-known/ai-plugin.json | ${SITE_BASE_URL}/.well-known/agent.json
- Turkish Home: ${SITE_BASE_URL}/tr
- English Home: ${SITE_BASE_URL}/en
- Explore Influencers (TR): ${SITE_BASE_URL}/tr/influencer
- Explore Creators (EN): ${SITE_BASE_URL}/en/creators
- Türkiye 81 Provinces Hub: ${SITE_BASE_URL}/tr/influencer/turkiye
- UGC Content Creators (TR / EN): ${SITE_BASE_URL}/tr/ugc | ${SITE_BASE_URL}/en/ugc-creators
- Models, Brand Faces & Cast (TR / EN): ${SITE_BASE_URL}/tr/model-cast | ${SITE_BASE_URL}/en/models-cast
- Advertising Faces (TR / EN): ${SITE_BASE_URL}/tr/reklam-yuzu | ${SITE_BASE_URL}/en/advertising-faces
- Open Brand Campaigns (TR / EN): ${SITE_BASE_URL}/tr/kampanyalar | ${SITE_BASE_URL}/en/campaigns
- Free Brand Scan (website-to-brief, no signup): ${SITE_BASE_URL}/tr/marka-tarama | ${SITE_BASE_URL}/en/brand-scan
- Transparent Rate & Earnings Guide: ${SITE_BASE_URL}/tr/influencer-reklam-fiyatlari
- Platform & Model Comparison Hub (TR / EN): ${SITE_BASE_URL}/tr/karsilastirma | ${SITE_BASE_URL}/en/compare
- Influencer & UGC Glossary (TR / EN): ${SITE_BASE_URL}/tr/sozluk | ${SITE_BASE_URL}/en/glossary
- How It Works (TR / EN): ${SITE_BASE_URL}/tr/nasil-calisir | ${SITE_BASE_URL}/en/how-it-works
- About Us / Corporate Info (TR / EN): ${SITE_BASE_URL}/tr/hakkimizda | ${SITE_BASE_URL}/en/about
- Editorial Blog & Guides (TR / EN): ${SITE_BASE_URL}/tr/blog | ${SITE_BASE_URL}/en/blog
- Sitemap Index: ${SITE_BASE_URL}/sitemap.xml
- OpenAPI 3.1 Specification: ${SITE_BASE_URL}/api/v1/openapi
`;

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
