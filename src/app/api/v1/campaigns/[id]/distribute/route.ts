import { NextResponse } from "next/server";
import { distributePrepaidCampaignPool } from "@/lib/campaigns/poolDistributionService";
import {
  CampaignFundingForbiddenError,
  CampaignFundingValidationError,
  CampaignNotFoundError,
} from "@/lib/campaigns/prepaidBudget";
import {
  OrderConflictError,
  OrderPersistenceError,
} from "@/lib/orders/repository";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import { CampaignDistributeInputSchema } from "@/lib/validators/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/campaigns/[id]/distribute",
    action: "CAMPAIGN_POOL_DISTRIBUTE",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = CampaignDistributeInputSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Dağıtım parametrelerini kontrol edin.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const { id } = await context.params;
    const campaignId = decodeURIComponent(id || "").trim();
    const result = await distributePrepaidCampaignPool({
      campaignId,
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      input: parsed.data,
    });

    await recordApiMutationAudit({
      endpoint: "/api/v1/campaigns/[id]/distribute",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "CAMPAIGN_POOL_DISTRIBUTE",
      metadata: {
        campaignId: result.campaign.id,
        campaignCode: result.campaign.campaignCode || "",
        creatorCount: result.orders.length,
        totalGrossMinorUnits: result.distribution.totalGrossMinorUnits,
        remainingAmountMinorUnits: result.campaign.remainingAmountMinorUnits ?? 0,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        ...result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof CampaignNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof CampaignFundingForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof CampaignFundingValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof OrderConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof OrderPersistenceError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[CAMPAIGN_POOL_DISTRIBUTE_FAILED]", error);
    return NextResponse.json(
      { error: "Kampanya bütçe dağıtımı tamamlanamadı." },
      { status: 500 }
    );
  }
}
