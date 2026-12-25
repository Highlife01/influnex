import { NextResponse } from "next/server";
import { resolveActorConversionAttribution } from "@/lib/analytics/utmServer";
import {
  getLiveCampaignById,
  invalidateLiveStoreCache,
  normalizeServiceRecord,
} from "@/lib/data/liveStore";
import {
  getCategoryFloorPrices,
  getEffectiveCreatorFloor,
} from "@/lib/finance/categoryPricing";
import { formatMinorUnits } from "@/lib/finance/commission";
import { resolveCreatorCommissionBps } from "@/lib/finance/creatorCommission";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import type {
  CreatorServiceRecord,
  OrderRecord,
  ProposalRecord,
} from "@/lib/types/domain";
import { OrderCreateInputSchema } from "@/lib/validators/schemas";
import {
  allocateNextOrderCode,
  globalOrderEngine,
  OrderConflictError,
  OrderPersistenceError,
  type OrderWritePrecondition,
  persistOrderAndEffects,
} from "@/lib/orders/repository";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";

export const runtime = "nodejs";

type CreateOrderInput = Parameters<OrderStateMachineEngine["createOrder"]>[0];

/**
 * Loads a package straight from Firestore so the order is priced from the
 * current document, and only when it belongs to a real, approved creator
 * profile. The bundled sample catalogue is never orderable.
 */
async function resolveOrderableService(
  serviceId: string
): Promise<CreatorServiceRecord | undefined> {
  const db = getInfluNexAdminServices().firestore;
  if (typeof db?.collection !== "function") return undefined;

  const serviceSnap = await db
    .collection("influnex_services")
    .doc(serviceId)
    .get();
  if (!serviceSnap.exists) return undefined;
  const service = normalizeServiceRecord({
    id: serviceSnap.id,
    ...(serviceSnap.data() as Record<string, unknown>),
  });
  if (!service || !service.isActive) return undefined;

  const profileSnap = await db
    .collection("influnex_publicCreatorProfiles")
    .doc(service.creatorId)
    .get();
  if (!profileSnap.exists) return undefined;
  const profile = profileSnap.data() as Record<string, unknown> | undefined;
  if (!profile || profile.status !== "APPROVED") return undefined;
  if (profile.tenantId && profile.tenantId !== INFLUNEX_TENANT_ID) {
    return undefined;
  }

  const profileUsername =
    typeof profile.username === "string"
      ? profile.username.trim().toLowerCase()
      : "";
  return profileUsername
    ? { ...service, creatorUsername: profileUsername }
    : service;
}

/**
 * Requires the proposal to still be pending and marks it accepted for `orderId`.
 * It runs inside the transaction that creates the order, so a proposal becomes
 * exactly one order: either both are written or neither is.
 */
function acceptPendingProposal(
  proposalId: string,
  orderId: string
): OrderWritePrecondition {
  return {
    ref: getInfluNexAdminServices()
      .firestore.collection("influnex_proposals")
      .doc(proposalId),
    assert: (snapshot) => {
      const status = snapshot.exists
        ? (snapshot.data() as { status?: unknown } | undefined)?.status
        : undefined;
      if (status !== "PENDING") {
        throw new OrderConflictError(
          "PROPOSAL_ALREADY_PROCESSED: Bu teklif daha önce siparişe dönüştürülmüş veya kapatılmış."
        );
      }
    },
    patch: {
      status: "ACCEPTED",
      orderId,
      acceptedAt: new Date().toISOString(),
    },
  };
}

