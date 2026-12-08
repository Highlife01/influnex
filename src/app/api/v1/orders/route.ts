import { NextResponse } from "next/server";
import { VERIFIED_REAL_SERVICES } from "@/components/dashboard/dashboardTypes";
import {
  getLiveCampaignById,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import type {
  CreatorServiceRecord,
  ProposalRecord,
} from "@/lib/types/domain";
import { OrderCreateInputSchema } from "@/lib/validators/schemas";
import {
  allocateNextOrderCode,
  globalOrderEngine,
  persistOrderAndEffects,
} from "@/lib/orders/repository";

export const runtime = "nodejs";

async function resolveActiveService(
  serviceId: string
): Promise<CreatorServiceRecord | undefined> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection === "function") {
      const snap = await db.collection("influnex_services").doc(serviceId).get();
      if (snap.exists) {
        const raw = snap.data() as Record<string, unknown> | undefined;
        if (raw && raw.creatorId) {
          const priceMinorUnits =
            typeof raw.priceMinorUnits === "number"
              ? raw.priceMinorUnits
              : Math.max(10_000, Number(raw.priceTl ?? 2000) * 100);
          return {
            id: String(raw.id || snap.id),
            tenantId: INFLUNEX_TENANT_ID,
            creatorId: String(raw.creatorId),
            creatorUsername: String(
              raw.creatorUsername || raw.creatorHandle || "creator"
            )
              .replace(/^@/, "")
              .toLowerCase(),
            titleTr: String(raw.titleTr || raw.title || "Hizmet Paketi"),
            titleEn: String(
              raw.titleEn || raw.titleTr || raw.title || "Service Package"
            ),
            serviceTypeSlug: String(raw.serviceTypeSlug || "instagram-reels"),
            platform: (String(
              raw.platform || "INSTAGRAM"
            ).toUpperCase() as CreatorServiceRecord["platform"]),
            descriptionTr: String(raw.descriptionTr || raw.usageScope || ""),
            descriptionEn: String(raw.descriptionEn || raw.usageScope || ""),
            priceMinorUnits,
            currency: "TRY",
            deliveryDays: Number(raw.deliveryDays ?? 3),
            revisionCount: Number(raw.revisionCount ?? raw.revisions ?? 1),
            postRetentionDays: Number(raw.postRetentionDays ?? 365),
            usageRightsTr: String(
              raw.usageRightsTr ||
                raw.usageScope ||
                "30 gün organik marka kanalı paylaşımı"
            ),
            usageRightsEn: String(
              raw.usageRightsEn || "30-day organic brand channel usage"
            ),
            paidAdsReuseAllowed: Boolean(
              raw.paidAdsReuseAllowed ?? raw.platform === "UGC"
            ),
            usageDurationDays: Number(raw.usageDurationDays ?? 30),
            exclusivityTermsTr: "Kategori münhasırlığı yok",
            isUgcService: Boolean(
              raw.isUgcService ?? raw.platform === "UGC"
            ),
            isActive: raw.isActive !== false,
            updatedAt: String(raw.updatedAt || new Date().toISOString()),
          };
        }
      }
    }
  } catch {
    // Fall back to curated catalog when Firestore is unreachable or offline in tests
  }

  const fromCatalog = marketplaceStore.getServiceById(serviceId);
  if (fromCatalog) return fromCatalog;

  const verifiedFallback = VERIFIED_REAL_SERVICES.find((s) => s.id === serviceId);
  if (verifiedFallback) {
    return {
      id: verifiedFallback.id,
      tenantId: INFLUNEX_TENANT_ID,
      creatorId: "cr_adana_guzellik_guldkoc",
      creatorUsername: verifiedFallback.creatorHandle.replace(/^@/, ""),
      titleTr: verifiedFallback.title,
      titleEn: verifiedFallback.title,
      serviceTypeSlug:
        verifiedFallback.platform === "UGC"
          ? "ugc-reklam-videosu"
          : "instagram-reels",
      platform: verifiedFallback.platform,
      descriptionTr: verifiedFallback.usageScope,
      descriptionEn: verifiedFallback.usageScope,
      priceMinorUnits: Math.round(verifiedFallback.priceTl * 100),
      currency: "TRY",
      deliveryDays: verifiedFallback.deliveryDays,
      revisionCount: verifiedFallback.revisions,
      postRetentionDays: 365,
      usageRightsTr: verifiedFallback.usageScope,
      usageRightsEn: verifiedFallback.usageScope,
      paidAdsReuseAllowed: verifiedFallback.platform === "UGC",
      usageDurationDays: 30,
      exclusivityTermsTr: "Kategori münhasırlığı yok",
      isUgcService: verifiedFallback.platform === "UGC",
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
  }

  return undefined;
}

