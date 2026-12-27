import { NextResponse, type NextRequest } from "next/server";

const PRIMARY_CANONICAL_ORIGIN = "https://www.influnex.com.tr";

function extractPrimaryHost(hostHeader: string): string {
  return (hostHeader.split(",")[0] ?? "")
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
}

function shouldRedirectToPrimaryDomain(hostHeader: string): boolean {
  const host = extractPrimaryHost(hostHeader);

  if (!host) return false;

  return (
    host === "influnex.web.app" ||
    host === "influnex.firebaseapp.com" ||
    host === "influnex.com.tr" ||
    host.endsWith(".web.app") ||
    host.endsWith(".firebaseapp.com")
  );
}

function resolveEffectiveHost(headers: Headers): string {
  const fhRequestedHost = extractPrimaryHost(
    headers.get("x-fh-requested-host") || ""
  );
  if (fhRequestedHost) return fhRequestedHost;

  const forwardedHost = extractPrimaryHost(
    headers.get("x-forwarded-host") || ""
  );
  if (forwardedHost) return forwardedHost;

  return extractPrimaryHost(headers.get("host") || "");
}

function isCloudRunPreviewHost(hostHeader: string): boolean {
  const host = extractPrimaryHost(hostHeader);
  return Boolean(host && host.endsWith(".run.app"));
}

const LEGACY_UNRELATED_PREFIX_RE =
  /^\/(firma|firmalar|tedarikciler|osb|kategoriler)(\/|$)/i;

export function middleware(request: NextRequest) {
  const fhRequestedHost = request.headers.get("x-fh-requested-host") || "";
  const forwardedHost = request.headers.get("x-forwarded-host") || "";
  const directHost = request.headers.get("host") || "";
  const effectiveHost = resolveEffectiveHost(request.headers);

  // Drop bot/crawler hits to unrelated B2B directory prefixes before Next.js SSR
  // so they return a cacheable HTTP 410 without waking full page rendering.
  if (LEGACY_UNRELATED_PREFIX_RE.test(request.nextUrl.pathname)) {
    return new NextResponse("Gone", {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  // Safari/iOS legacy touch-icon path -> canonical apple-touch-icon.png (single 301).
  if (request.nextUrl.pathname === "/apple-touch-icon-precomposed.png") {
    const iconResponse = NextResponse.redirect(
      new URL("/apple-touch-icon.png?v=2", PRIMARY_CANONICAL_ORIGIN),
      301
    );
    iconResponse.headers.set(
      "Cache-Control",
      "public, max-age=604800, immutable"
    );
    return iconResponse;
  }

  if (
    shouldRedirectToPrimaryDomain(fhRequestedHost) ||
    shouldRedirectToPrimaryDomain(forwardedHost) ||
    shouldRedirectToPrimaryDomain(directHost)
  ) {
    const targetPath =
      request.nextUrl.pathname === "/" ? "/tr" : request.nextUrl.pathname;
    const destinationUrl = new URL(
      `${targetPath}${request.nextUrl.search}`,
      PRIMARY_CANONICAL_ORIGIN
    );
    const redirectResponse = NextResponse.redirect(destinationUrl, 301);
    redirectResponse.headers.set(
      "Cache-Control",
      "private, no-cache, no-store, must-revalidate"
    );
    redirectResponse.headers.set(
      "Vary",
      "Host, X-Forwarded-Host, X-FH-Requested-Host"
    );
    return redirectResponse;
  }

  // Handle canonical root "/" -> "/tr" in a single HTTP 301 hop (preserving query params).
  if (request.nextUrl.pathname === "/") {
    const destinationUrl = new URL(
      `/tr${request.nextUrl.search}`,
      PRIMARY_CANONICAL_ORIGIN
    );
    const redirectResponse = NextResponse.redirect(destinationUrl, 301);
    redirectResponse.headers.set(
      "Cache-Control",
      "public, max-age=300, s-maxage=300"
    );
    return redirectResponse;
  }

  const requestHeaders = new Headers(request.headers);
  const requestedLocale = request.nextUrl.pathname.split("/")[1];
  requestHeaders.set(
    "x-influnex-locale",
    requestedLocale === "en" ? "en" : "tr"
  );

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  // Only block indexing when accessed directly via a raw *.run.app backend URL,
  // never when Firebase Hosting proxies the primary canonical custom domain.
  if (isCloudRunPreviewHost(effectiveHost)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  response.headers.set(
    "Vary",
    "Host, X-Forwarded-Host, X-FH-Requested-Host"
  );
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
