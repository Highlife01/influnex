import {
  allowClientRequest,
  createRateLimiter,
  type ClientRateKeys,
} from "../security/rateLimit";

const WINDOW_MS = 10 * 60_000;
const MAX_SCANS_PER_WINDOW = 6;
/** Every scan fetches a third-party site, so one instance is capped regardless of who asks. */
const MAX_SCANS_PER_INSTANCE_WINDOW = 120;
const limiter = createRateLimiter();

export function resetBrandScanRateLimit(): void {
  limiter.reset();
}

/** Returns true when the request is allowed, false when the caller or the instance exceeded its quota. */
export function allowBrandScan(keys: ClientRateKeys): boolean {
  if (
    !allowClientRequest(
      limiter,
      "brand-scan",
      keys,
      MAX_SCANS_PER_WINDOW,
      WINDOW_MS
    )
  ) {
    return false;
  }
  return limiter.allow(
    "brand-scan:instance",
    MAX_SCANS_PER_INSTANCE_WINDOW,
    WINDOW_MS
  );
}
