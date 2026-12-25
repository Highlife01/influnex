import { NextResponse } from "next/server";
import {
  CampaignFundingValidationError,
  resolveInitialCampaignFunding,
} from "@/lib/campaigns/prepaidBudget";
import {
  getLiveOpenCampaigns,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { allocateNextCampaignCode } from "@/lib/orders/repository";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import type { CampaignRecord } from "@/lib/types/domain";
import { CampaignCreateInputSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("mine") === "true") {
    const guard = await verifyApiTokenRequest(req, {
      allowedRoles: ["ADVERTISER", "ADMIN"],
    });
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    try {
      const db = getInfluNexAdminServices().firestore;
      const col = db.collection("influnex_campaigns");
      const snap =
        guard.actorRole === "ADMIN"
          ? await col.get()
          : await col.where("advertiserId", "==", guard.actorUid).get();
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
        .filter(
          (c) =>
            !(c as { tenantId?: string }).tenantId ||
            (c as { tenantId?: string }).tenantId === INFLUNEX_TENANT_ID
        )
        .sort((a, b) =>
          String((b as { createdAt?: string }).createdAt || "").localeCompare(
            String((a as { createdAt?: string }).createdAt || "")
          )
        );
      return NextResponse.json(
        { tenantId: INFLUNEX_TENANT_ID, total: items.length, items },
        { headers: { "Cache-Control": "no-store" } }
      );
    } catch (error) {
      console.error("[CAMPAIGNS_MINE_GET_FAILED]", error);
      return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
    }
  }

  const campaigns = await getLiveOpenCampaigns();
  return NextResponse.json(
    {
      tenantId: INFLUNEX_TENANT_ID,
      total: campaigns.length,
      items: campaigns,
    },
    {
      headers: {
        "Cache-Control":
          "public, max-age=30, s-maxage=180, stale-while-revalidate=300",
      },
    }
  );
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
    const fundingInit = resolveInitialCampaignFunding({
      campaignType: parsed.data.campaignType,
      requestedFundingModel: parsed.data.fundingModel,
      requestedDistributionMode: parsed.data.distributionMode,
    });
    const campaignCode =
      fundingInit.fundingModel === "PREPAID"
        ? await allocateNextCampaignCode()
        : undefined;
    const {
      fundingModel: _reqModel,
      distributionMode: _reqDistMode,
      poolUgcAddonMinorUnits,
      poolMaxCreatorSharePercent,
      ...campaignFields
    } = parsed.data;
    const isPool = fundingInit.distributionMode === "FOLLOWER_POOL";
    const now = new Date().toISOString();

    const created: CampaignRecord = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...(campaignCode ? { campaignCode } : {}),
      ...campaignFields,
      ...fundingInit,
      ...(isPool && typeof poolUgcAddonMinorUnits === "number"
        ? { poolUgcAddonMinorUnits }
        : {}),
      ...(isPool
        ? {
            poolMaxCreatorSharePercent:
              typeof poolMaxCreatorSharePercent === "number"
                ? poolMaxCreatorSharePercent
                : 25,
          }
        : {}),
      tenantId: INFLUNEX_TENANT_ID,
      proposalsCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    if (parsed.data.attribution) {
      created.attribution = {
        ...parsed.data.attribution,
        ...(parsed.data.attribution.utmSource
          ? {
              utmSource: parsed.data.attribution.utmSource
                .trim()
                .replace(/\s+/g, "-")
                .toLowerCase(),
            }
          : {}),
        ...(parsed.data.attribution.utmMedium
          ? {
              utmMedium: parsed.data.attribution.utmMedium
                .trim()
                .replace(/\s+/g, "-")
                .toLowerCase(),
            }
          : {}),
        ...(parsed.data.attribution.utmCampaign
          ? {
              utmCampaign: parsed.data.attribution.utmCampaign
                .trim()
                .replace(/\s+/g, "-")
                .toLowerCase(),
            }
          : {}),
        ...(parsed.data.attribution.utmContent
          ? {
              utmContent: parsed.data.attribution.utmContent
                .trim()
                .replace(/\s+/g, "-")
                .toLowerCase(),
            }
          : {}),
        ...(parsed.data.attribution.utmTerm
          ? {
              utmTerm: parsed.data.attribution.utmTerm
                .trim()
                .replace(/\s+/g, "-")
                .toLowerCase(),
            }
          : {}),
        capturedAt: parsed.data.attribution.capturedAt || now,
      };
    } else {
      const userSnap = await getInfluNexAdminServices()
        .firestore.collection("influnex_users")
        .doc(guard.actorUid)
        .get()
        .catch(() => null);
      const userAttr = userSnap?.exists ? userSnap.data()?.attribution : undefined;
      if (userAttr && typeof userAttr === "object") {
        created.attribution = userAttr as CampaignRecord["attribution"];
      }
    }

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
        campaignCode: created.campaignCode || "",
        fundingModel: created.fundingModel || "POSTPAID_PER_ORDER",
        budgetMinorUnits: created.budgetMinorUnits,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof CampaignFundingValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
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
