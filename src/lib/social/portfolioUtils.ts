import { sanitizeSocialUrl } from "./creatorSocialLinks";
import type {
  CreatorPortfolioItem,
  SupportedPlatform,
} from "@/lib/types/domain";

function escapeSvgText(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Extracts an 11-character YouTube video ID from standard, Shorts, or youtu.be URLs. */
export function extractYoutubeVideoId(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    let candidate = "";
    if (host === "youtu.be") {
      candidate = parsed.pathname.split("/").filter(Boolean)[0] || "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (parsed.pathname === "/watch") {
        candidate = parsed.searchParams.get("v") || "";
      } else {
        const segs = parsed.pathname.split("/").filter(Boolean);
        if (
          segs.length >= 2 &&
          (segs[0] === "shorts" || segs[0] === "embed" || segs[0] === "live")
        ) {
          candidate = segs[1] || "";
        }
      }
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function buildPortfolioPlaceholderSvg(
  platform: SupportedPlatform,
  format: CreatorPortfolioItem["format"],
  title: string
): string {
  const palette: Record<SupportedPlatform, [string, string]> = {
    INSTAGRAM: ["#7c3aed", "#ec4899"],
    TIKTOK: ["#0f172a", "#06b6d4"],
    YOUTUBE: ["#991b1b", "#ef4444"],
    UGC: ["#065f46", "#10b981"],
  };
  const [fromColor, toColor] = palette[platform] || palette.INSTAGRAM;
  const cleanTitle = escapeSvgText(title.trim().slice(0, 38) || "Örnek Çalışma");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${fromColor}"/><stop offset="100%" stop-color="${toColor}"/></linearGradient></defs><rect width="480" height="270" fill="url(#g)"/><circle cx="240" cy="116" r="28" fill="#ffffff" fill-opacity="0.22"/><polygon points="232,102 256,116 232,130" fill="#ffffff"/><text x="240" y="172" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="700">${platform} • ${format}</text><text x="240" y="198" text-anchor="middle" fill="#e2e8f0" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="600">${cleanTitle}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function resolvePortfolioThumbnail(
  platform: SupportedPlatform,
  format: CreatorPortfolioItem["format"],
  title: string,
  contentUrl?: string,
  existingThumbnail?: string
): string {
  const ytId = extractYoutubeVideoId(contentUrl);
  if (ytId) {
    return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  }
  const cleanThumb = existingThumbnail?.trim() || "";
  if (
    cleanThumb.startsWith("https://i.ytimg.com/") ||
    cleanThumb.startsWith("https://firebasestorage.googleapis.com/") ||
    cleanThumb.startsWith("https://images.unsplash.com/")
  ) {
    return cleanThumb;
  }
  return buildPortfolioPlaceholderSvg(platform, format, title);
}

const VALID_PLATFORMS = new Set<SupportedPlatform>([
  "INSTAGRAM",
  "TIKTOK",
  "YOUTUBE",
  "UGC",
]);
const VALID_FORMATS = new Set<CreatorPortfolioItem["format"]>([
  "VIDEO",
  "IMAGE",
  "SHORT",
  "REEL",
]);

export function normalizePortfolioItems(
  rawItems: unknown,
  fallbackCategorySlug = "genel"
): CreatorPortfolioItem[] {
  if (!Array.isArray(rawItems)) return [];
  const clean: CreatorPortfolioItem[] = [];
  for (let i = 0; i < rawItems.length && clean.length < 6; i++) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== "object") continue;
    const rec = raw as Record<string, unknown>;
    const title = String(rec.title || "").trim().slice(0, 100);
    const contentUrl = sanitizeSocialUrl(rec.contentUrl);
    if (!title || !contentUrl) continue;

    const rawPlat = String(rec.platform || "INSTAGRAM").toUpperCase() as SupportedPlatform;
    const platform: SupportedPlatform = VALID_PLATFORMS.has(rawPlat)
      ? rawPlat
      : "INSTAGRAM";
    const rawFmt = String(rec.format || "REEL").toUpperCase() as CreatorPortfolioItem["format"];
    const format: CreatorPortfolioItem["format"] = VALID_FORMATS.has(rawFmt)
      ? rawFmt
      : "REEL";

    const id =
      typeof rec.id === "string" && rec.id.trim()
        ? rec.id.trim().slice(0, 64)
        : `pf_${i + 1}_${Date.now()}`;
    const brandCategorySlug =
      typeof rec.brandCategorySlug === "string" && rec.brandCategorySlug.trim()
        ? rec.brandCategorySlug.trim()
        : fallbackCategorySlug;
    const dur =
      typeof rec.durationSeconds === "number" &&
      Number.isFinite(rec.durationSeconds) &&
      rec.durationSeconds > 0
        ? Math.min(3600, Math.round(rec.durationSeconds))
        : undefined;

    clean.push({
      id,
      title,
      platform,
      format,
      contentUrl,
      thumbnailUrl: resolvePortfolioThumbnail(
        platform,
        format,
        title,
        contentUrl,
        typeof rec.thumbnailUrl === "string" ? rec.thumbnailUrl : undefined
      ),
      brandCategorySlug,
      ...(dur ? { durationSeconds: dur } : {}),
    });
  }
  return clean;
}
