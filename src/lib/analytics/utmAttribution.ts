import type { UtmAttributionData } from "@/lib/types/domain";

export const UTM_STORAGE_KEY = "influnex_utm_v1";
export const UTM_FIRST_TOUCH_KEY = "influnex_utm_first_v1";
export const UTM_COOKIE_NAME = "influnex_utm";
export const UTM_SESSION_SENT_KEY = "influnex_utm_hit_sent_v1";
export const UTM_WINDOW_DAYS = 30;
const UTM_WINDOW_MS = UTM_WINDOW_DAYS * 86_400_000;

function cleanUtmValue(raw: unknown, maxLength = 120): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, maxLength);
  return trimmed || undefined;
}

function cleanLandingPath(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 300);
  if (!trimmed) return undefined;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function extractReferrerHost(referrer?: string): string {
  if (!referrer || typeof referrer !== "string") return "";
  try {
    const parsed = new URL(referrer);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === "influnex.com.tr" || host === "localhost") {
      return "";
    }
    return host.slice(0, 180);
  } catch {
    return "";
  }
}

export function isFirmanexHost(host?: string): boolean {
  if (!host) return false;
  const clean = host.toLowerCase().replace(/^www\./, "");
  return clean === "firmanex.com" || clean.endsWith(".firmanex.com") || clean.includes("firmanex");
}

export function isFirmanexAttribution(
  attr?: Pick<UtmAttributionData, "utmSource" | "referrerHost"> | null
): boolean {
  if (!attr) return false;
  if (attr.utmSource && attr.utmSource.toLowerCase().includes("firmanex")) {
    return true;
  }
  return isFirmanexHost(attr.referrerHost);
}

export function normalizeAttributionData(
  raw: unknown,
  fallbackNow = new Date().toISOString()
): UtmAttributionData | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const utmSource = cleanUtmValue(obj.utmSource ?? obj.utm_source);
  const utmMedium = cleanUtmValue(obj.utmMedium ?? obj.utm_medium);
  const utmCampaign = cleanUtmValue(obj.utmCampaign ?? obj.utm_campaign);
  const utmContent = cleanUtmValue(obj.utmContent ?? obj.utm_content);
  const utmTerm = cleanUtmValue(obj.utmTerm ?? obj.utm_term);
  const referrerHost = extractReferrerHostFromValue(obj.referrerHost);
  const landingPath = cleanLandingPath(obj.landingPath);

  if (
    !utmSource &&
    !utmMedium &&
    !utmCampaign &&
    !utmContent &&
    !utmTerm &&
    !referrerHost
  ) {
    return undefined;
  }

  const rawCaptured =
    typeof obj.capturedAt === "string" && obj.capturedAt.trim()
      ? obj.capturedAt.trim().slice(0, 64)
      : fallbackNow;
  const capturedMs = Date.parse(rawCaptured);
  const capturedAt = Number.isFinite(capturedMs)
    ? new Date(capturedMs).toISOString()
    : fallbackNow;

  return {
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(utmContent ? { utmContent } : {}),
    ...(utmTerm ? { utmTerm } : {}),
    ...(landingPath ? { landingPath } : {}),
    ...(referrerHost ? { referrerHost } : {}),
    capturedAt,
  };
}

function extractReferrerHostFromValue(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/^www\./, "")
    .slice(0, 180);
  if (!trimmed || trimmed === "influnex.com.tr" || trimmed === "localhost") {
    return undefined;
  }
  return trimmed;
}

export function extractAttributionFromLocation(params: {
  search: string;
  pathname: string;
  referrer?: string;
  now?: string;
}): UtmAttributionData | null {
  const sp = new URLSearchParams(params.search || "");
  let utmSource = cleanUtmValue(sp.get("utm_source"));
  let utmMedium = cleanUtmValue(sp.get("utm_medium"));
  const utmCampaign = cleanUtmValue(sp.get("utm_campaign"));
  const utmContent = cleanUtmValue(sp.get("utm_content"));
  const utmTerm = cleanUtmValue(sp.get("utm_term"));
  const referrerHost = extractReferrerHost(params.referrer);

  // Automatic fallback: visitors arriving from firmanex.* without explicit UTM
  // still count under utmSource=firmanex / utmMedium=referral.
  if (!utmSource && isFirmanexHost(referrerHost)) {
    utmSource = "firmanex";
    utmMedium = utmMedium || "referral";
  }

  if (
    !utmSource &&
    !utmMedium &&
    !utmCampaign &&
    !utmContent &&
    !utmTerm &&
    !referrerHost
  ) {
    return null;
  }

  const landingPath = cleanLandingPath(params.pathname) || "/tr";
  const capturedAt = params.now || new Date().toISOString();

  return {
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(utmContent ? { utmContent } : {}),
    ...(utmTerm ? { utmTerm } : {}),
    landingPath,
    ...(referrerHost ? { referrerHost } : {}),
    capturedAt,
  };
}

