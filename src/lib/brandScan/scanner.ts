/**
 * INFLUNEX BRAND SCAN — free, signup-less website scanner for advertisers.
 *
 * - Fetches ONLY the public homepage of a brand website (SSRF-hardened: HTTPS only,
 *   public IPs only, DNS re-check on every redirect hop, 3 hops max, size & time limits).
 * - Respects robots.txt (a site-wide `Disallow: /` for `*` or `InfluNexBot` aborts the scan).
 * - Never stores or returns emails/phone numbers from the scanned site.
 * - Output clearly separates (1) what was found on the site, (2) rule-based suggestions,
 *   (3) real marketplace data (never invented creators or prices).
 */

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  generateAiCampaignDraft,
  parseNaturalLanguageSearchIntent,
  type CampaignDraftGenerationResult,
} from "../ai/recommendationEngine";
import { INITIAL_CATEGORIES } from "../data/catalog";
import { sanitizeForAiPrompt, validateExternalBrandUrl } from "../security/ssrfGuard";

export const BRAND_SCAN_USER_AGENT =
  "InfluNexBot/1.0 (+https://www.influnex.com.tr/tr/marka-tarama)";

const MAX_BYTES = 350_000;
const FETCH_TIMEOUT_MS = 9_000;
const MAX_REDIRECTS = 3;

export type BrandScanErrorCode =
  | "INVALID_URL"
  | "URL_BLOCKED"
  | "ROBOTS_DISALLOWED"
  | "FETCH_FAILED"
  | "NOT_HTML"
  | "TOO_MANY_REDIRECTS";

export class BrandScanError extends Error {
  constructor(
    public readonly code: BrandScanErrorCode,
    message: string
  ) {
    super(message);
    this.name = "BrandScanError";
  }
}

// ---------------------------------------------------------------------------
// IP safety
// ---------------------------------------------------------------------------

export function isPrivateOrReservedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const parts = ip.split(".").map(Number);
    const [a = 0, b = 0] = parts;
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (version === 6) {
    const low = ip.toLowerCase();
    if (low === "::1" || low === "::") return true;
    if (low.startsWith("fc") || low.startsWith("fd")) return true; // unique local
    if (low.startsWith("fe8") || low.startsWith("fe9") || low.startsWith("fea") || low.startsWith("feb")) return true; // link local
    const mapped = low.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped?.[1]) return isPrivateOrReservedIp(mapped[1]);
    return false;
  }
  return true; // not a valid IP -> treat as unsafe
}

async function assertPublicHost(hostname: string): Promise<void> {
  if (isIP(hostname)) {
    throw new BrandScanError("URL_BLOCKED", "IP adresi ile tarama yapılamaz.");
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(hostname, { all: true });
  } catch {
    throw new BrandScanError("FETCH_FAILED", "Alan adı çözümlenemedi.");
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateOrReservedIp(a.address))) {
    throw new BrandScanError("URL_BLOCKED", "Bu adres taranamaz.");
  }
}

// ---------------------------------------------------------------------------
// Safe fetch
// ---------------------------------------------------------------------------

/** Decodes by Content-Type / <meta charset> (e.g. windows-1254 Turkish sites), UTF-8 by default. */
export function decodeBody(buf: Buffer, contentType: string): string {
  const fromHeader = contentType.match(/charset=([\w-]+)/i)?.[1];
  let charset = fromHeader?.toLowerCase();
  if (!charset) {
    const head = buf.subarray(0, 4096).toString("latin1");
    charset = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1]?.toLowerCase();
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(buf);
  } catch {
    return buf.toString("utf-8");
  }
}

