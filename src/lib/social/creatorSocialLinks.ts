import type {
  CreatorSocialLinks,
  PublicCreatorProfile,
  SupportedLocale,
  SupportedPlatform,
} from "../types/domain";

export type SocialChannel = "INSTAGRAM" | "TIKTOK" | "YOUTUBE";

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
  if (fallbackPlatform === "TIKTOK" || fallbackPlatform === "YOUTUBE") {
    return fallbackPlatform;
  }
  return "INSTAGRAM";
}

function extractHandleFromSocialUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const first = segments[0];
    if (!first) return null;
    if (first.startsWith("@")) return first.slice(1);
    if (first === "channel" || first === "c" || first === "user") {
      return segments[1] || null;
    }
    return first;
  } catch {
    return null;
  }
}

export function normalizeCreatorSocialLinks(
  rawLinks: unknown,
  socialProfileUrl?: string,
  fallbackPlatform?: SupportedPlatform
): CreatorSocialLinks | undefined {
  const result: CreatorSocialLinks = {};
  if (rawLinks && typeof rawLinks === "object") {
    const obj = rawLinks as Record<string, unknown>;
    for (const channel of ["INSTAGRAM", "TIKTOK", "YOUTUBE"] as const) {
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

  const channels: SocialChannel[] = ["INSTAGRAM", "TIKTOK", "YOUTUBE"];
  const links: ResolvedSocialLink[] = [];
  for (const channel of channels) {
    const url = normalized[channel];
    if (!url) continue;
    const meta = SOCIAL_CHANNEL_META[channel];
    const handle = extractHandleFromSocialUrl(url) || creator.username || null;
    links.push({
      platform: channel,
      label: handle ? `${meta.name} (@${handle})` : meta.name,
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