export function isAttributionExpired(
  attr: Pick<UtmAttributionData, "capturedAt">,
  nowMs = Date.now()
): boolean {
  const ts = Date.parse(attr.capturedAt);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts > UTM_WINDOW_MS;
}

function readCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return null;
}

export function readStoredAttribution(nowMs = Date.now()): UtmAttributionData | null {
  if (typeof window === "undefined") return null;
  const candidates: string[] = [];
  try {
    const ls = window.localStorage.getItem(UTM_STORAGE_KEY);
    if (ls) candidates.push(ls);
  } catch {
    // ignore storage errors
  }
  try {
    const ck = readCookieValue(UTM_COOKIE_NAME);
    if (ck) candidates.push(decodeURIComponent(ck));
  } catch {
    // ignore cookie errors
  }

  for (const rawJson of candidates) {
    try {
      const parsed = normalizeAttributionData(JSON.parse(rawJson));
      if (parsed && !isAttributionExpired(parsed, nowMs)) {
        return parsed;
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return null;
}

export function persistAttribution(next: UtmAttributionData): UtmAttributionData {
  if (typeof window === "undefined") return next;
  const existing = readStoredAttribution();
  // Explicit UTM parameters replace passive referrer-only attribution, while passive
  // internal/blank navigations never clobber an active campaign attribution.
  const merged: UtmAttributionData =
    existing && !next.utmSource && existing.utmSource
      ? {
          ...existing,
          referrerHost: next.referrerHost || existing.referrerHost,
        }
      : next;

  const serialized = JSON.stringify(merged);
  try {
    window.localStorage.setItem(UTM_STORAGE_KEY, serialized);
    if (!window.localStorage.getItem(UTM_FIRST_TOUCH_KEY)) {
      window.localStorage.setItem(UTM_FIRST_TOUCH_KEY, serialized);
    }
  } catch {
    // ignore storage errors
  }
  try {
    const maxAge = UTM_WINDOW_DAYS * 86_400;
    const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${UTM_COOKIE_NAME}=${encodeURIComponent(
      serialized
    )}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore cookie errors
  }
  return merged;
}

export function getClientAttributionForSubmit(): UtmAttributionData | undefined {
  if (typeof window === "undefined") return undefined;
  const fromUrl = extractAttributionFromLocation({
    search: window.location.search,
    pathname: window.location.pathname,
    referrer: typeof document !== "undefined" ? document.referrer : "",
  });
  if (fromUrl) {
    return persistAttribution(fromUrl);
  }
  return readStoredAttribution() ?? undefined;
}

export function buildAttributionSignature(attr: UtmAttributionData): string {
  return [
    attr.utmSource || "",
    attr.utmMedium || "",
    attr.utmCampaign || "",
    attr.utmContent || "",
    attr.utmTerm || "",
    attr.landingPath || "",
    attr.referrerHost || "",
  ].join("|");
}

export function buildFirmanexTrackingUrl(params: {
  baseUrl?: string;
  path?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
}): string {
  const base = (params.baseUrl || "https://www.influnex.com.tr").replace(/\/+$/, "");
  const cleanPath = cleanLandingPath(params.path || "/tr") || "/tr";
  const url = new URL(`${base}${cleanPath}`);

  const source = cleanUtmValue(params.utmSource) || "firmanex";
  const medium = cleanUtmValue(params.utmMedium);
  const campaign = cleanUtmValue(params.utmCampaign);
  const content = cleanUtmValue(params.utmContent);
  const term = cleanUtmValue(params.utmTerm);

  if (campaign) url.searchParams.set("utm_campaign", campaign);
  if (medium) url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_source", source);
  if (content) url.searchParams.set("utm_content", content);
  if (term) url.searchParams.set("utm_term", term);
  return url.toString();
}
