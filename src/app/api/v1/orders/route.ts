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
 * Marks a pending proposal as accepted for `orderId`. The check and the write
 * share one transaction, so the same proposal can never become two orders.
 */
async function claimPendingProposal(
  proposalId: string,
  orderId: string
): Promise<ProposalRecord> {
  const db = getInfluNexAdminServices().firestore;
  const proposalRef = db.collection("influnex_proposals").doc(proposalId);
  const acceptance = {
    status: "ACCEPTED" as const,
    orderId,
    acceptedAt: new Date().toISOString(),
  };

  const readPending = (snap: {
    exists: boolean;
    id: string;
    data: () => unknown;
  }): ProposalRecord => {
    if (!snap.exists) {
      throw new OrderConflictError("PROPOSAL_NOT_FOUND");
    }
    const data = snap.data() as Omit<ProposalRecord, "id">;
    if (data.tenantId && data.tenantId !== INFLUNEX_TENANT_ID) {
      throw new OrderConflictError("PROPOSAL_NOT_FOUND");
    }
    if (data.status !== "PENDING") {
      throw new OrderConflictError(
        "PROPOSAL_ALREADY_PROCESSED: Bu teklif daha önce siparişe dönüştürülmüş veya kapatılmış."
      );
    }
    return { ...data, id: snap.id };
  };

  if (typeof db.runTransaction === "function") {
    return db.runTransaction(async (tx) => {
      const proposal = readPending(await tx.get(proposalRef));
      tx.set(proposalRef, acceptance, { merge: true });
      return proposal;
    });
  }
  const proposal = readPending(await proposalRef.get());
  await proposalRef.set(acceptance, { merge: true });
  return proposal;
}

async function releaseProposalClaim(proposalId: string): Promise<void> {
  try {
    await getInfluNexAdminServices()
      .firestore.collection("influnex_proposals")
      .doc(proposalId)
      .set(
        { status: "PENDING", orderId: null, acceptedAt: null },
        { merge: true }
      );
  } catch (error) {
    console.error("[PROPOSAL_CLAIM_RELEASE_FAILED]", proposalId, error);
  }
}

/** Builds the order on a throwaway engine and stores it; nothing is kept in memory if the save fails. */
async function createAndPersistOrder(
  input: Omit<CreateOrderInput, "orderCode">
): Promise<OrderRecord> {
  const orderCode = await allocateNextOrderCode();
  const engine = new OrderStateMachineEngine();
  const order = engine.createOrder({ ...input, orderCode });
  await persistOrderAndEffects({
    order,
    events: engine.getOrderEvents(order.id),
    expectedPreviousStatus: null,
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
  let claimedProposalId: string | undefined;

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
    const storedProposal = proposalSnap.data() as Omit<ProposalRecord, "id">;
    if (
      guard.actorRole !== "ADMIN" &&
      storedProposal.advertiserId !== guard.actorUid
    ) {
      return NextResponse.json(
        { error: "IDOR_FORBIDDEN_PROPOSAL" },
        { status: 403 }
      );
    }

    const proposal = await claimPendingProposal(proposalId, uniqueId);
    claimedProposalId = proposal.id;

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
    });
    claimedProposalId = undefined;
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
    // The proposal was claimed but no order exists for it: make it acceptable again.
    if (claimedProposalId) await releaseProposalClaim(claimedProposalId);

    if (err instanceof OrderConflictError) {
      const status = err.message === "PROPOSAL_NOT_FOUND" ? 404 : 409;
      return NextResponse.json({ error: err.message }, { status });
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
