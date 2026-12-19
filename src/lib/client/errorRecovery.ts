const CHUNK_RELOAD_KEY = "influnex_chunk_reload_at";
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

const DEPLOY_SKEW_PATTERNS = [
  /chunkloaderror/i,
  /loading (css )?chunk/i,
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /failed to load module script/i,
  /unrecognized action id/i,
  /server action .* was not found/i,
];

export function isRecoverableChunkError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { name?: unknown; message?: unknown };
  const name = typeof errObj.name === "string" ? errObj.name : "";
  const message =
    typeof errObj.message === "string"
      ? errObj.message
      : error instanceof Error
        ? error.message
        : String(error);
  const combined = `${name} ${message}`;
  return DEPLOY_SKEW_PATTERNS.some((pattern) => pattern.test(combined));
}

export function attemptOneShotReload(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_KEY);
    const last = raw ? Number(raw) : 0;
    const now = Date.now();
    if (Number.isFinite(last) && last > 0 && now - last < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function clearReloadGuard(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // ignore storage restrictions (e.g. Safari private mode)
  }
}
