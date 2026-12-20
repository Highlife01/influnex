import { NextResponse } from "next/server";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { getCategoryFloorPrices } from "@/lib/finance/categoryPricing";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";

export const dynamic = "force-dynamic";

export async function GET() {
  let pricesMinorUnits: Record<string, number> = {};
  try {
    const db = getInfluNexAdminServices().firestore;
    pricesMinorUnits = await getCategoryFloorPrices(db);
  } catch {
    pricesMinorUnits = {};
  }

  return NextResponse.json(
    {
      tenantId: INFLUNEX_TENANT_ID,
      pricesMinorUnits,
      items: INITIAL_CATEGORIES.map((cat) => ({
        slugTr: cat.slugTr,
        slugEn: cat.slugEn,
        nameTr: cat.nameTr,
        nameEn: cat.nameEn,
        minPriceMinorUnits: pricesMinorUnits[cat.slugTr] || 0,
      })),
    },
    {
      headers: {
        "Cache-Control":
          "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
