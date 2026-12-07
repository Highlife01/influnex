const WINDOW_MS = 10 * 60_000;
const MAX_SCANS_PER_WINDOW = 6;
const buckets = new Map<string, { count: number; resetAt: number }>();

export function resetBrandScanRateLimit(): void {
  buckets.clear();
}

/** Returns true when the request is allowed, false when the IP exceeded the window quota. */
export function allowBrandScan(ipKey: string): boolean {
  const now = Date.now();
  if (buckets.size > 5_000) {
    for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
  }
  const cur = buckets.get(ipKey);
  if (!cur || cur.resetAt < now) {
    buckets.set(ipKey, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  cur.count += 1;
  return cur.count <= MAX_SCANS_PER_WINDOW;
}
