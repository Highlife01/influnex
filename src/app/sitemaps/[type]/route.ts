import { NextResponse } from "next/server";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  PLATFORM_LABELS,
  SERVICE_TEMPLATES,
} from "@/lib/data/catalog";
import {
  getLiveIndexableCreatorProfiles,
  getLiveServicesByTypeSlug,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import { evaluateIndexQualityGate } from "@/lib/seo/qualityGate";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

const DEFAULT_LASTMOD = "2026-12-09T00:00:00.000Z";

interface SitemapUrlEntry {
  loc: string;
  lastmod: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: string;
  image?: {
    loc: string;
    title: string;
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function latestTimestamp(items: Array<{ updatedAt?: string }>): string {
  let maxTime = Date.parse(DEFAULT_LASTMOD);
  let iso = DEFAULT_LASTMOD;
  for (const item of items) {
    if (!item.updatedAt) continue;
    const t = Date.parse(item.updatedAt);
    if (Number.isFinite(t) && t > maxTime) {
      maxTime = t;
      iso = new Date(t).toISOString();
    }
  }
  return iso;
}

function resolvePublicImageUrl(avatarUrl?: string): string | undefined {
  if (!avatarUrl || avatarUrl.startsWith("data:")) return undefined;
  if (avatarUrl.startsWith("https://")) return avatarUrl;
  if (avatarUrl.startsWith("/")) return `${SITE_BASE_URL}${avatarUrl}`;
  return undefined;
}

function renderUrlSetXml(
  entries: SitemapUrlEntry[],
  withImages: boolean = false
): string {
  const imageNs = withImages
    ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
    : "";
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${imageNs}>`,
    ...entries.map((e) => {
      const imageBlock = e.image
        ? `\n    <image:image>\n      <image:loc>${escapeXml(e.image.loc)}</image:loc>\n      <image:title>${escapeXml(e.image.title)}</image:title>\n    </image:image>`
        : "";
      return `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>${imageBlock}\n  </url>`;
    }),
    "</urlset>",
  ].join("\n");
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ type: string }> }
) {
  const { type } = await context.params;
  const entries: SitemapUrlEntry[] = [];
  let includeImageNs = false;

  // Listing pages decide index/noindex from real Firestore profiles, so the
  // sitemap must count the same profiles.
  const liveCreators =
    type === "categories.xml" || type === "cities.xml" || type === "pages.xml"
      ? (await searchLiveCreators({ limit: 1000 })).items
      : [];

  if (type === "profiles-1.xml") {
    includeImageNs = true;
    const approved = await getLiveIndexableCreatorProfiles();
    for (const c of approved) {
      if (c.status === "APPROVED" && c.qualityScore >= 70) {
        const publicImg = resolvePublicImageUrl(c.avatarUrl);
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${c.username}`,
          lastmod: c.updatedAt,
          changefreq: "weekly",
          priority: "0.8",
          ...(publicImg
            ? {
                image: {
                  loc: publicImg,
                  title: `${c.displayName} (@${c.username}) — InfluNex`,
                },
              }
            : {}),
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/creators/${c.username}`,
          lastmod: c.updatedAt,
          changefreq: "weekly",
          priority: "0.7",
        });
      }
    }
  } else if (type === "categories.xml") {
    for (const cat of INITIAL_CATEGORIES) {
      const catCreators = liveCreators.filter((c) =>
        c.categorySlugs.includes(cat.slugTr)
      );
      const total = catCreators.length;
      const gate = evaluateIndexQualityGate({
        path: `/tr/influencer/${cat.slugTr}`,
        approvedCreatorCount: total,
        activeServiceCount: total,
        uniqueDescriptionText: `${cat.descriptionTr} ${cat.seoDescriptionTr}`,
      });
      if (gate.includeInSitemap) {
        const lastmod = latestTimestamp(catCreators);
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${cat.slugTr}`,
          lastmod,
          changefreq: "daily",
          priority: "0.8",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/creators/${cat.slugEn}`,
          lastmod,
          changefreq: "daily",
          priority: "0.7",
        });
      }
    }
  } else if (type === "cities.xml") {
    const hubLastmod = latestTimestamp(liveCreators);
    // 1. Türkiye 81 Province Master Hub
    entries.push({
      loc: `${SITE_BASE_URL}/tr/influencer/turkiye`,
      lastmod: hubLastmod,
      changefreq: "daily",
      priority: "0.9",
    });
    entries.push({
      loc: `${SITE_BASE_URL}/en/creators/turkiye`,
      lastmod: hubLastmod,
      changefreq: "daily",
      priority: "0.8",
    });

    // 2. All 81 Turkish Provinces + UGC City Hubs + Qualifying City x Category Combinations
    for (const city of INITIAL_CITIES) {
      const cityCreators = liveCreators.filter(
        (c) => c.citySlug === city.slug
      );
      const total = cityCreators.length;
      const cityLastmod = latestTimestamp(cityCreators);
      const gate = evaluateIndexQualityGate({
        path: `/tr/influencer/${city.slug}`,
        approvedCreatorCount: total,
        activeServiceCount: total,
        uniqueDescriptionText: `${city.descriptionTr} ${city.descriptionEn}`,
      });
      if (gate.includeInSitemap) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${city.slug}`,
          lastmod: cityLastmod,
          changefreq: "daily",
          priority: "0.8",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/creators/${city.slug}`,
          lastmod: cityLastmod,
          changefreq: "daily",
          priority: "0.7",
        });
      }

      const ugcCreators = cityCreators.filter((c) => c.offersUgc);
      const ugcTotal = ugcCreators.length;
      const ugcGate = evaluateIndexQualityGate({
        path: `/tr/ugc/${city.slug}`,
        approvedCreatorCount: ugcTotal,
        activeServiceCount: ugcTotal,
        uniqueDescriptionText: `${city.nameTr} UGC içerik üreticileri. ${city.descriptionTr}`,
      });
      if (ugcGate.includeInSitemap) {
        const ugcLastmod = latestTimestamp(ugcCreators);
        entries.push({
          loc: `${SITE_BASE_URL}/tr/ugc/${city.slug}`,
          lastmod: ugcLastmod,
          changefreq: "daily",
          priority: "0.8",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/ugc-creators/${city.slug}`,
          lastmod: ugcLastmod,
          changefreq: "daily",
          priority: "0.7",
        });
      }

      // City x Category programmatic combinations passing the Index Quality Gate (>= 3 approved creators)
      for (const cat of INITIAL_CATEGORIES) {
        const comboCreators = cityCreators.filter((c) =>
          c.categorySlugs.includes(cat.slugTr)
        );
        const comboTotal = comboCreators.length;
        const comboGate = evaluateIndexQualityGate({
          path: `/tr/influencer/${city.slug}/${cat.slugTr}`,
          approvedCreatorCount: comboTotal,
          activeServiceCount: comboTotal,
          uniqueDescriptionText: `${city.nameTr} ${cat.nameTr} influencer ve UGC içerik üreticileri. ${city.descriptionTr}`,
        });
        if (comboGate.includeInSitemap) {
          const comboLastmod = latestTimestamp(comboCreators);
          entries.push({
            loc: `${SITE_BASE_URL}/tr/influencer/${city.slug}/${cat.slugTr}`,
            lastmod: comboLastmod,
            changefreq: "daily",
            priority: "0.8",
          });
          entries.push({
            loc: `${SITE_BASE_URL}/en/creators/${city.slug}/${cat.slugEn}`,
            lastmod: comboLastmod,
            changefreq: "daily",
            priority: "0.7",
          });
        }
      }
    }
  } else if (type === "services.xml") {
    for (const srv of SERVICE_TEMPLATES) {
      const activeServices = await getLiveServicesByTypeSlug(srv.slug);
      if (activeServices.length > 0) {
        const lastmod = latestTimestamp(activeServices);
        entries.push({
          loc: `${SITE_BASE_URL}/tr/hizmetler/${srv.slug}`,
          lastmod,
          changefreq: "weekly",
          priority: "0.7",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/hizmetler/${srv.slugEn}`,
          lastmod,
          changefreq: "weekly",
          priority: "0.6",
        });
      }
    }
  } else if (type === "blog.xml") {
    for (const post of EDITORIAL_BLOG_POSTS) {
      if (post.status === "PUBLISHED" && post.indexable) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/blog/${post.slug}`,
          lastmod: post.updatedAt,
          changefreq: "monthly",
          priority: "0.7",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/blog/${post.slug}`,
          lastmod: post.updatedAt,
          changefreq: "monthly",
          priority: "0.6",
        });
      }
    }
  } else if (type === "pages.xml") {
    const pagesLastmod = latestTimestamp(liveCreators);
    const corePaths = [
      { path: "/tr", priority: "1.0" },
      { path: "/en", priority: "0.9" },
      { path: "/tr/influencer", priority: "0.9" },
      { path: "/en/creators", priority: "0.9" },
      { path: "/tr/ugc", priority: "0.8" },
      { path: "/en/ugc-creators", priority: "0.8" },
      { path: "/tr/model-cast", priority: "0.8" },
      { path: "/en/models-cast", priority: "0.8" },
      { path: "/tr/reklam-yuzu", priority: "0.8" },
      { path: "/en/advertising-faces", priority: "0.8" },
      { path: "/tr/kampanyalar", priority: "0.8" },
      { path: "/en/campaigns", priority: "0.8" },
      { path: "/tr/nasil-calisir", priority: "0.8" },
      { path: "/en/how-it-works", priority: "0.8" },
      { path: "/tr/hakkimizda", priority: "0.7" },
      { path: "/en/about", priority: "0.7" },
      { path: "/tr/marka-tarama", priority: "0.8" },
      { path: "/en/brand-scan", priority: "0.7" },
      { path: "/tr/influencer-reklam-fiyatlari", priority: "0.8" },
      { path: "/en/influencer-reklam-fiyatlari", priority: "0.7" },
      { path: "/tr/karsilastirma", priority: "0.8" },
      { path: "/en/compare", priority: "0.7" },
      { path: "/tr/sozluk", priority: "0.8" },
      { path: "/en/glossary", priority: "0.7" },
      { path: "/tr/blog", priority: "0.7" },
      { path: "/en/blog", priority: "0.7" },
    ];
    for (const p of corePaths) {
      entries.push({
        loc: `${SITE_BASE_URL}${p.path}`,
        lastmod: pagesLastmod,
        changefreq: "daily",
        priority: p.priority,
      });
    }
    for (const [platformKey, label] of Object.entries(PLATFORM_LABELS)) {
      const platformCreators = liveCreators.filter(
        (c) =>
          c.primaryPlatform === platformKey ||
          c.platforms.includes(platformKey as (typeof c.platforms)[number])
      );
      const platformGate = evaluateIndexQualityGate({
        path: `/tr/influencer/${label.slug}`,
        approvedCreatorCount: platformCreators.length,
        activeServiceCount: platformCreators.length,
        uniqueDescriptionText: `${label.nameTr} platformunda onaylı influencer ve UGC içerik üreticileri listesi, şeffaf reklam fiyatları, teslimat süreleri ve doğrudan marka iş birliği seçenekleri.`,
      });
      if (platformGate.includeInSitemap) {
        const platLastmod = latestTimestamp(platformCreators);
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${label.slug}`,
          lastmod: platLastmod,
          changefreq: "daily",
          priority: "0.8",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/creators/${label.slug}`,
          lastmod: platLastmod,
          changefreq: "daily",
          priority: "0.7",
        });
      }
    }
  } else {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(renderUrlSetXml(entries, includeImageNs), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
