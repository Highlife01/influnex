import { NextResponse } from "next/server";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import { getLiveIndexableCreatorProfiles } from "@/lib/data/liveStore";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

function latestIsoDate(dates: Array<string | undefined>, fallback: string): string {
  let best = fallback;
  let bestTime = Date.parse(fallback) || 0;
  for (const raw of dates) {
    if (!raw) continue;
    const t = Date.parse(raw);
    if (Number.isFinite(t) && t > bestTime) {
      bestTime = t;
      best = new Date(t).toISOString();
    }
  }
  return best;
}

export async function GET() {
  const baselineDate = "2026-12-09T00:00:00.000Z";
  const profiles = await getLiveIndexableCreatorProfiles();
  const latestProfileDate = latestIsoDate(
    profiles.map((p) => p.updatedAt),
    baselineDate
  );
  const latestBlogDate = latestIsoDate(
    EDITORIAL_BLOG_POSTS.map((p) => p.updatedAt),
    baselineDate
  );

  const latestOverallDate = latestIsoDate(
    [latestProfileDate, latestBlogDate],
    "2026-12-16T00:00:00.000Z"
  );

  const subSitemaps = [
    { file: "profiles-1.xml", lastmod: latestProfileDate },
    { file: "categories.xml", lastmod: latestProfileDate },
    { file: "cities.xml", lastmod: latestProfileDate },
    { file: "services.xml", lastmod: latestProfileDate },
    { file: "blog.xml", lastmod: latestBlogDate },
    { file: "pages.xml", lastmod: latestOverallDate },
  ] as const;

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...subSitemaps.map(
      (s) =>
        `  <sitemap>\n    <loc>${SITE_BASE_URL}/sitemaps/${s.file}</loc>\n    <lastmod>${s.lastmod}</lastmod>\n  </sitemap>`
    ),
    "</sitemapindex>",
  ].join("\n");

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
