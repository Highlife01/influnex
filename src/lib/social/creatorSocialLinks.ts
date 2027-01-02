import type {
  CreatorCustomLink,
  CreatorSocialLinks,
  PublicCreatorProfile,
  SupportedLocale,
  SupportedPlatform,
} from "../types/domain";

export type SocialChannel =
  | "INSTAGRAM"
  | "TIKTOK"
  | "YOUTUBE"
  | "X"
  | "LINKEDIN"
  | "WEBSITE";

export const MAX_CUSTOM_LINKS = 8;

export interface ResolvedSocialLink {
  platform: SocialChannel;
  label: string;
  handle: string | null;
  url: string;
  buttonClassName: string;
  badgeClassName: string;
}

const SOCIAL_CHANNEL_META: Record<
  SocialChannel,
  {
    name: string;
    viewActionTr: string;
    viewActionEn: string;
    buttonClassName: string;
    badgeClassName: string;
  }
> = {
  INSTAGRAM: {
    name: "Instagram",
    viewActionTr: "Instagram'da İncele ↗",
    viewActionEn: "View on Instagram ↗",
    buttonClassName:
      "border-pink-200 bg-pink-50 text-pink-800 hover:bg-pink-100",
    badgeClassName: "text-pink-700 hover:text-pink-900",
  },
  TIKTOK: {
    name: "TikTok",
    viewActionTr: "TikTok'ta İncele ↗",
    viewActionEn: "View on TikTok ↗",
    buttonClassName:
      "border-slate-300 bg-slate-900 text-white hover:bg-slate-800",
    badgeClassName: "text-slate-900 hover:text-indigo-700",
  },
  YOUTUBE: {
    name: "YouTube",
    viewActionTr: "YouTube'da İncele ↗",
    viewActionEn: "View on YouTube ↗",
    buttonClassName:
      "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
    badgeClassName: "text-red-700 hover:text-red-900",
  },
  X: {
    name: "X",
    viewActionTr: "X'te İncele ↗",
    viewActionEn: "View on X ↗",
    buttonClassName:
      "border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200",
    badgeClassName: "text-slate-800 hover:text-slate-950",
  },
  LINKEDIN: {
    name: "LinkedIn",
    viewActionTr: "LinkedIn'de İncele ↗",
    viewActionEn: "View on LinkedIn ↗",
    buttonClassName:
      "border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100",
    badgeClassName: "text-sky-700 hover:text-sky-900",
  },
  WEBSITE: {
    name: "Web Sitesi",
    viewActionTr: "Web Sitesini Aç ↗",
    viewActionEn: "Open Website ↗",
    buttonClassName:
      "border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100",
    badgeClassName: "text-indigo-700 hover:text-indigo-900",
  },
};

export function sanitizeSocialUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function buildInstagramProfileUrlFromInput(
  rawHandle?: string | null
): string | undefined {
  if (!rawHandle) return undefined;
  const trimmed = rawHandle.trim();
  if (!trimmed) return undefined;

  const directUrl = sanitizeSocialUrl(trimmed);
  if (directUrl) return directUrl;

  const clean = trimmed.replace(/^@/, "").trim();
  if (!/^[A-Za-z0-9._]{1,30}$/.test(clean)) return undefined;
  return `https://www.instagram.com/${clean}/`;
}

export function inferSocialChannelFromUrl(
  url: string,
  fallbackPlatform?: SupportedPlatform
): SocialChannel {
  const lower = url.toLowerCase();
  if (lower.includes("tiktok.com")) return "TIKTOK";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return "YOUTUBE";
  }
  if (lower.includes("instagram.com")) return "INSTAGRAM";
  if (lower.includes("x.com/") || lower.includes("twitter.com/")) return "X";
  if (lower.includes("linkedin.com/")) return "LINKEDIN";
  if (fallbackPlatform === "TIKTOK" || fallbackPlatform === "YOUTUBE") {
    return fallbackPlatform;
  }
  return "INSTAGRAM";
}

