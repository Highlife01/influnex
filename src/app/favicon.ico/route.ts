import { NextResponse } from "next/server";
import { SEO_CONFIG } from "@/lib/seo/seoConfig";

export async function GET() {
  const res = NextResponse.redirect(`${SEO_CONFIG.siteBaseUrl}/favicon.png?v=2`, 301);
  res.headers.set("Cache-Control", "public, max-age=604800, immutable");
  return res;
}
