import { NextResponse } from "next/server";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { EDITORIAL_BLOG_POSTS, LEGAL_DOCUMENTS } from "@/lib/data/blogAndLegal";
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  SERVICE_TEMPLATES,
} from "@/lib/data/catalog";
import {
  getLiveIndexableCreatorProfiles,
  getLiveOpenCampaigns,
  getLiveServicesByTypeSlug,
} from "@/lib/data/liveStore";
import { formatMinorUnits } from "@/lib/finance/commission";
import { getLiveMarketplaceGeoStats } from "@/lib/seo/marketplaceStats";
import { getCategoryNameBySlug, SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function GET() {
  const [creators, openCampaigns, stats, serviceSummaries] = await Promise.all([
    getLiveIndexableCreatorProfiles(),
    getLiveOpenCampaigns(),
    getLiveMarketplaceGeoStats(),
    Promise.all(
      SERVICE_TEMPLATES.map(async (tpl) => {
        const list = await getLiveServicesByTypeSlug(tpl.slug);
        const prices = list
          .map((s) => s.priceMinorUnits)
          .filter((n) => n > 0)
          .sort((a, b) => a - b);
        return {
          tpl,
          count: list.length,
          minPrice: prices[0],
          maxPrice: prices[prices.length - 1],
        };
      })
    ),
  ]);

  const creatorLines = creators.slice(0, 100).map((c) => {
    const categories = c.categorySlugs
      .map((s) => getCategoryNameBySlug(s, "tr"))
      .join(", ");
    const followersPart =
      c.totalFollowers > 0
        ? `${c.totalFollowers.toLocaleString("tr-TR")} takipçi`
        : "Takipçi belirtilmemiş";
    const pricePart =
      c.startingPriceMinorUnits > 0
        ? `Başlangıç: ${formatMinorUnits(c.startingPriceMinorUnits)}`
        : "Özel teklif / paket bekleniyor";
    const platforms = c.platforms.join(", ");
    return `- **${c.displayName}** (\`@${c.username}\`) — ${c.cityNameTr} | ${categories} | ${platforms} | ${followersPart} | ${pricePart} | Doğrulama: ${c.metricVerificationSource} | TR: ${SITE_BASE_URL}/tr/influencer/${c.username} | EN: ${SITE_BASE_URL}/en/creators/${c.username}`;
  });

  const campaignLines = openCampaigns.slice(0, 30).map((cmp) => {
    const categoryName = getCategoryNameBySlug(cmp.categorySlug, "tr");
    return `- **${cmp.title}** (${cmp.brandName}) — Tür: ${cmp.campaignType} | Bütçe: ${formatMinorUnits(cmp.budgetMinorUnits, cmp.currency)} | Kategori: ${categoryName} | Platformlar: ${cmp.requestedPlatforms.join(", ")} | Link: ${SITE_BASE_URL}/tr/kampanyalar`;
  });

  const serviceLines = serviceSummaries.map(({ tpl, count, minPrice, maxPrice }) => {
    const priceRange =
      count > 0 && minPrice !== undefined && maxPrice !== undefined
        ? minPrice === maxPrice
          ? `${formatMinorUnits(minPrice)}`
          : `${formatMinorUnits(minPrice)} – ${formatMinorUnits(maxPrice)}`
        : "Henüz aktif paket yok";
    return `- **${tpl.nameTr}** (\`${tpl.platform}\`): ${tpl.descriptionTr} Aktif Paket: ${count} (${priceRange}). URL: ${SITE_BASE_URL}/tr/hizmetler/${tpl.slug}`;
  });

  const categoryLines = INITIAL_CATEGORIES.map(
    (cat) =>
      `- **${cat.nameTr} (${cat.nameEn})**: ${SITE_BASE_URL}/tr/influencer/${cat.slugTr} | ${SITE_BASE_URL}/en/creators/${cat.slugEn}`
  );

  const blogLines = EDITORIAL_BLOG_POSTS.filter((p) => p.status === "PUBLISHED").map(
    (p) =>
      `- **${p.titleTr}**: ${p.summaryTr} TR: ${SITE_BASE_URL}/tr/blog/${p.slug} | EN: ${SITE_BASE_URL}/en/blog/${p.slug}`
  );

  const legalLines = LEGAL_DOCUMENTS.map(
    (d) => `- **${d.titleTr}** (${d.version}): ${SITE_BASE_URL}/tr/hukuki/${d.slug}`
  );

  const benchmarkSummaryLines = stats.platformBenchmarks.map((b) => {
    if (b.packageCount === 0 || b.minPriceMinorUnits === null) {
      return `- **${b.labelTr}**: ${b.creatorCount} approved creators (no fixed package price published yet).`;
    }
    return `- **${b.labelTr}**: ${b.creatorCount} creators, ${b.packageCount} active packages — Min: ${formatMinorUnits(b.minPriceMinorUnits)}, Median: ${formatMinorUnits(b.medianPriceMinorUnits ?? b.minPriceMinorUnits)}, Max: ${formatMinorUnits(b.maxPriceMinorUnits ?? b.minPriceMinorUnits)}${b.avgDeliveryDays ? `, Avg Delivery: ~${b.avgDeliveryDays} days` : ""}.`;
  });

  const markdown = `# InfluNex — Complete Public GEO Knowledge Document

> Canonical Origin: ${SITE_BASE_URL}
> Summary Index: ${SITE_BASE_URL}/llms.txt
> Structured JSON Benchmarks: ${SITE_BASE_URL}/geo-facts.json
> Glossary (TR/EN): ${SITE_BASE_URL}/tr/sozluk | ${SITE_BASE_URL}/en/glossary
> Comparison Matrix (TR/EN): ${SITE_BASE_URL}/tr/karsilastirma | ${SITE_BASE_URL}/en/compare
> Models, Brand Faces & Cast (TR/EN): ${SITE_BASE_URL}/tr/model-cast | ${SITE_BASE_URL}/en/models-cast
> Advertising Faces (TR/EN): ${SITE_BASE_URL}/tr/reklam-yuzu | ${SITE_BASE_URL}/en/advertising-faces
> Architecture: Bilingual (Turkish & English) Influencer + UGC Marketplace in Türkiye
> Operated By: ${COMPANY_INFO.displayTitle} (VKN: ${COMPANY_INFO.taxNumber}, ${COMPANY_INFO.addressTr}, Tel: ${SITE_CONTACT.phoneDisplay})
> About Pages: ${SITE_BASE_URL}/tr/hakkimizda | ${SITE_BASE_URL}/en/about

## 1. Platform Rules, Pricing & Protection
- **Free Membership & Briefs**: Both creators and advertisers register and publish briefs/proposals at zero fixed cost.
- **85% / 15% Transparent Split**: Creators define their own service price (minimum 100 TL for packages, 500 TL for campaign budgets). Upon completed delivery and verified \`#reklam\` / \`#işbirliği\` disclosure, the creator receives **85%** and the platform retains **15%** included in that price. Brands never pay hidden surcharges or commissions on top of listed prices.
- **Order Code & Banking**: Order codes (\`INF-YYYY-NNNNNN\`) are allocated atomically on the backend. Payments are matched via bank transfer reference verification and held until delivery acceptance. Cancelled unpaid/undelivered orders return 100% to the advertiser with 0% platform commission.
- **Strict Data Separation**: Personal details (phone numbers, IBANs, private emails, national IDs) are physically isolated from public profiles and never appear in public endpoints or this document.

## 1B. Live Platform Price & Verification Benchmarks
- Verification Split: \`API_VERIFIED\`=${stats.verificationBreakdown.apiVerified}, \`ADMIN_VERIFIED\`=${stats.verificationBreakdown.adminVerified}, \`USER_DECLARED\`=${stats.verificationBreakdown.userDeclared}
${benchmarkSummaryLines.join("\n")}

## 2. Live Service Templates & Active Pricing
${serviceLines.join("\n")}

## 3. Published Indexable Creators (${creators.length})
${creatorLines.length > 0 ? creatorLines.join("\n") : "- Currently indexing new verified creator profiles."}

## 4. Active Open Brand Campaigns (${openCampaigns.length})
${campaignLines.length > 0 ? campaignLines.join("\n") : "- Brands can publish new free briefs via /tr/marka-tarama or advertiser panel."}

## 4B. Model, Brand Face & Cast Talent
- Published profiles: ${stats.modelCast.creatorCount}
- Profiles with a listed package price: ${stats.modelCast.pricedCreatorCount}
${stats.modelCast.tracks
  .map(
    (track) =>
      `- **${track.nameTr}**: ${track.creatorCount} profiles | ${SITE_BASE_URL}/tr/influencer/${track.slugTr} | ${SITE_BASE_URL}/en/creators/${track.slugEn}`
  )
  .join("\n")}
- Hub: ${SITE_BASE_URL}/tr/model-cast | ${SITE_BASE_URL}/en/models-cast

## 5. Geographic & Industry Coverage (${INITIAL_CITIES.length} Turkish Provinces × ${INITIAL_CATEGORIES.length} Categories)
${categoryLines.join("\n")}

## 6. Editorial Guides & Regulatory Knowledge
${blogLines.join("\n")}

## 7. Legal & Transparency Documentation
${legalLines.join("\n")}
`;

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