async function safeFetchText(
  startUrl: string,
  accept: string
): Promise<{ finalUrl: string; status: number; contentType: string; body: string }> {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const check = validateExternalBrandUrl(current);
    if (!check.valid || !check.normalizedUrl) {
      throw new BrandScanError("URL_BLOCKED", "Bu adres taranamaz.");
    }
    await assertPublicHost(new URL(check.normalizedUrl).hostname);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(check.normalizedUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": BRAND_SCAN_USER_AGENT,
          Accept: accept,
          "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.7",
        },
      });
    } catch {
      throw new BrandScanError("FETCH_FAILED", "Siteye ulaşılamadı.");
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new BrandScanError("FETCH_FAILED", "Geçersiz yönlendirme.");
      current = new URL(location, check.normalizedUrl).toString();
      continue;
    }

    const contentType = res.headers.get("content-type") || "";
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      while (total < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value);
        total += value.byteLength;
      }
      reader.cancel().catch(() => undefined);
    }
    const body = decodeBody(Buffer.concat(chunks.map((c) => Buffer.from(c))), contentType);
    return { finalUrl: check.normalizedUrl, status: res.status, contentType, body };
  }
  throw new BrandScanError("TOO_MANY_REDIRECTS", "Çok fazla yönlendirme.");
}

// ---------------------------------------------------------------------------
// robots.txt
// ---------------------------------------------------------------------------

export function isRootDisallowedByRobots(robotsTxt: string): boolean {
  const lines = robotsTxt.split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim());
  let applies = false;
  let groupHasAgent = false;
  for (const line of lines) {
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!groupHasAgent) applies = false;
      groupHasAgent = true;
      const agent = value.toLowerCase();
      if (agent === "*" || agent.includes("influnexbot")) applies = true;
    } else {
      groupHasAgent = false;
      if (applies && key === "disallow" && value === "/") return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// HTML analysis (pure, offline-testable)
// ---------------------------------------------------------------------------

export interface BrandScanFindings {
  url: string;
  host: string;
  title: string;
  description: string;
  siteName: string;
  language: string;
  headings: string[];
  social: {
    instagram?: string;
    tiktok?: string;
    youtube?: string;
    facebook?: string;
    x?: string;
  };
  hasReviewMarkup: boolean;
  hasProductMarkup: boolean;
  looksLikeEcommerce: boolean;
  keywordsText: string;
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)));
}

