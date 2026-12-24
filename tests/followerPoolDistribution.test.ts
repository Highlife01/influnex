import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore, fakeStorageBucket } = await import(
    "./helpers/fakeAdmin"
  );
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
    getInfluNexAdminStorageBucket: () => fakeStorageBucket,
  };
});

import { POST as distributeCampaignPool } from "@/app/api/v1/campaigns/[id]/distribute/route";
import { POST as submitCampaignFunding } from "@/app/api/v1/campaigns/[id]/funding/route";
import { POST as createCampaign } from "@/app/api/v1/campaigns/route";
import { POST as transitionOrder } from "@/app/api/v1/orders/[id]/route";
import { POST as submitProposal } from "@/app/api/v1/proposals/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import {
  allocateFollowerWeightedPool,
  PoolDistributionError,
  summarizePoolCommissionSplit,
} from "@/lib/campaigns/poolDistribution";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import type { CampaignRecord, OrderRecord } from "@/lib/types/domain";
import {
  failWritesTo,
  jsonRequest,
  listDocs,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  seedReceiptFile,
  signInAs,
} from "./helpers/fakeAdmin";

const VALID_SENDER_IBAN = "TR330006100519786457841326";

function seedApprovedCreatorWithFollowers(
  creatorId: string,
  username: string,
  totalFollowers: number
) {
  seedDoc("influnex_publicCreatorProfiles", creatorId, {
    id: creatorId,
    tenantId: "influnex",
    username,
    displayName: username.toUpperCase(),
    citySlug: "istanbul",
    cityNameTr: "İstanbul",
    categorySlugs: ["guzellik"],
    totalFollowers,
    status: "APPROVED",
  });
}

async function createAndFund100kPoolCampaign(advId = "adv_1") {
  signInAs(advId, "ADVERTISER");
  const createRes = await createCampaign(
    jsonRequest("/api/v1/campaigns", {
      title: "100 Bin TL Takipçi Ağırlıklı Havuz Kampanyası",
      brandName: "Anadolu Kozmetik",
      description:
        "100.000 TL ön ödemeli havuzdan takipçiye göre dağıtılacak yeni serum kampanyası.",
      productOrService: "Hyaluronik Nem Serumu",
      targetCountryCode: "TR",
      targetAudience: "18-40 yaş bakım odaklı kitle",
      requestedPlatforms: ["INSTAGRAM"],
      requestedContentType: "Instagram Reels + Hikâye",
      categorySlug: "guzellik",
      campaignType: "PAID",
      fundingModel: "PREPAID",
      distributionMode: "FOLLOWER_POOL",
      poolUgcAddonMinorUnits: 150_000, // +1.500 TL
      poolMaxCreatorSharePercent: 25,
      budgetMinorUnits: 10_000_000, // 100.000 TL
      currency: "TRY",
      minFollowers: 2000,
      deliveryDeadline: "2026-12-30",
      applicationDeadline: "2026-12-20",
      requiresProductSampleShipping: true,
      usageRights: "30 gün organik marka kanalı paylaşımı",
      brandRules: "Ticaret Bakanlığı #reklam etiketi zorunludur.",
    })
  );
  expect(createRes.status).toBe(201);
  const created = (await createRes.json()) as CampaignRecord;
  expect(created.distributionMode).toBe("FOLLOWER_POOL");
  expect(created.poolUgcAddonMinorUnits).toBe(150_000);
  expect(created.poolMaxCreatorSharePercent).toBe(25);

  signInAs(advId, "ADVERTISER");
  const subRes = await submitCampaignFunding(
    jsonRequest(`/api/v1/campaigns/${created.id}/funding`, {
      action: "SUBMIT_FUNDING_REF",
      bankTransactionRef: "FAST-100K-POOL-1",
      senderIban: VALID_SENDER_IBAN,
      senderName: "Anadolu Kozmetik A.Ş.",
      receiptFilePath: (() => {
        const path = `influnex/private/receipts/${advId}/${created.id}/dekont.pdf`;
        seedReceiptFile(path);
        return path;
      })(),
    }),
    { params: Promise.resolve({ id: created.id }) }
  );
  expect(subRes.status).toBe(200);

  signInAs("admin_1", "ADMIN");
  const appRes = await submitCampaignFunding(
    jsonRequest(`/api/v1/campaigns/${created.id}/funding`, {
      action: "APPROVE_FUNDING",
      receivedAmountMinorUnits: 10_000_000,
    }),
    { params: Promise.resolve({ id: created.id }) }
  );
  expect(appRes.status).toBe(200);
  return ((await appRes.json()) as { campaign: CampaignRecord }).campaign;
}

