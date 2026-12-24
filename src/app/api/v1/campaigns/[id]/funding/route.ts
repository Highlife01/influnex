import { NextResponse } from "next/server";
import {
  applyCampaignFundingAction,
  CampaignFundingForbiddenError,
  CampaignFundingValidationError,
  CampaignNotFoundError,
} from "@/lib/campaigns/prepaidBudget";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { notifyMatchingCreatorsOfFundedCampaign } from "@/lib/email/campaignAlertEmail";
import {
  OrderConflictError,
  OrderPersistenceError,
} from "@/lib/orders/repository";
import { ReceiptStorageError } from "@/lib/payments/receiptStorage";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import { CampaignFundingActionSchema } from "@/lib/validators/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/campaigns/[id]/funding",
    action: "CAMPAIGN_FUNDING_ACTION",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 25,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = CampaignFundingActionSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Lütfen ödeme veya kampanya bilgilerini kontrol edin.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const { id } = await context.params;
    const campaignId = decodeURIComponent(id || "").trim();
    const { campaign } = await applyCampaignFundingAction({
      campaignId,
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      input: parsed.data,
    });

    invalidateLiveStoreCache("influnex_campaigns");

    const creatorAlerts =
      parsed.data.action === "APPROVE_FUNDING" &&
      campaign.fundingStatus === "FUNDED"
        ? await notifyMatchingCreatorsOfFundedCampaign(campaign).catch(() => ({
            attempted: 0,
            sent: 0,
            failed: 0,
            skippedReason: "NOTIFICATION_ERROR",
          }))
        : undefined;

    await recordApiMutationAudit({
      endpoint: "/api/v1/campaigns/[id]/funding",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: `CAMPAIGN_${parsed.data.action}`,
      metadata: {
        campaignId: campaign.id,
        campaignCode: campaign.campaignCode || "",
        fundingStatus: campaign.fundingStatus || "",
        remainingAmountMinorUnits: campaign.remainingAmountMinorUnits ?? 0,
      },
    });

    return NextResponse.json({
      ok: true,
      campaign,
      ...(creatorAlerts ? { creatorAlerts } : {}),
    });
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
    if (error instanceof OrderPersistenceError || error instanceof ReceiptStorageError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[CAMPAIGN_FUNDING_FAILED]", error);
    return NextResponse.json(
      { error: "Kampanya bütçe işlemi tamamlanamadı." },
      { status: 500 }
    );
  }
}
