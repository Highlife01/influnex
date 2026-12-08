import { NextResponse } from "next/server";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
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

interface SitemapUrlEntry {
  loc: string;
  lastmod: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: string;
}

function renderUrlSetXml(entries: SitemapUrlEntry[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (e) =>
        `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    ),
    "</urlset>",
  ].join("\n");
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ type: string }> }
) {
  const { type } = await context.params;
  const entries: SitemapUrlEntry[] = [];

  // Listing pages decide index/noindex from real Firestore profiles, so the
  // sitemap must count the same profiles. Counting the bundled sample catalogue
  // would advertise pages that tell crawlers not to index them.
  const liveCreators =
    type === "categories.xml" || type === "cities.xml"
      ? (await searchLiveCreators({ limit: 1000 })).items
      : [];

  if (type === "profiles-1.xml") {
    const approved = await getLiveIndexableCreatorProfiles();
    for (const c of approved) {
      if (c.status === "APPROVED" && c.qualityScore >= 70) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${c.username}`,
          lastmod: c.updatedAt,
          changefreq: "weekly",
          priority: "0.8",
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
      const total = liveCreators.filter((c) =>
        c.categorySlugs.includes(cat.slugTr)
      ).length;
      const gate = evaluateIndexQualityGate({
        path: `/tr/influencer/${cat.slugTr}`,
        approvedCreatorCount: total,
        activeServiceCount: total,
        uniqueDescriptionText: `${cat.descriptionTr} ${cat.seoDescriptionTr}`,
      });
      if (gate.includeInSitemap) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${cat.slugTr}`,
          lastmod: "2026-11-26T12:00:00.000Z",
          changefreq: "daily",
          priority: "0.8",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/creators/${cat.slugEn}`,
          lastmod: "2026-11-26T12:00:00.000Z",
          changefreq: "daily",
          priority: "0.7",
        });
      }
    }
  } else if (type === "cities.xml") {
    // 1. Türkiye 81 Province Master Hub
    entries.push({
      loc: `${SITE_BASE_URL}/tr/influencer/turkiye`,
      lastmod: "2026-11-26T12:00:00.000Z",
      changefreq: "daily",
      priority: "0.9",
    });
    entries.push({
      loc: `${SITE_BASE_URL}/en/creators/turkiye`,
      lastmod: "2026-11-26T12:00:00.000Z",
      changefreq: "daily",
      priority: "0.8",
    });

    // 2. All 81 Turkish Provinces + UGC City Hubs + Qualifying City x Category Combinations
    for (const city of INITIAL_CITIES) {
      const cityCreators = liveCreators.filter(
        (c) => c.citySlug === city.slug
      );
      const total = cityCreators.length;
      const gate = evaluateIndexQualityGate({
        path: `/tr/influencer/${city.slug}`,
        approvedCreatorCount: total,
        activeServiceCount: total,
        uniqueDescriptionText: `${city.descriptionTr} ${city.descriptionEn}`,
      });
      if (gate.includeInSitemap) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/influencer/${city.slug}`,
          lastmod: "2026-11-26T12:00:00.000Z",
          changefreq: "daily",
          priority: "0.8",
        });
        entries.push({
          loc: `${SITE_BASE_URL}/en/creators/${city.slug}`,
          lastmod: "2026-11-26T12:00:00.000Z",
          changefreq: "daily",
          priority: "0.7",
        });
      }

      const ugcTotal = cityCreators.filter((c) => c.offersUgc).length;
      const ugcGate = evaluateIndexQualityGate({
        path: `/tr/ugc/${city.slug}`,
        approvedCreatorCount: ugcTotal,
        activeServiceCount: ugcTotal,
        uniqueDescriptionText: `${city.nameTr} UGC içerik üreticileri. ${city.descriptionTr}`,
      });
      if (ugcGate.includeInSitemap) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/ugc/${city.slug}`,
          lastmod: "2026-11-26T12:00:00.000Z",
          changefreq: "daily",
          priority: "0.8",
        });
      }

      // City x Category programmatic combinations passing the Index Quality Gate (>= 3 approved creators)
      for (const cat of INITIAL_CATEGORIES) {
        const comboTotal = cityCreators.filter((c) =>
          c.categorySlugs.includes(cat.slugTr)
        ).length;
        const comboGate = evaluateIndexQualityGate({
          path: `/tr/influencer/${city.slug}/${cat.slugTr}`,
          approvedCreatorCount: comboTotal,
          activeServiceCount: comboTotal,
          uniqueDescriptionText: `${city.nameTr} ${cat.nameTr} influencer ve UGC içerik üreticileri. ${city.descriptionTr}`,
        });
        if (comboGate.includeInSitemap) {
          entries.push({
            loc: `${SITE_BASE_URL}/tr/influencer/${city.slug}/${cat.slugTr}`,
            lastmod: "2026-11-26T12:00:00.000Z",
            changefreq: "daily",
            priority: "0.8",
          });
        }
      }
    }
  } else if (type === "services.xml") {
    for (const srv of SERVICE_TEMPLATES) {
      const activeServices = await getLiveServicesByTypeSlug(srv.slug);
      if (activeServices.length > 0) {
        entries.push({
          loc: `${SITE_BASE_URL}/tr/hizmetler/${srv.slug}`,
          lastmod: "2026-11-24T12:00:00.000Z",
          changefreq: "weekly",
          priority: "0.7",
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
      }
    }
  } else if (type === "pages.xml") {
    const corePaths = [
      { path: "/tr", priority: "1.0" },
      { path: "/en", priority: "0.9" },
      { path: "/tr/influencer", priority: "0.9" },
      { path: "/en/creators", priority: "0.9" },
      { path: "/tr/ugc", priority: "0.8" },
      { path: "/en/ugc-creators", priority: "0.8" },
      { path: "/tr/kampanyalar", priority: "0.8" },
      { path: "/en/campaigns", priority: "0.8" },
      { path: "/tr/nasil-calisir", priority: "0.8" },
      { path: "/en/how-it-works", priority: "0.8" },
      { path: "/tr/marka-tarama", priority: "0.8" },
      { path: "/en/brand-scan", priority: "0.7" },
      { path: "/tr/influencer-reklam-fiyatlari", priority: "0.8" },
      { path: "/tr/blog", priority: "0.7" },
    ];
    for (const p of corePaths) {
      entries.push({
        loc: `${SITE_BASE_URL}${p.path}`,
        lastmod: "2026-11-25T00:00:00.000Z",
        changefreq: "daily",
        priority: p.priority,
      });
    }
  } else {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(renderUrlSetXml(entries), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