describe("Follower-weighted campaign pool distribution (Approach 2)", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  it("splits 100,000 TL exactly as 85,000 TL creator net / 15,000 TL platform, reserves +1,500 TL UGC add-ons, caps mega creators, and preserves exact kuruş sums", () => {
    const split = summarizePoolCommissionSplit(10_000_000);
    expect(split.creatorPoolMinorUnits).toBe(8_500_000); // 85.000 TL
    expect(split.platformCommissionMinorUnits).toBe(1_500_000); // 15.000 TL

    const res = allocateFollowerWeightedPool({
      totalPoolMinorUnits: 10_000_000, // 100.000 TL
      ugcAddonMinorUnits: 150_000, // +1.500 TL
      maxCreatorSharePercent: 25,
      participants: [
        {
          creatorId: "c1",
          creatorUsername: "nano",
          creatorDisplayName: "Nano",
          followersCount: 10_000,
          includesUgc: true,
        },
        {
          creatorId: "c2",
          creatorUsername: "mikro",
          creatorDisplayName: "Mikro",
          followersCount: 40_000,
          includesUgc: true,
        },
        {
          creatorId: "c3",
          creatorUsername: "orta",
          creatorDisplayName: "Orta",
          followersCount: 100_000,
          includesUgc: false,
        },
        {
          creatorId: "c4",
          creatorUsername: "makro1",
          creatorDisplayName: "Makro 1",
          followersCount: 300_000,
          includesUgc: false,
        },
        {
          creatorId: "c5",
          creatorUsername: "mega",
          creatorDisplayName: "Mega",
          followersCount: 2_000_000,
          includesUgc: false,
        },
      ],
    });

    expect(res.totalUgcAddonMinorUnits).toBe(300_000); // 2 * 1.500 TL = 3.000 TL
    expect(res.totalReachPoolMinorUnits).toBe(9_700_000); // 97.000 TL
    expect(res.totalGrossMinorUnits).toBe(10_000_000);
    expect(
      res.allocations.reduce((s, a) => s + a.totalGrossMinorUnits, 0)
    ).toBe(10_000_000);
    expect(
      res.allocations.reduce((s, a) => s + a.creatorNetMinorUnits, 0)
    ).toBe(res.totalCreatorNetMinorUnits);
    expect(
      res.allocations.reduce((s, a) => s + a.platformCommissionMinorUnits, 0)
    ).toBe(res.totalPlatformCommissionMinorUnits);
    expect(
      res.totalCreatorNetMinorUnits + res.totalPlatformCommissionMinorUnits
    ).toBe(10_000_000);

    // Mega creator must be capped at 25% of the 97.000 TL reach pool (24.250 TL) instead of swallowing >50%
    const mega = res.allocations.find((a) => a.creatorId === "c5")!;
    expect(mega.wasCapped).toBe(true);
    expect(mega.reachAllocationMinorUnits).toBe(2_425_000);
    expect(mega.ugcAddonMinorUnits).toBe(0);

    // Micro UGC creators still got their fixed 1.500 TL UGC add-on + reach share
    const nano = res.allocations.find((a) => a.creatorId === "c1")!;
    expect(nano.ugcAddonMinorUnits).toBe(150_000);
    expect(nano.totalGrossMinorUnits).toBeGreaterThan(150_000);

    // Every single order obeys 85% / 15% exact invariant
    for (const a of res.allocations) {
      expect(a.creatorNetMinorUnits + a.platformCommissionMinorUnits).toBe(
        a.totalGrossMinorUnits
      );
    }
  });

  it("relaxes cap mathematically only when participant count is smaller than 100/cap and rejects over-allocated UGC add-ons", () => {
    const twoCreatorPool = allocateFollowerWeightedPool({
      totalPoolMinorUnits: 1_000_000, // 10.000 TL
      ugcAddonMinorUnits: 150_000,
      maxCreatorSharePercent: 25,
      participants: [
        {
          creatorId: "a",
          creatorUsername: "a",
          creatorDisplayName: "A",
          followersCount: 10_000,
          includesUgc: true,
        },
        {
          creatorId: "b",
          creatorUsername: "b",
          creatorDisplayName: "B",
          followersCount: 90_000,
          includesUgc: false,
        },
      ],
    });
    expect(twoCreatorPool.effectiveMaxSharePercent).toBe(50);
    expect(
      twoCreatorPool.allocations.reduce((s, x) => s + x.totalGrossMinorUnits, 0)
    ).toBe(1_000_000);

    expect(() =>
      allocateFollowerWeightedPool({
        totalPoolMinorUnits: 250_000, // 2.500 TL
        ugcAddonMinorUnits: 150_000, // 2 * 1.500 = 3.000 TL > 2.500 TL
        participants: [
          {
            creatorId: "a",
            creatorUsername: "a",
            creatorDisplayName: "A",
            followersCount: 10_000,
            includesUgc: true,
          },
          {
            creatorId: "b",
            creatorUsername: "b",
            creatorDisplayName: "B",
            followersCount: 20_000,
            includesUgc: true,
          },
        ],
      })
    ).toThrow(PoolDistributionError);
  });

  it("rejects FOLLOWER_POOL on non-prepaid campaigns", async () => {
    signInAs("adv_1", "ADVERTISER");
    const res = await createCampaign(
      jsonRequest("/api/v1/campaigns", {
        title: "Postpaid havuz denemesi engellenmeli",
        brandName: "Test Marka",
        description:
          "Bu ilan ücretsiz modelde açılıp havuz dağıtımı istememeli.",
        productOrService: "Serum",
        targetCountryCode: "TR",
        targetAudience: "18-40 yaş",
        requestedPlatforms: ["INSTAGRAM"],
        requestedContentType: "Reels",
        categorySlug: "guzellik",
        campaignType: "PAID",
        fundingModel: "POSTPAID_PER_ORDER",
        distributionMode: "FOLLOWER_POOL",
        budgetMinorUnits: 500_000,
        currency: "TRY",
        minFollowers: 1000,
        deliveryDeadline: "2026-12-30",
        applicationDeadline: "2026-12-20",
        requiresProductSampleShipping: true,
        usageRights: "30 gün organik marka kanalı paylaşımı",
        brandRules: "Ticaret Bakanlığı #reklam etiketi zorunludur.",
      })
    );
    expect(res.status).toBe(400);
  });

  it("atomically distributes a funded PREPAID campaign using verified Firestore follower counts, accepts linked proposals, creates sequential PAID sub-orders, and returns refunds cleanly to the pool", async () => {
    const campaign = await createAndFund100kPoolCampaign("adv_1");

    seedApprovedCreatorWithFollowers("cr_nano", "nano-ceylin", 10_000);
    seedApprovedCreatorWithFollowers("cr_mid", "mid-elif", 100_000);
    seedApprovedCreatorWithFollowers("cr_makro", "makro-defne", 400_000);
    seedApprovedCreatorWithFollowers("cr_mega", "mega-ekin", 1_600_000);
    seedDoc("influnex_publicCreatorProfiles", "cr_unapproved", {
      id: "cr_unapproved",
      tenantId: "influnex",
      username: "pending-user",
      displayName: "Pending User",
      totalFollowers: 50_000,
      status: "PENDING_REVIEW",
    });

    // Creator Nano sends a pending proposal
    signInAs("cr_nano", "CREATOR");
    const propRes = await submitProposal(
      jsonRequest("/api/v1/proposals", {
        campaignId: campaign.id,
        creatorUsername: "nano-ceylin",
        creatorDisplayName: "Ceylin Nano",
        priceMinorUnits: 200_000,
        deliveryDays: 4,
        pitchMessage: "Havuz kampanyanız için günlük rutin Reels çekebilirim.",
      })
    );
    expect(propRes.status).toBe(201);
    const proposalNano = (await propRes.json()) as { id: string };

    // IDOR: another advertiser cannot distribute
    signInAs("adv_intruder", "ADVERTISER");
    const idorRes = await distributeCampaignPool(
      jsonRequest(`/api/v1/campaigns/${campaign.id}/distribute`, {
        allocations: [{ creatorId: "cr_nano", includesUgc: true }],
      }),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(idorRes.status).toBe(403);

    // Unapproved creator cannot receive allocation
    signInAs("adv_1", "ADVERTISER");
    const unapprovedRes = await distributeCampaignPool(
      jsonRequest(`/api/v1/campaigns/${campaign.id}/distribute`, {
        allocations: [{ creatorId: "cr_unapproved", includesUgc: false }],
      }),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(unapprovedRes.status).toBe(400);

    // Distribute 60.000 TL first (leaving 40.000 TL in pool) across 4 verified creators
    signInAs("adv_1", "ADVERTISER");
    const distRes = await distributeCampaignPool(
      jsonRequest(`/api/v1/campaigns/${campaign.id}/distribute`, {
        poolBudgetMinorUnits: 6_000_000, // 60.000 TL
        ugcAddonMinorUnits: 150_000, // +1.500 TL
        maxCreatorSharePercent: 35,
        deliveryDays: 6,
        allocations: [
          {
            creatorId: "cr_nano",
            includesUgc: true,
            proposalId: proposalNano.id,
          },
          { creatorId: "cr_mid", includesUgc: true },
          { creatorId: "cr_makro", includesUgc: false },
          { creatorId: "cr_mega", includesUgc: false },
        ],
      }),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(distRes.status).toBe(201);
    const distBody = (await distRes.json()) as {
      campaign: CampaignRecord;
      orders: OrderRecord[];
      acceptedProposalIds: string[];
    };

    expect(distBody.orders).toHaveLength(4);
    expect(distBody.acceptedProposalIds).toEqual([proposalNano.id]);
    expect(distBody.campaign.allocatedAmountMinorUnits).toBe(6_000_000);
    expect(distBody.campaign.remainingAmountMinorUnits).toBe(4_000_000);
    expect(distBody.campaign.status).toBe("OPEN");

    const orderCodes = distBody.orders.map((o) => o.orderCode);
    expect(new Set(orderCodes).size).toBe(4);
    for (const o of distBody.orders) {
      expect(o.status).toBe("PAID");
      expect(o.fundingSource).toBe("CAMPAIGN_PREPAID_BUDGET");
      expect(o.fundedFromCampaignCode).toBe(campaign.campaignCode);
    }

    // Linked proposal becomes ACCEPTED with exact allocated sum
    const nanoOrd = distBody.orders.find((o) => o.creatorId === "cr_nano")!;
    expect(readDoc("influnex_proposals", proposalNano.id)).toMatchObject({
      status: "ACCEPTED",
      orderId: nanoOrd.id,
      allocatedMinorUnits: nanoOrd.snapshot.grossAmountMinorUnits,
    });

    // Refunding one distributed sub-order returns funds back to the remaining campaign pool
    signInAs("admin_1", "ADMIN");
    await transitionOrder(
      jsonRequest(`/api/v1/orders/${nanoOrd.id}`, {
        targetStatus: "REFUND_PENDING",
        reason: "Yayıncı çekimi iptal etti, tutar havuza dönüyor.",
      }),
      { params: Promise.resolve({ id: nanoOrd.id }) }
    );
    signInAs("admin_1", "ADMIN");
    const refRes = await transitionOrder(
      jsonRequest(`/api/v1/orders/${nanoOrd.id}`, {
        targetStatus: "REFUNDED",
        reason: "Havuza iade tamamlandı.",
        bankTransactionRef: `POOL-REL-${nanoOrd.orderCode}`,
      }),
      { params: Promise.resolve({ id: nanoOrd.id }) }
    );
    expect(refRes.status).toBe(200);
    expect(readDoc("influnex_campaigns", campaign.id)).toMatchObject({
      allocatedAmountMinorUnits: 6_000_000 - nanoOrd.snapshot.grossAmountMinorUnits,
      remainingAmountMinorUnits: 4_000_000 + nanoOrd.snapshot.grossAmountMinorUnits,
      status: "OPEN",
    });

    // Atomic failure check: if Firestore order write fails, campaign remaining balance must remain untouched
    failWritesTo("influnex_orders");
    const preFailCampaign = readDoc("influnex_campaigns", campaign.id);
    signInAs("adv_1", "ADVERTISER");
    const failRes = await distributeCampaignPool(
      jsonRequest(`/api/v1/campaigns/${campaign.id}/distribute`, {
        poolBudgetMinorUnits: 1_000_000,
        allocations: [{ creatorId: "cr_mid", includesUgc: false }],
      }),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(failRes.status).toBe(503);
    expect(readDoc("influnex_campaigns", campaign.id)).toEqual(preFailCampaign);
    expect(listDocs("influnex_orders")).toHaveLength(4);
  });
});
