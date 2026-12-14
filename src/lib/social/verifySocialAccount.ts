import crypto from "node:crypto";
import type { MetricVerificationSource } from "@/lib/types/domain";

export type VerifiableSocialPlatform = "INSTAGRAM" | "TIKTOK" | "YOUTUBE";

const PLATFORM_ALLOWED_HOSTS: Record<VerifiableSocialPlatform, Set<string>> = {
  INSTAGRAM: new Set(["instagram.com", "www.instagram.com"]),
  TIKTOK: new Set(["tiktok.com", "www.tiktok.com"]),
  YOUTUBE: new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]),
};

const PLATFORM_ALLOWED_NAMES: Record<VerifiableSocialPlatform, string> = {
  INSTAGRAM: "instagram.com",
  TIKTOK: "tiktok.com",
  YOUTUBE: "youtube.com",
};

const FETCH_TIMEOUT_MS = 6_000;

export interface SocialVerificationResult {
  verified: boolean;
  blockedByPlatform: boolean;
  metricVerificationSource: MetricVerificationSource;
  verifiedFollowerCount?: number;
  reasonTr: string;
}

/**
 * Generates a deterministic 6-char INF verification code per user+platform.
 * Does not require database storage before the creator pastes it in their bio.
 */
export function generateSocialVerificationCode(
  uid: string,
  platform: VerifiableSocialPlatform
): string {
  const secret =
    process.env.INFLUNEX_SOCIAL_VERIFY_SECRET ||
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    "influnex-bio-verify-v1";
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`${uid.trim()}:${platform}`)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  return `INF-${digest}`;
}

const BLOCKED_INSTAGRAM_SEGMENTS = new Set([
  "p",
  "reel",
  "reels",
  "stories",
  "explore",
  "accounts",
  "tv",
  "direct",
  "directory",
  "about",
  "legal",
  "developer",
]);

const BLOCKED_YOUTUBE_SEGMENTS = new Set([
  "watch",
  "results",
  "shorts",
  "playlist",
  "feed",
  "live",
  "clip",
  "gaming",
  "embed",
]);

export function validateSocialProfileUrl(
  rawUrl: string,
  platform: VerifiableSocialPlatform
): { ok: true; url: URL } | { ok: false; reasonTr: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reasonTr: "Lütfen sosyal medya profil adresinizi girin." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      reasonTr: "Geçerli bir https:// profil bağlantısı girin.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      reasonTr: "Yalnızca HTTPS sosyal medya bağlantıları kabul edilir.",
    };
  }

  if (parsed.username || parsed.password || parsed.port) {
    return {
      ok: false,
      reasonTr: "Profil bağlantısı geçersiz port veya kimlik bilgisi içeremez.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const allowedHosts = PLATFORM_ALLOWED_HOSTS[platform];
  if (!allowedHosts.has(host)) {
    return {
      ok: false,
      reasonTr: `Bağlantı yalnızca ${PLATFORM_ALLOWED_NAMES[platform]} alan adına ait olmalıdır.`,
    };
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return {
      ok: false,
      reasonTr: "Lütfen platform ana sayfası yerine kendi profil bağlantınızı girin.",
    };
  }

  if (platform === "INSTAGRAM") {
    const first = segments[0]!.toLowerCase();
    if (
      segments.length !== 1 ||
      BLOCKED_INSTAGRAM_SEGMENTS.has(first) ||
      !/^[a-z0-9._]{1,30}$/.test(first)
    ) {
      return {
        ok: false,
        reasonTr: "Lütfen gönderi veya keşfet linki yerine doğrudan https://www.instagram.com/kullaniciadi profil adresinizi girin.",
      };
    }
  } else if (platform === "TIKTOK") {
    if (segments.length !== 1 || !/^@[A-Za-z0-9._]{2,30}$/.test(segments[0]!)) {
      return {
        ok: false,
        reasonTr: "Lütfen video linki yerine doğrudan https://www.tiktok.com/@kullaniciadi profil adresinizi girin.",
      };
    }
  } else if (platform === "YOUTUBE") {
    const first = segments[0]!;
    const lowerFirst = first.toLowerCase();
    if (BLOCKED_YOUTUBE_SEGMENTS.has(lowerFirst) || parsed.searchParams.has("v") || parsed.searchParams.has("search_query")) {
      return {
        ok: false,
        reasonTr: "Lütfen arama veya video linki yerine doğrudan YouTube kanal adresinizi (@kanaladi veya /channel/...) girin.",
      };
    }
    const isValidHandle = segments.length === 1 && /^@[A-Za-z0-9._-]{3,60}$/.test(first);
    const isValidChannel =
      segments.length === 2 &&
      (lowerFirst === "channel" || lowerFirst === "c" || lowerFirst === "user") &&
      /^[A-Za-z0-9._-]{2,60}$/.test(segments[1]!);
    if (!isValidHandle && !isValidChannel) {
      return {
        ok: false,
        reasonTr: "Lütfen geçerli bir YouTube kanal profil adresi (https://www.youtube.com/@kanaladi) girin.",
      };
    }
  }

  // Strip tracking parameters before fetching the canonical profile page.
  const canonicalUrl = new URL(parsed.origin + parsed.pathname);
  return { ok: true, url: canonicalUrl };
}

/**
 * Parses YouTube compact subscriber strings ("125K subscribers", "1,4 Mn abone") cleanly.
 */
export function parseYoutubeSubscriberCountText(rawText: string): number | null {
  if (!rawText) return null;
  const cleaned = rawText
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/abone|subscribers?|subscriber/gi, "")
    .trim();

  const match = cleaned.match(/([\d.,]+)\s*(b|k|mn|m)?/i);
  if (!match) return null;

  const numToken = match[1] || "";
  const unit = (match[2] || "").toLowerCase();

  // Turkish notation uses comma as decimal when unit multiplier is attached ("1,4 Mn").
  let numericValue: number;
  if (unit) {
    numericValue = Number(numToken.replace(",", "."));
  } else {
    numericValue = Number(numToken.replace(/[.,]/g, ""));
  }

  if (!Number.isFinite(numericValue) || numericValue <= 0) return null;

  const multiplier =
    unit === "m" || unit === "mn"
      ? 1_000_000
      : unit === "k" || unit === "b"
        ? 1_000
        : 1;

  return Math.round(numericValue * multiplier);
}