async function resolveProposal(
  proposalId: string
): Promise<ProposalRecord | undefined> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection === "function") {
      const snap = await db
        .collection("influnex_proposals")
        .doc(proposalId)
        .get();
      if (snap.exists) {
        return { id: snap.id, ...(snap.data() as Omit<ProposalRecord, "id">) };
      }
    }
  } catch {
    // ignore offline
  }
  return undefined;
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/orders",
    action: "CREATE_ORDER",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const body = await req.json();
    const parsed = OrderCreateInputSchema.safeParse({
      ...body,
      advertiserId: guard.actorUid,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const uniqueId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    if (parsed.data.sourceType === "DIRECT_SERVICE") {
      if (!parsed.data.serviceId) {
        return NextResponse.json(
          { error: "SERVICE_ID_REQUIRED" },
          { status: 400 }
        );
      }
      const service = await resolveActiveService(parsed.data.serviceId);
      if (!service || !service.isActive) {
        return NextResponse.json(
          { error: "SERVICE_NOT_FOUND_OR_INACTIVE" },
          { status: 404 }
        );
      }

      const allocatedOrderCode = await allocateNextOrderCode(2026);
      const order = globalOrderEngine.createOrder({
        id: uniqueId,
        orderCode: allocatedOrderCode,
        sourceType: "DIRECT_SERVICE",
        advertiserId: guard.actorUid,
        advertiserBrandName: parsed.data.advertiserBrandName,
        creatorId: service.creatorId,
        creatorUsername: service.creatorUsername,
        serviceId: service.id,
        serviceTitle: service.titleTr,
        platform: service.platform,
        grossAmountMinorUnits: service.priceMinorUnits,
        deliveryDays: service.deliveryDays,
        maxRevisions: service.revisionCount,
        usageRights: service.usageRightsTr,
        paidAdsReuseAllowed: service.paidAdsReuseAllowed,
        acceptedTermsVersion: parsed.data.acceptedTermsVersion,
      });

      await persistOrderAndEffects({
        order,
        events: globalOrderEngine.getOrderEvents(order.id),
      });

      appendApiMutationAuditLog({
        endpoint: "/api/v1/orders",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "CREATE_ORDER",
        metadata: {
          orderId: order.id,
          orderCode: order.orderCode,
          grossAmountMinorUnits: order.snapshot.grossAmountMinorUnits,
        },
      });

      return NextResponse.json(order, { status: 201 });
    }

    if (parsed.data.sourceType === "CAMPAIGN_PROPOSAL") {
      if (!parsed.data.proposalId) {
        return NextResponse.json(
          { error: "PROPOSAL_ID_REQUIRED" },
          { status: 400 }
        );
      }
      const proposal = await resolveProposal(parsed.data.proposalId);
      if (!proposal) {
        return NextResponse.json(
          { error: "PROPOSAL_NOT_FOUND" },
          { status: 404 }
        );
      }
      if (
        guard.actorRole !== "ADMIN" &&
        proposal.advertiserId !== guard.actorUid
      ) {
        return NextResponse.json(
          { error: "IDOR_FORBIDDEN_PROPOSAL" },
          { status: 403 }
        );
      }
      const campaign = await getLiveCampaignById(proposal.campaignId);
      const platform = campaign?.requestedPlatforms?.[0] || "INSTAGRAM";

      const allocatedOrderCode = await allocateNextOrderCode(2026);
      const order = globalOrderEngine.createOrder({
        id: uniqueId,
        orderCode: allocatedOrderCode,
        sourceType: "CAMPAIGN_PROPOSAL",
        campaignId: proposal.campaignId,
        proposalId: proposal.id,
        advertiserId: guard.actorUid,
        advertiserBrandName:
          campaign?.brandName || parsed.data.advertiserBrandName,
        creatorId: proposal.creatorId,
        creatorUsername: proposal.creatorUsername,
        serviceId: `prp_srv_${proposal.id}`,
        serviceTitle: campaign?.title || "Kampanya İş Birliği",
        platform,
        grossAmountMinorUnits: proposal.priceMinorUnits,
        deliveryDays: proposal.deliveryDays,
        maxRevisions: 2,
        usageRights:
          campaign?.usageRights || "30 gün organik marka kanalı paylaşımı",
        paidAdsReuseAllowed: platform === "UGC",
        acceptedTermsVersion: parsed.data.acceptedTermsVersion,
      });

      await persistOrderAndEffects({
        order,
        events: globalOrderEngine.getOrderEvents(order.id),
      });

      try {
        const db = getInfluNexAdminServices().firestore;
        if (typeof db?.collection === "function") {
          await db
            .collection("influnex_proposals")
            .doc(proposal.id)
            .set(
              {
                status: "ACCEPTED",
                orderId: order.id,
                acceptedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          invalidateLiveStoreCache("influnex_campaigns");
        }
      } catch {
        // non-fatal offline
      }

      appendApiMutationAuditLog({
        endpoint: "/api/v1/orders",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "CREATE_ORDER_FROM_PROPOSAL",
        metadata: {
          orderId: order.id,
          orderCode: order.orderCode,
          proposalId: proposal.id,
          grossAmountMinorUnits: order.snapshot.grossAmountMinorUnits,
        },
      });

      return NextResponse.json(order, { status: 201 });
    }

    return NextResponse.json(
      { error: "UNSUPPORTED_ORDER_SOURCE" },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ORDER_CREATE_ERROR" },
      { status: 400 }
    );
  }
}
