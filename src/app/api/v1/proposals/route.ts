import { NextResponse } from "next/server";
import {
  getLiveCampaignById,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";
import {
  resolveAdvertiserNotificationTarget,
  sendProposalNotificationViaSmtp,
} from "@/lib/email/proposalNotificationEmail";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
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

  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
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

  try {
    const adminServices = getInfluNexAdminServices();
    const db = adminServices.firestore;
    const cmpSnap = await db
      .collection("influnex_campaigns")
      .doc(parsed.data.campaignId)
      .get();
    const liveCampaign = cmpSnap.exists
      ? (cmpSnap.data() as Record<string, unknown>)
      : null;
    const campaign = liveCampaign
      ? {
          id: cmpSnap.id,
          status: String(liveCampaign.status || ""),
          advertiserId: String(liveCampaign.advertiserId || ""),
          brandName: String(liveCampaign.brandName || ""),
          title: String(liveCampaign.title || ""),
          fundingModel: liveCampaign.fundingModel as string | undefined,
          fundingStatus: liveCampaign.fundingStatus as string | undefined,
          remainingAmountMinorUnits: Number(
            liveCampaign.remainingAmountMinorUnits ?? 0
          ),
        }
      : await getLiveCampaignById(parsed.data.campaignId);
    if (!campaign || campaign.status !== "OPEN") {
      return NextResponse.json({ error: "CAMPAIGN_NOT_FOUND" }, { status: 404 });
    }
    if (campaign.advertiserId === guard.actorUid) {
      return NextResponse.json(
        { error: "Kendi kampanyanıza teklif gönderemezsiniz." },
        { status: 409 }
      );
    }
    if (campaign.fundingModel === "PREPAID") {
      const remaining = Number(campaign.remainingAmountMinorUnits ?? 0);
      if (campaign.fundingStatus !== "FUNDED" || remaining <= 0) {
        return NextResponse.json(
          { error: "Bu kampanyanın ön ödemeli bütçesi henüz açık değil." },
          { status: 409 }
        );
      }
      if (parsed.data.priceMinorUnits > remaining) {
        return NextResponse.json(
          {
            error: `Teklifiniz kampanyada kalan garantili bütçeyi (${Math.round(remaining / 100).toLocaleString("tr-TR")} TL) aşıyor.`,
          },
          { status: 409 }
        );
      }
    }

    // The proposal carries the creator's own published identity, not whatever the client typed.
    const profileSnap = await db
      .collection("influnex_publicCreatorProfiles")
      .doc(guard.actorUid)
      .get();
    const profile = profileSnap.exists
      ? (profileSnap.data() as Record<string, unknown> | undefined)
      : undefined;
    const profileUsername =
      typeof profile?.username === "string"
        ? profile.username.trim().toLowerCase()
        : "";
    if (!profileUsername || profile?.status !== "APPROVED") {
      return NextResponse.json(
        {
          error:
            "Teklif göndermeden önce profilinizi kaydedip yayına almanız gerekiyor.",
        },
        { status: 409 }
      );
    }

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

    const proposal: ProposalRecord = {
      id: `prp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tenantId: INFLUNEX_TENANT_ID,
      campaignId: campaign.id,
      advertiserId: campaign.advertiserId,
      creatorId: guard.actorUid,
      creatorUsername: profileUsername,
      creatorDisplayName:
        typeof profile.displayName === "string" && profile.displayName.trim()
          ? profile.displayName.trim()
          : parsed.data.creatorDisplayName,
      priceMinorUnits: parsed.data.priceMinorUnits,
      currency: "TRY",
      deliveryDays: parsed.data.deliveryDays,
      pitchMessage: parsed.data.pitchMessage,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    await db.collection("influnex_proposals").doc(proposal.id).set(proposal);
    // The counter is a display convenience; the proposal itself is already saved.
    await db
      .collection("influnex_campaigns")
      .doc(campaign.id)
      .set({ proposalsCount: existingSnap.size + 1 }, { merge: true })
      .catch(() => undefined);
    invalidateLiveStoreCache("influnex_campaigns");

    const locale = req.headers.get("x-influnex-locale") === "en" ? "en" : "tr";
    let advertiserNotified = false;
    try {
      const target = await resolveAdvertiserNotificationTarget(
        adminServices,
        campaign.advertiserId
      );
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

    await recordApiMutationAudit({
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
    console.error("[PROPOSAL_CREATE_FAILED]", err);
    return NextResponse.json(
      {
        error:
          "Teklif kaydedilemedi. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
