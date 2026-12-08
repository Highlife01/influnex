/**
 * In-memory fixed-window rate limiting shared by the API guard and public endpoints.
 * State lives in one Cloud Run instance, so the effective ceiling is the limit
 * times the number of running instances.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimiter {
  /** Counts one request for `key` and reports whether it is within `max`. */
  allow(key: string, max: number, windowMs: number): boolean;
  reset(): void;
}

const MAX_TRACKED_KEYS = 5_000;

export function createRateLimiter(): RateLimiter {
  const buckets = new Map<string, Bucket>();

  function prune(now: number): void {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
    // Still full of live windows: drop the oldest keys instead of growing without bound.
    for (const key of buckets.keys()) {
      if (buckets.size <= MAX_TRACKED_KEYS) break;
      buckets.delete(key);
    }
  }

  return {
    allow(key, max, windowMs) {
      const now = Date.now();
      const current = buckets.get(key);
      if (!current || current.resetAt <= now) {
        if (buckets.size >= MAX_TRACKED_KEYS) prune(now);
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return max >= 1;
      }
      current.count += 1;
      return current.count <= max;
    },
    reset() {
      buckets.clear();
    },
  };
}

export interface ClientRateKeys {
  /** Best-effort end-user address. Accurate behind Firebase Hosting, forgeable on the direct Cloud Run URL. */
  client: string;
  /** Address Google's front end saw. Cannot be forged, but is a shared CDN node behind Firebase Hosting. */
  edge: string;
}

/**
 * Firebase Hosting (Fastly) reports the visitor in `fastly-client-ip`. The first
 * `x-forwarded-for` entry is whatever the caller sent, so it is only a fallback.
 * The last entry is appended by Google's front end and is the one value a caller
 * cannot choose.
 */
export function getClientRateKeys(req: Request): ClientRateKeys {
  const forwarded = (req.headers.get("x-forwarded-for") || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const fastlyClientIp = (req.headers.get("fastly-client-ip") || "").trim();
  return {
    client: fastlyClientIp || forwarded[0] || "local",
    edge: forwarded[forwarded.length - 1] || "local",
  };
}

/** The edge address can be shared by many visitors, so it gets a wider allowance. */
export const EDGE_LIMIT_MULTIPLIER = 10;

/**
 * Applies the per-visitor limit and the wider, unforgeable per-edge limit.
 * Both must pass, so rotating a spoofed client address cannot lift the ceiling.
 */
export function allowClientRequest(
  limiter: RateLimiter,
  scope: string,
  keys: ClientRateKeys,
  max: number,
  windowMs: number
): boolean {
  const clientAllowed = limiter.allow(`${scope}:ip:${keys.client}`, max, windowMs);
  const edgeAllowed = limiter.allow(
    `${scope}:edge:${keys.edge}`,
    max * EDGE_LIMIT_MULTIPLIER,
    windowMs
  );
  return clientAllowed && edgeAllowed;
}
