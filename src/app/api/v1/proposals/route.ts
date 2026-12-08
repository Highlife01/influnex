import { NextResponse } from "next/server";
import {
  getLiveCampaignById,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import {
  resolveAdvertiserNotificationTarget,
  sendProposalNotificationViaSmtp,
} from "@/lib/email/proposalNotificationEmail";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import type { ProposalRecord } from "@/lib/types/domain";
import { ProposalCreateInputSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = await verifyApiTokenRequest(req);
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection === "function") {
      const col = db.collection("influnex_proposals");
      const snap =
        guard.actorRole === "ADMIN"
          ? await col.get()
          : guard.actorRole === "ADVERTISER"
            ? await col.where("advertiserId", "==", guard.actorUid).get()
            : await col.where("creatorId", "==", guard.actorUid).get();

      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
        .filter((p) => (p as { tenantId?: string }).tenantId === INFLUNEX_TENANT_ID)
        .sort((a, b) =>
          String((b as { createdAt?: string }).createdAt || "").localeCompare(
            String((a as { createdAt?: string }).createdAt || "")
          )
        );

      return NextResponse.json({
        tenantId: INFLUNEX_TENANT_ID,
        total: items.length,
        items,
      });
    }
  } catch {
    // Fallback below in offline test mode
  }

  return NextResponse.json({
    tenantId: INFLUNEX_TENANT_ID,
    total: 0,
    items: [] as ProposalRecord[],
  });
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/proposals",
    action: "SUBMIT_PROPOSAL",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 20,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const body = await req.json();
    const parsed = ProposalCreateInputSchema.safeParse({
      ...body,
      creatorId: guard.actorUid,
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

    const campaign = await getLiveCampaignById(parsed.data.campaignId);
    if (!campaign || campaign.status !== "OPEN") {
      return NextResponse.json({ error: "CAMPAIGN_NOT_FOUND" }, { status: 404 });
    }

    if (!marketplaceStore.getCampaignById(campaign.id)) {
      marketplaceStore.createCampaign(campaign);
    }

    const proposal: ProposalRecord = {
      id: `prp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tenantId: INFLUNEX_TENANT_ID,
      campaignId: campaign.id,
      advertiserId: campaign.advertiserId,
      creatorId: guard.actorUid,
      creatorUsername: parsed.data.creatorUsername,
      creatorDisplayName: parsed.data.creatorDisplayName,
      priceMinorUnits: parsed.data.priceMinorUnits,
      currency: "TRY",
      deliveryDays: parsed.data.deliveryDays,
      pitchMessage: parsed.data.pitchMessage,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    try {
      marketplaceStore.submitProposal(proposal);
    } catch {
      // Ignore in-memory duplicate check if Firestore is primary source of truth
    }

    let adminServices: ReturnType<typeof getInfluNexAdminServices> | null = null;
    try {
      adminServices = getInfluNexAdminServices();
      const db = adminServices.firestore;
      if (typeof db?.collection === "function") {
        // Prevent duplicate pending proposal by same creator on same campaign
        const existingSnap = await db
          .collection("influnex_proposals")
          .where("campaignId", "==", campaign.id)
          .get();
        const duplicate = existingSnap.docs.some((d) => {
          const dt = d.data() as { creatorId?: string; status?: string };
          return dt.creatorId === guard.actorUid && dt.status === "PENDING";
        });
        if (duplicate) {
          return NextResponse.json(
            { error: "Bu kampanyaya zaten bekleyen bir teklif gönderdiniz." },
            { status: 409 }
          );
        }

        await db.collection("influnex_proposals").doc(proposal.id).set(proposal);
        await db
          .collection("influnex_campaigns")
          .doc(campaign.id)
          .set(
            {
              proposalsCount: existingSnap.size + 1,
            },
            { merge: true }
          )
          .catch(() => undefined);
        invalidateLiveStoreCache("influnex_campaigns");
      }
    } catch {
      // Non-fatal in offline tests without ADC
    }

    const locale = req.headers.get("x-influnex-locale") === "en" ? "en" : "tr";
    let advertiserNotified = false;
    try {
      const target = adminServices
        ? await resolveAdvertiserNotificationTarget(
            adminServices,
            campaign.advertiserId
          )
        : null;
      if (target) {
        const mailRes = await sendProposalNotificationViaSmtp({
          toEmail: target.toEmail,
          advertiserName: target.advertiserName || campaign.brandName,
          brandName: campaign.brandName,
          campaignTitle: campaign.title,
          campaignId: campaign.id,
          proposalId: proposal.id,
          creatorDisplayName: proposal.creatorDisplayName,
          creatorUsername: proposal.creatorUsername,
          priceMinorUnits: proposal.priceMinorUnits,
          currency: proposal.currency,
          deliveryDays: proposal.deliveryDays,
          pitchMessage: proposal.pitchMessage,
          locale,
        });
        advertiserNotified = mailRes.sent;
      }
    } catch (mailError) {
      console.error("[PROPOSAL_NOTIFICATION_MAIL_FAILED]", mailError);
    }

    appendApiMutationAuditLog({
      endpoint: "/api/v1/proposals",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "SUBMIT_PROPOSAL",
      metadata: {
        proposalId: proposal.id,
        campaignId: campaign.id,
        priceMinorUnits: proposal.priceMinorUnits,
        advertiserNotified,
      },
    });

    return NextResponse.json(proposal, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PROPOSAL_ERROR" },
      { status: 400 }
    );
  }
}