async function fetchAllowlistedHtml(
  initialUrl: URL,
  platform: VerifiableSocialPlatform
): Promise<
  | { ok: true; status: number; html: string; finalUrl: string }
  | { ok: false; blocked: boolean; reasonTr: string }
> {
  let currentUrl = initialUrl;
  const allowedHosts = PLATFORM_ALLOWED_HOSTS[platform];

  for (let hop = 0; hop < 3; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; InfluNexVerifier/1.0; +https://www.influnex.com.tr)",
          "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          return {
            ok: false,
            blocked: true,
            reasonTr: "Platform yönlendirmesi doğrulanamadı.",
          };
        }
        const nextUrl = new URL(location, currentUrl);
        if (
          nextUrl.protocol !== "https:" ||
          !allowedHosts.has(nextUrl.hostname.toLowerCase())
        ) {
          return {
            ok: false,
            blocked: true,
            reasonTr:
              "Platform giriş veya güvenlik duvarına yönlendirdi. Yönetici manuel onayı kullanabilirsiniz.",
          };
        }
        currentUrl = nextUrl;
        continue;
      }

      if (
        response.status === 401 ||
        response.status === 403 ||
        response.status === 429
      ) {
        return {
          ok: false,
          blocked: true,
          reasonTr:
            "Platform otomatik profil okumasını geçici olarak sınırlandırdı. Kodu biyografinize ekledikten sonra Süperadmin manuel doğrulamasını isteyebilirsiniz.",
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          blocked: false,
          reasonTr: `Profil sayfasına erişilemedi (HTTP ${response.status}). Bağlantıyı kontrol edin.`,
        };
      }

      const html = (await response.text()).slice(0, 450_000);
      return {
        ok: true,
        status: response.status,
        html,
        finalUrl: currentUrl.toString(),
      };
    } catch {
      return {
        ok: false,
        blocked: true,
        reasonTr:
          "Profil sayfasına bağlantı zaman aşımına uğradı. Daha sonra tekrar deneyin veya manuel onay isteyin.",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    blocked: true,
    reasonTr: "Profil bağlantısında çok fazla yönlendirme algılandı.",
  };
}

