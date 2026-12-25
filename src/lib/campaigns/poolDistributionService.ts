import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  allocateNextOrderCodeBatch,
  buildOrderFirestorePayload,
  globalOrderEngine,
  OrderConflictError,
  OrderPersistenceError,
  sanitizeOrderDocId,
  stripUndefinedDeep,
} from "@/lib/orders/repository";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import type {
  CampaignRecord,
  OrderRecord,
  ProposalRecord,
  SupportedPlatform,
  UserRole,
} from "@/lib/types/domain";
import {
  allocateFollowerWeightedPool,
  DEFAULT_POOL_MAX_CREATOR_SHARE_PERCENT,
  MIN_SUB_ORDER_MINOR_UNITS,
  type PoolDistributionResult,
  PoolDistributionError,
  type PoolParticipantInput,
} from "./poolDistribution";
import {
  CampaignFundingForbiddenError,
  CampaignFundingValidationError,
  CampaignNotFoundError,
} from "./prepaidBudget";

export interface DistributeAllocationRequestItem {
  creatorId: string;
  includesUgc: boolean;
  proposalId?: string;
}

export interface DistributePrepaidPoolInput {
  poolBudgetMinorUnits?: number;
  ugcAddonMinorUnits?: number;
  maxCreatorSharePercent?: number;
  deliveryDays?: number;
  acceptedTermsVersion: string;
  allocations: DistributeAllocationRequestItem[];
}

export interface DistributePrepaidPoolOutput {
  campaign: CampaignRecord;
  orders: OrderRecord[];
  distribution: PoolDistributionResult;
  acceptedProposalIds: string[];
}

