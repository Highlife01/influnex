import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

export interface IndexNowSubmitResult {
  submitted: boolean;
  reason?: string;
  statusCode?: number;
  urlCount: number;
}

/**
 * Notifies IndexNow-participating search engines (Bing, Yandex, ChatGPT Search indexers)
 * whenever new verified creator profiles or discovery updates go live.
 * Safely no-ops if INDEXNOW_KEY is not configured in environment variables.
 */
export async function submitIndexNowUrls(
  paths: string[]
): Promise<IndexNowSubmitResult> {
  const key = (process.env.INDEXNOW_KEY || "").trim();
  const normalizedUrls = Array.from(
    new Set(
      paths
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) =>
          p.startsWith("https://")
            ? p
            : `${SITE_BASE_URL}${p.startsWith("/") ? p : `/${p}`}`
        )
    )
  ).slice(0, 50);

  if (!key || key.length < 8) {
    return {
      submitted: false,
      reason: "INDEXNOW_KEY_UNSET",
      urlCount: normalizedUrls.length,
    };
  }

  if (normalizedUrls.length === 0) {
    return { submitted: false, reason: "NO_URLS", urlCount: 0 };
  }

  const host = new URL(SITE_BASE_URL).hostname;
  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${SITE_BASE_URL}/indexnow-key`,
        urlList: normalizedUrls,
      }),
    });

    return {
      submitted: res.ok,
      statusCode: res.status,
      urlCount: normalizedUrls.length,
      ...(res.ok ? {} : { reason: `INDEXNOW_HTTP_${res.status}` }),
    };
  } catch {
    return {
      submitted: false,
      reason: "INDEXNOW_NETWORK_ERROR",
      urlCount: normalizedUrls.length,
    };
  }
}
