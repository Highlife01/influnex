import { NextResponse } from "next/server";
import { resolveLiveCreatorByUsername } from "@/lib/data/liveStore";
import { buildCreatorVCard } from "@/lib/kart/vcard";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const vcardRateLimiter = createRateLimiter();

export async function GET(
  req: Request,
  context: { params: Promise<{ username: string }> }
) {
  if (
    !allowClientRequest(
      vcardRateLimiter,
      "kart-vcard",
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

  let resolved = await resolveLiveCreatorByUsername(cleanUsername);
  if (resolved.type === "REDIRECT_301") {
    resolved = await resolveLiveCreatorByUsername(resolved.destinationUsername);
  }
  if (resolved.type !== "FOUND") {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const vcard = buildCreatorVCard(resolved.profile);
  const safeFileSlug =
    resolved.profile.username.replace(/[^a-z0-9_-]/gi, "-") || "creator";

  return new NextResponse(vcard, {
    status: 200,
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="influnex-${safeFileSlug}.vcf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