function parseDeliveryDeadlineDays(deliveryDeadline: string | undefined): number {
  if (!deliveryDeadline) return 5;
  const targetMs = Date.parse(deliveryDeadline);
  if (Number.isNaN(targetMs)) return 5;
  const diffDays = Math.ceil((targetMs - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(1, Math.min(60, diffDays));
}

export async function distributePrepaidCampaignPool(params: {
  campaignId: string;
  actorUid: string;
  actorRole: UserRole;
  input: DistributePrepaidPoolInput;
}): Promise<DistributePrepaidPoolOutput> {
  const db = getInfluNexAdminServices().firestore;
  const campaignRef = db
    .collection("influnex_campaigns")
    .doc(params.campaignId);

  const preSnap = await campaignRef.get();
  if (!preSnap.exists) {
    throw new CampaignNotFoundError();
  }
  const preCmp = preSnap.data() as Partial<CampaignRecord>;
  if (preCmp.tenantId && preCmp.tenantId !== INFLUNEX_TENANT_ID) {
    throw new CampaignNotFoundError();
  }

  const isAdmin = params.actorRole === "ADMIN";
  const isOwner = preCmp.advertiserId === params.actorUid;
  if (!isAdmin && !isOwner) {
    throw new CampaignFundingForbiddenError("IDOR_FORBIDDEN_CAMPAIGN_ACCESS");
  }

  if (
    preCmp.fundingModel !== "PREPAID" ||
    preCmp.fundingStatus !== "FUNDED" ||
    preCmp.status !== "OPEN"
  ) {
    throw new OrderConflictError(
      "CAMPAIGN_NOT_FUNDED: Yalnızca bütçesi onaylı ve açık ön ödemeli kampanyalar takipçiye göre dağıtılabilir."
    );
  }

  const preRemaining = Number(preCmp.remainingAmountMinorUnits ?? 0);
  const requestedBudget = params.input.poolBudgetMinorUnits ?? preRemaining;
  if (requestedBudget < MIN_SUB_ORDER_MINOR_UNITS) {
    throw new CampaignFundingValidationError(
      "Dağıtılacak havuz tutarı en az 100 TL olmalıdır."
    );
  }
  if (requestedBudget > preRemaining) {
    const reqTl = Math.round(requestedBudget / 100).toLocaleString("tr-TR");
    const remTl = Math.round(preRemaining / 100).toLocaleString("tr-TR");
    throw new CampaignFundingValidationError(
      `Dağıtılmak istenen bütçe (${reqTl} TL), kampanyada kalan garantili bütçeyi (${remTl} TL) aşıyor.`
    );
  }

  const uniqueCreatorIds = new Set<string>();
  for (const item of params.input.allocations) {
    if (item.creatorId === preCmp.advertiserId) {
      throw new CampaignFundingValidationError(
        "Kampanya sahibi kendi hesabına bütçe dağıtamaz."
      );
    }
    if (uniqueCreatorIds.has(item.creatorId)) {
      throw new CampaignFundingValidationError(
        "Aynı içerik üreticisi dağıtım listesinde birden fazla seçilemez."
      );
    }
    uniqueCreatorIds.add(item.creatorId);
  }

  const orderCodes = await allocateNextOrderCodeBatch(
    params.input.allocations.length
  );
  const profileRefs = params.input.allocations.map((item) =>
    db.collection("influnex_publicCreatorProfiles").doc(item.creatorId)
  );
  const proposalRefs = params.input.allocations.map((item) =>
    item.proposalId
      ? db.collection("influnex_proposals").doc(item.proposalId)
      : null
  );

  const ordersCol = db.collection("influnex_orders");
  const eventsCol = db.collection("influnex_orderEvents");
  const now = new Date().toISOString();
  const baseTs = Date.now();

  try {
    const result = await db.runTransaction(async (tx) => {
      // Phase 1: all transactional reads before any write
      const cmpSnap = await tx.get(campaignRef);
      if (!cmpSnap.exists) {
        throw new CampaignNotFoundError();
      }
      const cmp = cmpSnap.data() as CampaignRecord;
      if (
        cmp.fundingModel !== "PREPAID" ||
        cmp.fundingStatus !== "FUNDED" ||
        cmp.status !== "OPEN"
      ) {
        throw new OrderConflictError(
          "CAMPAIGN_NOT_FUNDED: Kampanya bu sırada kapatılmış veya bütçe durumu değişmiş."
        );
      }

      const liveRemaining = Number(cmp.remainingAmountMinorUnits ?? 0);
      const targetPoolMinor = params.input.poolBudgetMinorUnits ?? liveRemaining;
      if (targetPoolMinor > liveRemaining || targetPoolMinor < MIN_SUB_ORDER_MINOR_UNITS) {
        throw new OrderConflictError(
          "INSUFFICIENT_CAMPAIGN_BUDGET: Kampanyada kalan garantili bütçe bu dağıtımı karşılamıyor."
        );
      }

      const profileSnaps = await Promise.all(
        profileRefs.map((ref) => tx.get(ref))
      );
      const proposalSnaps = await Promise.all(
        proposalRefs.map((ref) => (ref ? tx.get(ref) : Promise.resolve(null)))
      );

      // Phase 2: validate creators, proposals & compute exact allocations using server follower counts
      const participants: PoolParticipantInput[] = [];
      for (let idx = 0; idx < params.input.allocations.length; idx += 1) {
        const item = params.input.allocations[idx]!;
        const profSnap = profileSnaps[idx]!;
        if (!profSnap.exists) {
          throw new CampaignFundingValidationError(
            `İçerik üreticisi profili bulunamadı (${item.creatorId}).`
          );
        }
        const prof = profSnap.data() as Record<string, unknown>;
        if (prof.tenantId && prof.tenantId !== INFLUNEX_TENANT_ID) {
          throw new CampaignFundingValidationError(
            `İçerik üreticisi profiline erişilemiyor (${item.creatorId}).`
          );
        }
        if (prof.status !== "APPROVED") {
          throw new CampaignFundingValidationError(
            `Yalnızca onaylı vitrin üreticilerine dağıtım yapılabilir (@${String(prof.username || item.creatorId)}).`
          );
        }
        const username =
          typeof prof.username === "string" ? prof.username.trim().toLowerCase() : "";
        if (!username) {
          throw new CampaignFundingValidationError(
            `Üretici kullanıcı adı eksik (${item.creatorId}).`
          );
        }
        const displayName =
          typeof prof.displayName === "string" && prof.displayName.trim()
            ? prof.displayName.trim()
            : username;
        const followersCount = Number(prof.totalFollowers ?? 0);

        const propSnap = proposalSnaps[idx];
        if (item.proposalId) {
          if (!propSnap || !propSnap.exists) {
            throw new CampaignFundingValidationError(
              `Bağlı başvuru bulunamadı (${item.proposalId}).`
            );
          }
          const propData = propSnap.data() as Partial<ProposalRecord>;
          if (
            propData.campaignId !== cmp.id ||
            propData.creatorId !== item.creatorId
          ) {
            throw new CampaignFundingValidationError(
              `Başvuru kaydı seçilen kampanya veya üreticiyle eşleşmiyor (${item.proposalId}).`
            );
          }
          if (propData.status !== "PENDING") {
            throw new OrderConflictError(
              `PROPOSAL_ALREADY_PROCESSED: Başvuru daha önce işlenmiş (${item.proposalId}).`
            );
          }
        }

        participants.push({
          creatorId: item.creatorId,
          creatorUsername: username,
          creatorDisplayName: displayName,
          followersCount,
          includesUgc: item.includesUgc,
          ...(item.proposalId ? { proposalId: item.proposalId } : {}),
        });
      }

      const ugcAddonMinorUnits =
        params.input.ugcAddonMinorUnits ??
        Number(cmp.poolUgcAddonMinorUnits ?? 0);
      const maxCreatorSharePercent =
        params.input.maxCreatorSharePercent ??
        Number(
          cmp.poolMaxCreatorSharePercent ?? DEFAULT_POOL_MAX_CREATOR_SHARE_PERCENT
        );

      const distribution = allocateFollowerWeightedPool({
        totalPoolMinorUnits: targetPoolMinor,
        ugcAddonMinorUnits,
        maxCreatorSharePercent,
        participants,
      });

      const cmpCode = cmp.campaignCode || cmp.id;
      const cmpPlatform = (cmp.requestedPlatforms?.[0] || "INSTAGRAM") as SupportedPlatform;
      const deliveryDays =
        params.input.deliveryDays ?? parseDeliveryDeadlineDays(cmp.deliveryDeadline);
      const engine = new OrderStateMachineEngine();
      const createdOrders: OrderRecord[] = [];
      const orderEventWrites: Array<{
        ref: ReturnType<typeof eventsCol.doc>;
        data: Record<string, unknown>;
      }> = [];
      const acceptedProposalIds: string[] = [];

      for (let idx = 0; idx < distribution.allocations.length; idx += 1) {
        const alloc = distribution.allocations[idx]!;
        const orderId = `ord_${baseTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        const orderCode = orderCodes[idx]!;
        const platform: SupportedPlatform =
          alloc.includesUgc && cmpPlatform === "UGC" ? "UGC" : cmpPlatform;
        const serviceTitle = alloc.includesUgc
          ? `${cmp.title} (Havuz + UGC)`
          : `${cmp.title} (Takipçi Havuzu)`;

        const ord = engine.createOrder({
          id: orderId,
          orderCode,
          sourceType: "CAMPAIGN_PROPOSAL",
          fundingSource: "CAMPAIGN_PREPAID_BUDGET",
          fundedFromCampaignCode: cmpCode,
          initialStatus: "PAID",
          campaignId: cmp.id,
          ...(alloc.proposalId ? { proposalId: alloc.proposalId } : {}),
          advertiserId: cmp.advertiserId,
          advertiserBrandName: cmp.brandName,
          creatorId: alloc.creatorId,
          creatorUsername: alloc.creatorUsername,
          serviceId: alloc.proposalId
            ? `prp_srv_${alloc.proposalId}`
            : `pool_srv_${cmp.id}_${alloc.creatorId}`,
          serviceTitle,
          platform,
          grossAmountMinorUnits: alloc.totalGrossMinorUnits,
          deliveryDays,
          maxRevisions: 2,
          usageRights: cmp.usageRights || "30 gün organik marka kanalı paylaşımı",
          paidAdsReuseAllowed: alloc.includesUgc || cmpPlatform === "UGC",
          acceptedTermsVersion: params.input.acceptedTermsVersion,
          ...(cmp.attribution ? { attribution: cmp.attribution } : {}),
        });
        createdOrders.push(ord);

        const evts = engine.getOrderEvents(orderId);
        evts.forEach((evt, evtIdx) => {
          const evtTs = Date.parse(evt.createdAt) || baseTs;
          const docId = sanitizeOrderDocId(
            `${orderId}_${evtTs}_${evtIdx}_${evt.newStatus}`
          );
          orderEventWrites.push({
            ref: eventsCol.doc(docId),
            data: stripUndefinedDeep({
              ...evt,
              id: docId,
              tenantId: INFLUNEX_TENANT_ID,
            }),
          });
        });

        if (alloc.proposalId) {
          acceptedProposalIds.push(alloc.proposalId);
        }
      }

      // Phase 3: atomic transactional writes
      const nextAllocated =
        Number(cmp.allocatedAmountMinorUnits ?? 0) +
        distribution.totalGrossMinorUnits;
      const nextRemaining = liveRemaining - distribution.totalGrossMinorUnits;
      const nextCampaign: CampaignRecord = {
        ...cmp,
        campaignCode: cmpCode,
        distributionMode: cmp.distributionMode || "FOLLOWER_POOL",
        poolUgcAddonMinorUnits: ugcAddonMinorUnits,
        poolMaxCreatorSharePercent: maxCreatorSharePercent,
        allocatedAmountMinorUnits: nextAllocated,
        remainingAmountMinorUnits: nextRemaining,
        status: nextRemaining <= 0 ? "CLOSED" : "OPEN",
        updatedAt: now,
      };
      tx.set(campaignRef, stripUndefinedDeep(nextCampaign), { merge: true });

      for (const ord of createdOrders) {
        tx.set(ordersCol.doc(ord.id), buildOrderFirestorePayload(ord), {
          merge: true,
        });
      }
      for (const evtWrite of orderEventWrites) {
        tx.set(evtWrite.ref, evtWrite.data);
      }
      for (let idx = 0; idx < distribution.allocations.length; idx += 1) {
        const alloc = distribution.allocations[idx]!;
        const propRef = proposalRefs[idx];
        const ord = createdOrders[idx]!;
        if (propRef && alloc.proposalId) {
          tx.set(
            propRef,
            stripUndefinedDeep({
              status: "ACCEPTED",
              orderId: ord.id,
              allocatedMinorUnits: alloc.totalGrossMinorUnits,
              acceptedAt: now,
            }),
            { merge: true }
          );
        }
      }

      return {
        campaign: nextCampaign,
        orders: createdOrders,
        distribution,
        acceptedProposalIds,
      };
    });

    for (const ord of result.orders) {
      globalOrderEngine.hydrateOrder(ord, true);
    }
    invalidateLiveStoreCache("influnex_campaigns");
    invalidateLiveStoreCache("influnex_orders");
    return result;
  } catch (error) {
    if (
      error instanceof CampaignNotFoundError ||
      error instanceof CampaignFundingForbiddenError ||
      error instanceof CampaignFundingValidationError ||
      error instanceof OrderConflictError
    ) {
      throw error;
    }
    if (error instanceof PoolDistributionError) {
      throw new CampaignFundingValidationError(error.message);
    }
    throw new OrderPersistenceError(error);
  }
}
