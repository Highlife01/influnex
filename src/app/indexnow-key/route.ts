import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Serves the IndexNow verification key when `INDEXNOW_KEY` is configured on Cloud Run.
 */
export async function GET() {
  const key = (process.env.INDEXNOW_KEY || "").trim();
  if (!key) {
    return new NextResponse("Not Configured", { status: 404 });
  }
  return new NextResponse(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
