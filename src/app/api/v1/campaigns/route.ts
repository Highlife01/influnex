import { NextResponse } from "next/server";
import {
  getLiveOpenCampaigns,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import { CampaignCreateInputSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const campaigns = await getLiveOpenCampaigns();
  return NextResponse.json({
    tenantId: INFLUNEX_TENANT_ID,
    total: campaigns.length,
    items: campaigns,
  });
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/campaigns",
    action: "CREATE_CAMPAIGN",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const body = await req.json();
    const parsed = CampaignCreateInputSchema.safeParse({
      ...body,
      advertiserId: guard.actorUid,
    });
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "VALIDATION_ERROR",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const created = marketplaceStore.createCampaign({
      id: `cmp_${Date.now()}`,
      tenantId: INFLUNEX_TENANT_ID,
      ...parsed.data,
      status: "OPEN",
      proposalsCount: 0,
      createdAt: new Date().toISOString(),
    });

    try {
      const db = getInfluNexAdminServices().firestore;
      if (typeof db?.collection === "function") {
        const cleanPayload = Object.fromEntries(
          Object.entries(created).filter(([, value]) => value !== undefined)
        );
        await db.collection("influnex_campaigns").doc(created.id).set(cleanPayload);
        invalidateLiveStoreCache("influnex_campaigns");
      }
    } catch {
      // Non-fatal in offline tests without ADC
    }

    appendApiMutationAuditLog({
      endpoint: "/api/v1/campaigns",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "CREATE_CAMPAIGN",
      metadata: {
        campaignId: created.id,
        budgetMinorUnits: created.budgetMinorUnits,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
