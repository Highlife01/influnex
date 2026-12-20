import { NextResponse } from "next/server";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";

export async function GET() {
  return NextResponse.json(
    {
      tenantId: "influnex",
      total: INITIAL_CATEGORIES.length,
      items: INITIAL_CATEGORIES,
    },
    {
      headers: {
        "Cache-Control":
          "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