function stripTags(input: string): string {
  return decodeEntities(input.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function metaContent(html: string, attr: "name" | "property", key: string): string {
  const re1 = new RegExp(
    `<meta[^>]+${attr}=["']${key}["'][^>]*content=["']([^"']*)["']`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]*${attr}=["']${key}["']`,
    "i"
  );
  const m = html.match(re1) || html.match(re2);
  return m?.[1] ? decodeEntities(m[1]).trim() : "";
}

const SOCIAL_RESERVED = new Set([
  "p", "reel", "reels", "explore", "accounts", "stories", "share", "sharer", "sharer.php",
  "intent", "home", "watch", "embed", "tr", "plugins", "dialog", "login",
]);

function firstSocialHandle(html: string, re: RegExp, prefix = "@"): string | undefined {
  for (const m of html.matchAll(re)) {
    const raw = (m[1] || "").replace(/[/?#].*$/, "").trim();
    if (raw.length < 2 || SOCIAL_RESERVED.has(raw.toLowerCase())) continue;
    return `${prefix}${raw.replace(/^@/, "")}`;
  }
  return undefined;
}

export function analyzeBrandHtml(html: string, finalUrl: string): BrandScanFindings {
  const parsedUrl = new URL(finalUrl);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1] ? stripTags(titleMatch[1]).slice(0, 160) : "";
  const description = (
    metaContent(html, "name", "description") ||
    metaContent(html, "property", "og:description")
  ).slice(0, 320);
  const siteName =
    metaContent(html, "property", "og:site_name") ||
    title.split(/[|\-–—•]/)[0]?.trim() ||
    parsedUrl.hostname.replace(/^www\./, "");

  const langMatch = html.match(/<html[^>]*\blang=["']([a-zA-Z-]{2,10})["']/i);
  const language = langMatch?.[1]?.toLowerCase() || "";

  const headings: string[] = [];
  for (const m of html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)) {
    const text = stripTags(m[1] || "");
    if (text.length >= 3 && text.length <= 140 && !headings.includes(text)) {
      headings.push(text);
    }
    if (headings.length >= 6) break;
  }

  const social: BrandScanFindings["social"] = {};
  const ig = firstSocialHandle(html, /instagram\.com\/([a-zA-Z0-9._]{2,40})/gi);
  if (ig) social.instagram = ig;
  const tt = firstSocialHandle(html, /tiktok\.com\/@([a-zA-Z0-9._]{2,40})/gi);
  if (tt) social.tiktok = tt;
  const yt = firstSocialHandle(html, /youtube\.com\/(?:@|c\/|user\/)([a-zA-Z0-9._-]{2,50})/gi);
  if (yt) social.youtube = yt;
  const fb = firstSocialHandle(html, /facebook\.com\/([a-zA-Z0-9.]{2,50})/gi, "");
  if (fb) social.facebook = fb;
  const x = firstSocialHandle(html, /(?:twitter|x)\.com\/([a-zA-Z0-9_]{2,40})/gi);
  if (x) social.x = x;

  const lowerHtml = html.toLowerCase();
  const hasReviewMarkup =
    lowerHtml.includes('"aggregaterating"') ||
    lowerHtml.includes('"@type":"review"') ||
    lowerHtml.includes("itemprop=\"ratingvalue\"") ||
    /yorum|değerlendirme|reviews?/i.test(stripTags(html).slice(0, 20_000));
  const hasProductMarkup =
    lowerHtml.includes('"@type":"product"') ||
    lowerHtml.includes('"@type": "product"') ||
    lowerHtml.includes("og:type\" content=\"product");
  const looksLikeEcommerce =
    hasProductMarkup ||
    /sepete ekle|add to cart|sepet|checkout|ödeme/i.test(lowerHtml) ||
    lowerHtml.includes("cdn.shopify.com") ||
    lowerHtml.includes("ticimax") ||
    lowerHtml.includes("ideasoft") ||
    lowerHtml.includes("ikas");

  const keywordsText = sanitizeForAiPrompt(
    [title, description, ...headings].filter(Boolean).join(" . "),
    700
  );

  return {
    url: finalUrl,
    host: parsedUrl.hostname.replace(/^www\./, ""),
    title,
    description,
    siteName: siteName.slice(0, 80),
    language,
    headings,
    social,
    hasReviewMarkup,
    hasProductMarkup,
    looksLikeEcommerce,
    keywordsText,
  };
}

// ---------------------------------------------------------------------------
// Suggestions (rule-based, clearly labelled)
// ---------------------------------------------------------------------------

export interface BrandScanSuggestions {
  detectedCategorySlug: string | null;
  detectedCategoryName: string | null;
  contentGaps: string[];
  campaignIdeas: string[];
}

const CATEGORY_IDEAS: Record<string, string[]> = {
  kozmetik: [
    "Gün içi cilt bakım rutini içinde ürünün yer aldığı 30–45 sn \"önce/sonra\" Reels",
    "Kutu açılışı (unboxing) + ilk izlenim UGC videosu",
    "Yeni başlayanlar için 3 adımlı bakım rehberi TikTok serisi",
  ],
  guzellik: [
    "Haftalık bakım rutini içinde ürün deneyimi Reels",
    "Kutu açılışı ve doku/koku incelemesi UGC videosu",
    "Gerçek kullanıcı yorumlarını öne çıkaran dikey video serisi",
  ],
  "yemek-ve-gastronomi": [
    "Ürünle hazırlanan 60 sn pratik tarif videosu",
    "Fit/sağlıklı öğün planı içinde ürün entegrasyonu",
    "Tadım ve kutu açılışı UGC videosu",
  ],
  "e-ticaret": [
    "Sipariş açılışı (unboxing) + gerçek kullanım UGC reklam videosu",
    "Ürün karşılaştırma / \"neden bunu seçtim\" Reels",
    "Reklamlarda yeniden kullanılabilir 15–30 sn UGC kreatif seti",
  ],
  teknoloji: [
    "Gerçek kullanım testi ve artı/eksi inceleme videosu",
    "Mutfakta/evde günlük kullanım senaryosu Reels",
    "Kutu açılışı ve ilk kurulum UGC videosu",
  ],
};

const DEFAULT_IDEAS = [
  "Ürünün gerçek kullanım anını gösteren 30–60 sn dikey UGC videosu",
  "Kutu açılışı (unboxing) ve ilk izlenim Reels",
  "Gerçek kullanıcı deneyimine dayalı kısa TikTok serisi",
];

export function buildSuggestions(findings: BrandScanFindings): BrandScanSuggestions {
  const intent = parseNaturalLanguageSearchIntent(findings.keywordsText || findings.siteName);
  const slug = intent.detectedCategorySlug ?? (findings.looksLikeEcommerce ? "e-ticaret" : null);
  const catName =
    (slug && INITIAL_CATEGORIES.find((c) => c.slugTr === slug)?.nameTr) || null;

  const gaps: string[] = [];
  if (!findings.social.instagram && !findings.social.tiktok) {
    gaps.push("Sitenizde Instagram veya TikTok hesabı bağlantısı bulunamadı; influencer içerikleri için hedef hesap net değil.");
  }
  if (!findings.hasReviewMarkup) {
    gaps.push("Ana sayfada müşteri yorumu / puan bilgisi görünmüyor; UGC videoları sosyal kanıt eksiğini kapatabilir.");
  }
  if (findings.looksLikeEcommerce && !findings.social.youtube) {
    gaps.push("Ürün tanıtım/inceleme videosu için YouTube kanalı bağlantısı bulunamadı.");
  }
  if (!findings.description) {
    gaps.push("Sayfa açıklaması (meta description) bulunamadı; brief hazırlamak için ürün tanımını elle yazmanız gerekebilir.");
  }
  if (gaps.length === 0) {
    gaps.push("Belirgin bir içerik boşluğu tespit edilmedi; bütçeye göre kreatif çeşitliliği artırabilirsiniz.");
  }

  const ideas = (slug && CATEGORY_IDEAS[slug]) || DEFAULT_IDEAS;
  return {
    detectedCategorySlug: slug,
    detectedCategoryName: catName,
    contentGaps: gaps,
    campaignIdeas: ideas.slice(0, 3),
  };
}

// ---------------------------------------------------------------------------
// Marketplace data (real profiles only)
// ---------------------------------------------------------------------------

export interface MatchedCreatorPublic {
  username: string;
  displayName: string;
  cityNameTr: string;
  platforms: string[];
  totalFollowers: number;
  averageEngagementRate: number;
  startingPriceMinorUnits: number;
  metricVerificationSource: string;
  profilePath: string;
}

export interface BrandScanMarketplaceData {
  matchedCreatorCount: number;
  creators: MatchedCreatorPublic[];
  priceRangeMinorUnits: { min: number; median: number; max: number } | null;
  note: string;
}

export function summarizeMarketplace(
  creators: MatchedCreatorPublic[],
  total: number
): BrandScanMarketplaceData {
  if (creators.length === 0) {
    return {
      matchedCreatorCount: 0,
      creators: [],
      priceRangeMinorUnits: null,
      note: "Bu kategoride henüz yeterli onaylı profil yok. Ücretsiz kampanya açarak üreticilerin size teklif vermesini sağlayabilirsiniz.",
    };
  }
  const prices = creators
    .map((c) => c.startingPriceMinorUnits)
    .filter((price) => price > 0)
    .sort((a, b) => a - b);
  if (prices.length === 0) {
    return {
      matchedCreatorCount: total,
      creators,
      priceRangeMinorUnits: null,
      note: "Bu profiller henüz paket fiyatı eklemedi. Ücretsiz kampanya açarak üreticilerin size fiyat teklifi vermesini sağlayabilirsiniz.",
    };
  }
  const mid = Math.floor(prices.length / 2);
  const median =
    prices.length % 2 === 0
      ? Math.round(((prices[mid - 1] ?? 0) + (prices[mid] ?? 0)) / 2)
      : (prices[mid] ?? 0);
  return {
    matchedCreatorCount: total,
    creators,
    priceRangeMinorUnits: {
      min: prices[0] ?? 0,
      median,
      max: prices[prices.length - 1] ?? 0,
    },
    note: "Fiyatlar üreticilerin kendi belirlediği başlangıç paket fiyatlarıdır; bütçe tahmini değil, gerçek profil verisidir.",
  };
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

export interface BrandScanReport {
  scannedAt: string;
  found: BrandScanFindings;
  suggestions: BrandScanSuggestions;
  briefDraft: CampaignDraftGenerationResult | null;
  disclaimer: string;
}

export function normalizeScanUrlInput(raw: string): string {
  let value = raw.trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  if (/^http:\/\//i.test(value)) value = value.replace(/^http:\/\//i, "https://");
  return value;
}

export async function scanBrandWebsite(
  rawUrl: string,
  options: { budgetMinorUnits?: number } = {}
): Promise<BrandScanReport> {
  const normalizedInput = normalizeScanUrlInput(rawUrl);
  const validation = validateExternalBrandUrl(normalizedInput);
  if (!validation.valid || !validation.normalizedUrl) {
    throw new BrandScanError("INVALID_URL", "Geçerli bir web sitesi adresi girin (örn. markaniz.com.tr).");
  }
  const origin = new URL(validation.normalizedUrl).origin;

  // robots.txt (best effort; a fetch failure means "no restriction")
  try {
    const robots = await safeFetchText(`${origin}/robots.txt`, "text/plain");
    if (robots.status === 200 && isRootDisallowedByRobots(robots.body)) {
      throw new BrandScanError(
        "ROBOTS_DISALLOWED",
        "Bu site robots.txt ile taramayı engelliyor; saygı gösterip taramadık. Brief'i elle hazırlayabilirsiniz."
      );
    }
  } catch (err) {
    if (err instanceof BrandScanError && (err.code === "ROBOTS_DISALLOWED" || err.code === "URL_BLOCKED")) {
      throw err;
    }
  }

  const page = await safeFetchText(`${origin}/`, "text/html,application/xhtml+xml");
  if (page.status >= 400) {
    throw new BrandScanError("FETCH_FAILED", `Site ${page.status} yanıtı verdi.`);
  }
  if (!/html|xml/i.test(page.contentType)) {
    throw new BrandScanError("NOT_HTML", "Ana sayfa HTML içerik döndürmedi.");
  }

  const found = analyzeBrandHtml(page.body, page.finalUrl);
  const suggestions = buildSuggestions(found);

  let briefDraft: CampaignDraftGenerationResult | null = null;
  try {
    briefDraft = generateAiCampaignDraft({
      brandName: found.siteName || found.host,
      brandWebsite: found.url,
      productDescription:
        found.description.length >= 15
          ? found.description
          : `${found.siteName} ürün ve hizmetleri için içerik iş birliği`,
      budgetMinorUnits: Math.max(50_000, options.budgetMinorUnits ?? 1_000_000),
    });
  } catch {
    briefDraft = null;
  }

  return {
    scannedAt: new Date().toISOString(),
    found,
    suggestions,
    briefDraft,
    disclaimer:
      "Bu rapor yalnızca sitenizin herkese açık ana sayfasından otomatik üretilmiştir. Öneriler kural tabanlıdır ve kesin sonuç değildir; e-posta ve telefon bilgisi toplanmaz veya saklanmaz.",
  };
}