/** Builds the order on a throwaway engine and stores it; nothing is kept in memory if the save fails. */
async function createAndPersistOrder(
  input: Omit<CreateOrderInput, "orderCode">,
  preconditions: OrderWritePrecondition[] = []
): Promise<OrderRecord> {
  const orderCode = await allocateNextOrderCode();
  const engine = new OrderStateMachineEngine();
  const order = engine.createOrder({ ...input, orderCode });
  await persistOrderAndEffects({
    order,
    events: engine.getOrderEvents(order.id),
    expectedPreviousStatus: null,
    preconditions,
  });
  globalOrderEngine.hydrateOrder(order, true);
  return order;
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

  const parsed = OrderCreateInputSchema.safeParse({
    ...((await req.json().catch(() => null)) as Record<string, unknown> | null),
    advertiserId: guard.actorUid,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const uniqueId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  try {
    if (parsed.data.sourceType === "DIRECT_SERVICE") {
      if (!parsed.data.serviceId) {
        return NextResponse.json(
          { error: "SERVICE_ID_REQUIRED" },
          { status: 400 }
        );
      }
      const service = await resolveOrderableService(parsed.data.serviceId);
      if (!service) {
        return NextResponse.json(
          { error: "SERVICE_NOT_FOUND_OR_INACTIVE" },
          { status: 404 }
        );
      }

      const db = getInfluNexAdminServices().firestore;
      // Enforce configured category floor price on direct instant orders.
      const creatorSnap = await db
        .collection("influnex_publicCreatorProfiles")
        .doc(service.creatorId)
        .get();
      const creatorCategorySlugs = Array.isArray(creatorSnap.data()?.categorySlugs)
        ? (creatorSnap.data()?.categorySlugs as string[])
        : [];
      const floorMap = await getCategoryFloorPrices(db, { bypassCache: true });
      const effectiveFloor = getEffectiveCreatorFloor(
        creatorCategorySlugs,
        floorMap
      );
      if (
        effectiveFloor.minPriceMinorUnits > 0 &&
        service.priceMinorUnits < effectiveFloor.minPriceMinorUnits
      ) {
        return NextResponse.json(
          {
            error: "BELOW_CATEGORY_FLOOR",
            message: `${effectiveFloor.categoryNameTr || "Bu kategori"} için taban fiyat ${formatMinorUnits(effectiveFloor.minPriceMinorUnits, "TRY", "tr")}. Bu tutarın altında doğrudan sipariş yerine "Özel Teklif Gönder" akışını kullanabilirsiniz.`,
            minPriceMinorUnits: effectiveFloor.minPriceMinorUnits,
            categorySlug: effectiveFloor.categorySlug,
            categoryNameTr: effectiveFloor.categoryNameTr,
          },
          { status: 409 }
        );
      }

      const commissionBps = await resolveCreatorCommissionBps(
        db,
        service.creatorId
      );
      const orderAttribution = await resolveActorConversionAttribution(
        db,
        guard.actorUid,
        parsed.data.attribution
      );

      const order = await createAndPersistOrder({
        id: uniqueId,
        sourceType: "DIRECT_SERVICE",
        commissionBps,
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
        ...(orderAttribution ? { attribution: orderAttribution } : {}),
      });

      await recordApiMutationAudit({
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

    if (!parsed.data.proposalId) {
      return NextResponse.json(
        { error: "PROPOSAL_ID_REQUIRED" },
        { status: 400 }
      );
    }
    const proposalId = parsed.data.proposalId;
    const db = getInfluNexAdminServices().firestore;
    const proposalSnap = await db
      .collection("influnex_proposals")
      .doc(proposalId)
      .get();
    if (!proposalSnap.exists) {
      return NextResponse.json({ error: "PROPOSAL_NOT_FOUND" }, { status: 404 });
    }
    const proposal: ProposalRecord = {
      ...(proposalSnap.data() as Omit<ProposalRecord, "id">),
      id: proposalSnap.id,
    };
    if (proposal.tenantId && proposal.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json({ error: "PROPOSAL_NOT_FOUND" }, { status: 404 });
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

    const cmpDocSnap = await db
      .collection("influnex_campaigns")
      .doc(proposal.campaignId)
      .get();
    if (!cmpDocSnap.exists) {
      return NextResponse.json({ error: "CAMPAIGN_NOT_FOUND" }, { status: 404 });
    }
    const rawCmp = (cmpDocSnap.data() || {}) as Record<string, unknown>;
    if (rawCmp.tenantId && rawCmp.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json({ error: "CAMPAIGN_NOT_FOUND" }, { status: 404 });
    }
    const campaignOwnerId =
      typeof rawCmp.advertiserId === "string" ? rawCmp.advertiserId : "";
    if (!campaignOwnerId || campaignOwnerId !== proposal.advertiserId) {
      return NextResponse.json(
        { error: "PROPOSAL_CAMPAIGN_MISMATCH" },
        { status: 409 }
      );
    }
    if (guard.actorRole !== "ADMIN" && campaignOwnerId !== guard.actorUid) {
      return NextResponse.json(
        { error: "IDOR_FORBIDDEN_CAMPAIGN" },
        { status: 403 }
      );
    }
    if (proposal.creatorId === campaignOwnerId) {
      return NextResponse.json(
        { error: "SELF_ORDER_BLOCKED: Kendi kampanyanıza sipariş oluşturamazsınız." },
        { status: 403 }
      );
    }
    const cachedCampaign = await getLiveCampaignById(proposal.campaignId);
    const platform =
      ((rawCmp?.requestedPlatforms as OrderRecord["snapshot"]["platform"][] | undefined)?.[0]) ||
      cachedCampaign?.requestedPlatforms?.[0] ||
      "INSTAGRAM";

    const isPrepaidCampaign = rawCmp?.fundingModel === "PREPAID";
    const campaignCode =
      typeof rawCmp?.campaignCode === "string" && rawCmp.campaignCode
        ? rawCmp.campaignCode
        : proposal.campaignId;

    const preconditions: OrderWritePrecondition[] = [
      acceptPendingProposal(proposal.id, uniqueId),
    ];

    if (isPrepaidCampaign) {
      preconditions.push({
        ref: db.collection("influnex_campaigns").doc(proposal.campaignId),
        assert: (snap) => {
          if (!snap.exists) {
            throw new OrderConflictError("CAMPAIGN_NOT_FOUND");
          }
          const cmp = snap.data() as {
            advertiserId?: unknown;
            fundingModel?: unknown;
            fundingStatus?: unknown;
            status?: unknown;
            fundedAmountMinorUnits?: unknown;
            remainingAmountMinorUnits?: unknown;
          };
          if (
            cmp.advertiserId !== proposal.advertiserId ||
            cmp.fundingModel !== "PREPAID" ||
            cmp.fundingStatus !== "FUNDED" ||
            cmp.status !== "OPEN"
          ) {
            throw new OrderConflictError(
              "CAMPAIGN_NOT_FUNDED: Kampanya bütçesi onaylı ve açık durumda değil."
            );
          }
          const funded = Number(cmp.fundedAmountMinorUnits ?? 0);
          const remaining = Number(cmp.remainingAmountMinorUnits ?? 0);
          if (funded < remaining || remaining < proposal.priceMinorUnits) {
            throw new OrderConflictError(
              "INSUFFICIENT_CAMPAIGN_BUDGET: Kampanyada kalan garantili bütçe bu teklifi karşılamıyor."
            );
          }
        },
        patch: (snap) => {
          const cmp = snap.data() as {
            allocatedAmountMinorUnits?: unknown;
            remainingAmountMinorUnits?: unknown;
          };
          const nextAllocated =
            Number(cmp.allocatedAmountMinorUnits ?? 0) +
            proposal.priceMinorUnits;
          const nextRemaining =
            Number(cmp.remainingAmountMinorUnits ?? 0) -
            proposal.priceMinorUnits;
          return {
            allocatedAmountMinorUnits: nextAllocated,
            remainingAmountMinorUnits: nextRemaining,
            ...(nextRemaining <= 0 ? { status: "CLOSED" } : {}),
            updatedAt: new Date().toISOString(),
          };
        },
      });
    }

    const commissionBps = await resolveCreatorCommissionBps(
      db,
      proposal.creatorId
    );
    const orderAttribution = await resolveActorConversionAttribution(
      db,
      proposal.advertiserId,
      (guard.actorUid === proposal.advertiserId
        ? parsed.data.attribution
        : undefined) ?? rawCmp?.attribution
    );

    const order = await createAndPersistOrder(
      {
        id: uniqueId,
        sourceType: "CAMPAIGN_PROPOSAL",
        commissionBps,
        fundingSource: isPrepaidCampaign
          ? "CAMPAIGN_PREPAID_BUDGET"
          : "DIRECT_ORDER_TRANSFER",
        ...(isPrepaidCampaign
          ? { fundedFromCampaignCode: campaignCode, initialStatus: "PAID" }
          : {}),
        ...(orderAttribution ? { attribution: orderAttribution } : {}),
        campaignId: proposal.campaignId,
        proposalId: proposal.id,
        // The order belongs to the brand that received the proposal, even when an admin accepts it.
        advertiserId: proposal.advertiserId,
        advertiserBrandName:
          (typeof rawCmp?.brandName === "string" && rawCmp.brandName) ||
          cachedCampaign?.brandName ||
          parsed.data.advertiserBrandName,
        creatorId: proposal.creatorId,
        creatorUsername: proposal.creatorUsername,
        serviceId: `prp_srv_${proposal.id}`,
        serviceTitle:
          (typeof rawCmp?.title === "string" && rawCmp.title) ||
          cachedCampaign?.title ||
          "Kampanya İş Birliği",
        platform,
        grossAmountMinorUnits: proposal.priceMinorUnits,
        deliveryDays: proposal.deliveryDays,
        maxRevisions: 2,
        usageRights:
          (typeof rawCmp?.usageRights === "string" && rawCmp.usageRights) ||
          cachedCampaign?.usageRights ||
          "30 gün organik marka kanalı paylaşımı",
        paidAdsReuseAllowed: platform === "UGC",
        acceptedTermsVersion: parsed.data.acceptedTermsVersion,
      },
      preconditions
    );
    invalidateLiveStoreCache("influnex_campaigns");

    await recordApiMutationAudit({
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
  } catch (err) {
    if (err instanceof OrderConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof OrderPersistenceError) {
      console.error("[ORDER_CREATE_PERSIST_FAILED]", err.cause);
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    // Engine guards (self-order, invalid amount) describe a bad request in a bracketed code.
    if (err instanceof Error && err.message.startsWith("[")) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("[ORDER_CREATE_FAILED]", err);
    return NextResponse.json(
      {
        error:
          "Sipariş oluşturulamadı. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
