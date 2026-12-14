import { NextResponse } from "next/server";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import {
  getLiveIndexableCreatorProfiles,
  getLiveOpenCampaigns,
} from "@/lib/data/liveStore";
import { formatMinorUnits } from "@/lib/finance/commission";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc822(dateInput: string): string {
  const ms = Date.parse(dateInput);
  return new Date(Number.isFinite(ms) ? ms : Date.UTC(2026, 11, 9)).toUTCString();
}

interface RssFeedItem {
  title: string;
  link: string;
  guid: string;
  description: string;
  pubDate: string;
  category: string;
}

export async function GET() {
  const [creators, campaigns] = await Promise.all([
    getLiveIndexableCreatorProfiles(),
    getLiveOpenCampaigns({ includeSeedFallback: false }),
  ]);

  const items: RssFeedItem[] = [];

  for (const post of EDITORIAL_BLOG_POSTS.filter(
    (p) => p.status === "PUBLISHED" && p.indexable
  )) {
    const link = `${SITE_BASE_URL}/tr/blog/${post.slug}`;
    items.push({
      title: post.titleTr,
      link,
      guid: link,
      description: post.summaryTr,
      pubDate: toRfc822(post.updatedAt || post.publishedAt),
      category: "Rehber",
    });
  }

  for (const creator of creators.slice(0, 25)) {
    const link = `${SITE_BASE_URL}/tr/influencer/${creator.username}`;
    const priceLabel =
      creator.startingPriceMinorUnits > 0
        ? ` — Başlangıç ${formatMinorUnits(creator.startingPriceMinorUnits)}`
        : "";
    items.push({
      title: `${creator.displayName} (@${creator.username}) — ${creator.cityNameTr} Influencer Profili`,
      link,
      guid: `${link}#${creator.updatedAt.slice(0, 10)}`,
      description: `${creator.headlineTr}${priceLabel}`,
      pubDate: toRfc822(creator.updatedAt),
      category: creator.primaryPlatform,
    });
  }

  for (const cmp of campaigns.slice(0, 15)) {
    const link = `${SITE_BASE_URL}/tr/kampanyalar#${encodeURIComponent(cmp.id)}`;
    items.push({
      title: `Açık Kampanya: ${cmp.title} (${cmp.brandName})`,
      link,
      guid: link,
      description: `${cmp.campaignType} • Bütçe: ${formatMinorUnits(cmp.budgetMinorUnits, cmp.currency)} • Platformlar: ${cmp.requestedPlatforms.join(", ")}`,
      pubDate: toRfc822(cmp.createdAt),
      category: "Kampanya",
    });
  }

  items.sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate));

  const lastBuildDate =
    items[0]?.pubDate ?? new Date(Date.UTC(2026, 11, 9)).toUTCString();

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>InfluNex — Influencer, UGC &amp; Marka Kampanyaları Akışı</title>",
    `    <link>${SITE_BASE_URL}/tr</link>`,
    `    <atom:link href="${SITE_BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />`,
    "    <description>Türkiye'nin 81 ilinden onaylı influencer profilleri, açık marka kampanyaları ve sektör rehberleri.</description>",
    "    <language>tr-TR</language>",
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    ...items.slice(0, 50).map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>
      <description>${escapeXml(item.description)}</description>
      <category>${escapeXml(item.category)}</category>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
    </item>`
    ),
    "  </channel>",
    "</rss>",
  ].join("\n");

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