async function verifyYoutubeViaOfficialApi(
  url: URL,
  expectedCode: string
): Promise<SocialVerificationResult | null> {
  const apiKey = (process.env.YOUTUBE_API_KEY || "").trim();
  if (!apiKey) return null;

  const segments = url.pathname.split("/").filter(Boolean);
  let queryParam = "";
  if (segments[0]?.startsWith("@")) {
    queryParam = `forHandle=${encodeURIComponent(segments[0])}`;
  } else if (segments[0] === "channel" && segments[1]) {
    queryParam = `id=${encodeURIComponent(segments[1])}`;
  } else {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${queryParam}&key=${encodeURIComponent(apiKey)}`,
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      items?: Array<{
        snippet?: { description?: string };
        statistics?: {
          subscriberCount?: string;
          hiddenSubscriberCount?: boolean;
        };
      }>;
    };
    const channel = json.items?.[0];
    if (!channel) {
      return {
        verified: false,
        blockedByPlatform: false,
        metricVerificationSource: "USER_DECLARED",
        reasonTr: "Belirtilen YouTube kanalı bulunamadı.",
      };
    }

    const description = String(channel.snippet?.description || "");
    const containsCode = description
      .toUpperCase()
      .includes(expectedCode.toUpperCase());

    if (!containsCode) {
      return {
        verified: false,
        blockedByPlatform: false,
        metricVerificationSource: "USER_DECLARED",
        reasonTr: `YouTube kanal açıklamanızda ${expectedCode} kodu henüz görünmüyor. Kodu kanal açıklamanıza ekleyip tekrar deneyin.`,
      };
    }

    const rawSubs = Number(channel.statistics?.subscriberCount || 0);
    const verifiedFollowerCount =
      !channel.statistics?.hiddenSubscriberCount &&
      Number.isFinite(rawSubs) &&
      rawSubs > 0
        ? Math.round(rawSubs)
        : undefined;

    return {
      verified: true,
      blockedByPlatform: false,
      metricVerificationSource: "API_VERIFIED",
      verifiedFollowerCount,
      reasonTr: verifiedFollowerCount
        ? `YouTube kanal sahipliği ve ${verifiedFollowerCount.toLocaleString("tr-TR")} abone bilgisi API ile doğrulandı.`
        : "YouTube kanal sahipliği resmi API ile doğrulandı.",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyPublicSocialProfile(input: {
  url: string;
  platform: VerifiableSocialPlatform;
  expectedCode: string;
}): Promise<SocialVerificationResult> {
  const urlCheck = validateSocialProfileUrl(input.url, input.platform);
  if (!urlCheck.ok) {
    return {
      verified: false,
      blockedByPlatform: false,
      metricVerificationSource: "USER_DECLARED",
      reasonTr: urlCheck.reasonTr,
    };
  }

  if (input.platform === "YOUTUBE") {
    const apiResult = await verifyYoutubeViaOfficialApi(
      urlCheck.url,
      input.expectedCode
    );
    if (apiResult) return apiResult;
  }

  const fetched = await fetchAllowlistedHtml(urlCheck.url, input.platform);
  if (!fetched.ok) {
    return {
      verified: false,
      blockedByPlatform: fetched.blocked,
      metricVerificationSource: "USER_DECLARED",
      reasonTr: fetched.reasonTr,
    };
  }

  const lowerHtml = fetched.html.toLowerCase();
  const isLoginOrChallengeWall =
    lowerHtml.includes("/accounts/login") ||
    lowerHtml.includes("g-recaptcha") ||
    lowerHtml.includes("cf-turnstile") ||
    lowerHtml.includes("captcha-verify");

  // Match verification code strictly inside structured profile bio / channel metadata
  // fields rather than arbitrary comments or full-page body strings.
  const metadataSegments: string[] = [];
  const metaRe = /<meta\s+[^>]*(?:name|property)=["'](?:description|og:description|twitter:description)["'][^>]*content=["']([^"']+)["']/gi;
  for (const m of fetched.html.matchAll(metaRe)) {
    if (m[1]) metadataSegments.push(m[1]);
  }
  const metaRevRe = /<meta\s+[^>]*content=["']([^"']+)["'][^>]*(?:name|property)=["'](?:description|og:description|twitter:description)["']/gi;
  for (const m of fetched.html.matchAll(metaRevRe)) {
    if (m[1]) metadataSegments.push(m[1]);
  }
  const ytDescRe = /"description"\s*:\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|\{\s*"simpleText"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)")/gi;
  for (const m of fetched.html.matchAll(ytDescRe)) {
    if (m[1]) metadataSegments.push(m[1]);
    if (m[2]) metadataSegments.push(m[2]);
  }
  const sigRe = /"(?:signature|biography)"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/gi;
  for (const m of fetched.html.matchAll(sigRe)) {
    if (m[1]) metadataSegments.push(m[1]);
  }

  const expectedUpper = input.expectedCode.toUpperCase();
  const codeMatched = metadataSegments.some((seg) =>
    seg.toUpperCase().includes(expectedUpper)
  );

  if (!codeMatched) {
    if (isLoginOrChallengeWall) {
      return {
        verified: false,
        blockedByPlatform: true,
        metricVerificationSource: "USER_DECLARED",
        reasonTr:
          "Platform giriş duvarı nedeniyle biyografi otomatik okunamadı. Kodu ekledikten sonra Süperadmin manuel onayı talep edebilirsiniz.",
      };
    }

    return {
      verified: false,
      blockedByPlatform: false,
      metricVerificationSource: "USER_DECLARED",
      reasonTr: `${input.expectedCode} kodu herkese açık profil açıklamasında henüz görünmüyor. Kaydettikten ~1 dakika sonra tekrar deneyin.`,
    };
  }

  let verifiedFollowerCount: number | undefined;
  let metricSource: MetricVerificationSource = "USER_DECLARED";

  if (input.platform === "YOUTUBE") {
    const subMatch = fetched.html.match(
      /"subscriberCountText"\s*:\s*\{[^}]*"simpleText"\s*:\s*"([^"]+)"/i
    );
    const parsedSubs = subMatch?.[1]
      ? parseYoutubeSubscriberCountText(subMatch[1])
      : null;
    if (parsedSubs && parsedSubs > 0) {
      verifiedFollowerCount = parsedSubs;
      metricSource = "API_VERIFIED";
    }
  }

  return {
    verified: true,
    blockedByPlatform: false,
    metricVerificationSource: metricSource,
    verifiedFollowerCount,
    reasonTr: verifiedFollowerCount
      ? `${input.platform} sahipliği doğrulandı ve ${verifiedFollowerCount.toLocaleString("tr-TR")} abone bilgisi onaylandı.`
      : `${input.platform} hesap sahipliği biyografi kodunuzla başarıyla doğrulandı.`,
  };
}