function extractHandleFromSocialUrl(
  url: string,
  channel: SocialChannel
): string | null {
  try {
    const parsed = new URL(url);
    if (channel === "WEBSITE") {
      return parsed.hostname.replace(/^www\./i, "");
    }
    const segments = parsed.pathname.split("/").filter(Boolean);
    const first = segments[0];
    if (!first) return parsed.hostname.replace(/^www\./i, "");
    if (first.startsWith("@")) return first.slice(1);
    if (first === "channel" || first === "c" || first === "user" || first === "in") {
      return segments[1] || null;
    }
    return first;
  } catch {
    return null;
  }
}

const ORDERED_CHANNELS: SocialChannel[] = [
  "INSTAGRAM",
  "TIKTOK",
  "YOUTUBE",
  "X",
  "LINKEDIN",
  "WEBSITE",
];

export function normalizeCreatorSocialLinks(
  rawLinks: unknown,
  socialProfileUrl?: string,
  fallbackPlatform?: SupportedPlatform
): CreatorSocialLinks | undefined {
  const result: CreatorSocialLinks = {};
  if (rawLinks && typeof rawLinks === "object") {
    const obj = rawLinks as Record<string, unknown>;
    for (const channel of ORDERED_CHANNELS) {
      const clean = sanitizeSocialUrl(obj[channel]);
      if (clean) result[channel] = clean;
    }
  }

  const cleanPrimary = sanitizeSocialUrl(socialProfileUrl);
  if (cleanPrimary) {
    const inferred = inferSocialChannelFromUrl(cleanPrimary, fallbackPlatform);
    if (!result[inferred]) {
      result[inferred] = cleanPrimary;
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

export function normalizeCustomLinks(rawItems: unknown): CreatorCustomLink[] {
  if (!Array.isArray(rawItems)) return [];
  const seenUrls = new Set<string>();
  const clean: CreatorCustomLink[] = [];
  for (
    let i = 0;
    i < rawItems.length && clean.length < MAX_CUSTOM_LINKS;
    i += 1
  ) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== "object") continue;
    const rec = raw as Record<string, unknown>;
    const label = String(rec.label || "").trim().slice(0, 60);
    const url = sanitizeSocialUrl(rec.url);
    if (!label || !url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    const id =
      typeof rec.id === "string" && rec.id.trim()
        ? rec.id.trim().slice(0, 64)
        : `lnk_${i + 1}`;
    clean.push({ id, label, url });
  }
  return clean;
}

export function resolveCreatorSocialLinks(
  creator: Pick<
    PublicCreatorProfile,
    "username" | "primaryPlatform" | "socialProfileUrl" | "socialLinks"
  >
): ResolvedSocialLink[] {
  const normalized = normalizeCreatorSocialLinks(
    creator.socialLinks,
    creator.socialProfileUrl,
    creator.primaryPlatform
  );
  if (!normalized) return [];

  const links: ResolvedSocialLink[] = [];
  for (const channel of ORDERED_CHANNELS) {
    const url = normalized[channel];
    if (!url) continue;
    const meta = SOCIAL_CHANNEL_META[channel];
    const handle =
      extractHandleFromSocialUrl(url, channel) || creator.username || null;
    const label =
      channel === "WEBSITE"
        ? handle || meta.name
        : handle
          ? `${meta.name} (@${handle})`
          : meta.name;
    links.push({
      platform: channel,
      label,
      handle,
      url,
      buttonClassName: meta.buttonClassName,
      badgeClassName: meta.badgeClassName,
    });
  }
  return links;
}

export function getPlatformContentActionLabel(
  platform: SupportedPlatform,
  locale: SupportedLocale
): string {
  if (platform === "INSTAGRAM" || platform === "TIKTOK" || platform === "YOUTUBE") {
    const meta = SOCIAL_CHANNEL_META[platform];
    return locale === "tr" ? meta.viewActionTr : meta.viewActionEn;
  }
  return locale === "tr" ? "İçeriği İncele ↗" : "View Content ↗";
}
