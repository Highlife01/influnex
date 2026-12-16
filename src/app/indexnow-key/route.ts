import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Serves the IndexNow verification key at both `/indexnow-key` and `/<INDEXNOW_KEY>.txt`
 * when `INDEXNOW_KEY` is configured on Cloud Run.
 */
export async function GET(request: Request) {
  const key = (process.env.INDEXNOW_KEY || "").trim();
  if (!key) {
    return new NextResponse("Not Configured", { status: 404 });
  }
  const url = new URL(request.url);
  const requested = url.searchParams.get("requested");
  const normalizedPath = url.pathname.replace(/\/+$/, "") || "/";
  const isDirectEndpoint = normalizedPath === "/indexnow-key";
  const isMatchingTxtPath = normalizedPath === `/${key}.txt`;

  if (requested !== null) {
    if (requested !== key) {
      return new NextResponse("Not Found", { status: 404 });
    }
  } else if (!isDirectEndpoint && !isMatchingTxtPath) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
