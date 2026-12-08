import { NextResponse } from "next/server";
import {
  getLiveCampaignById,
  invalidateLiveStoreCache,
  normalizeServiceRecord,
} from "@/lib/data/liveStore";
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

      const order = await createAndPersistOrder({
        id: uniqueId,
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

    const campaign = await getLiveCampaignById(proposal.campaignId);
    const platform = campaign?.requestedPlatforms?.[0] || "INSTAGRAM";

    const order = await createAndPersistOrder({
      id: uniqueId,
      sourceType: "CAMPAIGN_PROPOSAL",
      campaignId: proposal.campaignId,
      proposalId: proposal.id,
      // The order belongs to the brand that received the proposal, even when an admin accepts it.
      advertiserId: proposal.advertiserId,
      advertiserBrandName: campaign?.brandName || parsed.data.advertiserBrandName,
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
    }, [acceptPendingProposal(proposal.id, uniqueId)]);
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
