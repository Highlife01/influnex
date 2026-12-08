import { NextResponse } from "next/server";
import {
  getLiveOpenCampaigns,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import type { CampaignRecord } from "@/lib/types/domain";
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

  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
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

  try {
    const created: CampaignRecord = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...parsed.data,
      tenantId: INFLUNEX_TENANT_ID,
      status: "OPEN",
      proposalsCount: 0,
      createdAt: new Date().toISOString(),
    };

    // The campaign exists only once Firestore has it; a failed write is an error, not a success.
    const cleanPayload = Object.fromEntries(
      Object.entries(created).filter(([, value]) => value !== undefined)
    );
    await getInfluNexAdminServices()
      .firestore.collection("influnex_campaigns")
      .doc(created.id)
      .set(cleanPayload);
    invalidateLiveStoreCache("influnex_campaigns");

    await recordApiMutationAudit({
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
  } catch (error) {
    console.error("[CAMPAIGN_CREATE_FAILED]", error);
    return NextResponse.json(
      {
        error:
          "Kampanya kaydedilemedi. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
