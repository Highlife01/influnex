import { NextResponse } from "next/server";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export async function GET() {
  const allowAiSearchBots = process.env.ALLOW_AI_SEARCH_BOTS !== "false";
  const allowAiTrainingBots = process.env.ALLOW_AI_TRAINING_BOTS === "true";

  const protectedPaths = [
    "Disallow: /api/",
    "Disallow: /tr/admin",
    "Disallow: /en/admin",
    "Disallow: /tr/panel",
    "Disallow: /en/panel",
    "Disallow: /tr/giris",
    "Disallow: /en/giris",
    "Disallow: /tr/kayit",
    "Disallow: /en/kayit",
    "Disallow: /tr/reklamveren/",
    "Disallow: /en/reklamveren/",
    "Disallow: /tr/yayinci/",
    "Disallow: /en/yayinci/",
    "Disallow: /tr/yonetim",
    "Disallow: /en/yonetim",
  ];

  const lines: string[] = [
    "# InfluNex Dynamic Robots.txt — Search & Generative Engine Policy",
    "User-agent: *",
    "Allow: /",
    "Allow: /sitemap.xml",
    "Allow: /sitemaps/",
    "Allow: /llms.txt",
    "Allow: /llms-full.txt",
    "Allow: /rss.xml",
    "Allow: /geo-facts.json",
    "Allow: /og/",
    "Allow: /.well-known/",
    ...protectedPaths,
    "",
    "# Google & Microsoft Bing Explicit Crawlers",
    "User-agent: Googlebot",
    "User-agent: Googlebot-Image",
    "User-agent: Googlebot-Video",
    "User-agent: Bingbot",
    "Allow: /",
    "Allow: /sitemap.xml",
    "Allow: /sitemaps/",
    "Allow: /llms.txt",
    "Allow: /llms-full.txt",
    "Allow: /rss.xml",
    "Allow: /geo-facts.json",
    "Allow: /og/",
    "Allow: /.well-known/",
    ...protectedPaths,
    "",
    "# Generative Search & Citation Engines (ChatGPT Search, Perplexity, Claude Search, Applebot)",
    "User-agent: OAI-SearchBot",
    "User-agent: ChatGPT-User",
    "User-agent: PerplexityBot",
    "User-agent: Claude-SearchBot",
    "User-agent: Claude-User",
    "User-agent: Applebot",
    allowAiSearchBots ? "Allow: /" : "Disallow: /",
    ...(allowAiSearchBots
      ? ["Allow: /llms.txt", "Allow: /llms-full.txt", "Allow: /sitemap.xml", ...protectedPaths]
      : []),
    "",
    "# Foundation Model Training Crawlers (Configured Separately from Live Search Engines)",
    "User-agent: GPTBot",
    "User-agent: Google-Extended",
    "User-agent: ClaudeBot",
    "User-agent: CCBot",
    "User-agent: Applebot-Extended",
    "User-agent: Bytespider",
    allowAiTrainingBots ? "Allow: /" : "Disallow: /",
    "",
    `Sitemap: ${SITE_BASE_URL}/sitemap.xml`,
    `# GEO Knowledge Base: ${SITE_BASE_URL}/llms.txt`,
    `# GEO Full Index: ${SITE_BASE_URL}/llms-full.txt`,
    `# GEO Machine Facts: ${SITE_BASE_URL}/geo-facts.json`,
    `# RSS Feed: ${SITE_BASE_URL}/rss.xml`,
    `# AI Agent Discovery: ${SITE_BASE_URL}/.well-known/agent.json`,
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}
