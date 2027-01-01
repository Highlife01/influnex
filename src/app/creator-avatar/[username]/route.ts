import { NextResponse } from "next/server";
import { getLiveCreatorAvatarAsset } from "@/lib/data/liveStore";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const asset = await getLiveCreatorAvatarAsset(decodeURIComponent(username));

  if (!asset) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (asset.kind === "redirect") {
    const target = asset.url.startsWith("http")
      ? asset.url
      : `${SITE_BASE_URL}${asset.url.startsWith("/") ? asset.url : `/${asset.url}`}`;
    const res = NextResponse.redirect(target, 302);
    res.headers.set(
      "Cache-Control",
      "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400"
    );
    return res;
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers: {
      "Content-Type": asset.contentType,
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
