import { NextResponse } from "next/server";
import { resolveLiveCreatorByUsername } from "@/lib/data/liveStore";
import { renderQrSvg } from "@/lib/qr/qrSvg";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const qrRateLimiter = createRateLimiter();

export async function GET(
  req: Request,
  context: { params: Promise<{ username: string }> }
) {
  if (
    !allowClientRequest(
      qrRateLimiter,
      "kart-qr",
      getClientRateKeys(req),
      120,
      60_000
    )
  ) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED" },
      { status: 429 }
    );
  }

  const { username } = await context.params;
  const cleanUsername = decodeURIComponent(username || "").trim().toLowerCase();
  if (!cleanUsername || !/^[a-z0-9._-]{2,80}$/i.test(cleanUsername)) {
    return NextResponse.json({ error: "INVALID_USERNAME" }, { status: 400 });
  }

  const resolved = await resolveLiveCreatorByUsername(cleanUsername);
  if (resolved.type === "NOT_FOUND") {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const canonicalUsername =
    resolved.type === "REDIRECT_301"
      ? resolved.destinationUsername
      : resolved.profile.username;

  const url = new URL(req.url);
  const rawSize = Number(url.searchParams.get("size") ?? "320");
  const size = Number.isFinite(rawSize)
    ? Math.max(120, Math.min(1024, Math.round(rawSize)))
    : 320;
  const download = url.searchParams.get("download") === "1";

  const targetUrl = `${SITE_BASE_URL}/kart/${encodeURIComponent(canonicalUsername)}`;
  const svg = renderQrSvg(targetUrl, { size, margin: 3 });

  const safeFileSlug = canonicalUsername.replace(/[^a-z0-9_-]/gi, "-") || "creator";
  const headers: Record<string, string> = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control":
      "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy":
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
  };
  if (download) {
    headers["Content-Disposition"] =
      `attachment; filename="influnex-${safeFileSlug}-qr.svg"`;
  }

  return new NextResponse(svg, { status: 200, headers });
}
