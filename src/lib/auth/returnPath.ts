/**
 * Carries the advertiser panel link (chosen pack or package) through the sign-in pages.
 * `next` comes from the URL, so anyone can edit it: only the advertiser panel of the
 * current locale is accepted, everything else is ignored.
 */
export function safeAdvertiserReturnPath(
  next: unknown,
  locale: string
): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.length > 1000) {
    return null;
  }
  const base = "https://internal.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return null;
  }
  if (
    url.origin !== base ||
    url.pathname !== `/${locale}/reklamveren/panel` ||
    !url.search
  ) {
    return null;
  }
  return `${url.pathname}${url.search}`;
}

/** The return link only applies when the account actually lands on the advertiser panel. */
export function resolvePostAuthPath(
  destination: string,
  returnPath: string | null,
  locale: string
): string {
  return returnPath && destination === `/${locale}/reklamveren/panel`
    ? returnPath
    : destination;
}

export function withReturnPath(href: string, returnPath: string | null): string {
  if (!returnPath) return href;
  return `${href}${href.includes("?") ? "&" : "?"}next=${encodeURIComponent(returnPath)}`;
}
