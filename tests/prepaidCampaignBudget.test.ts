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

import { POST as submitCampaignFunding } from "@/app/api/v1/campaigns/[id]/funding/route";
import {
  GET as getCampaigns,
  POST as createCampaign,
} from "@/app/api/v1/campaigns/route";
import { POST as transitionOrder } from "@/app/api/v1/orders/[id]/route";
import { POST as createOrder } from "@/app/api/v1/orders/route";
import { POST as submitProposal } from "@/app/api/v1/proposals/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import type { CampaignRecord, OrderRecord } from "@/lib/types/domain";
import {
  jsonRequest,
  listDocs,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  seedReceiptFile,
  signInAs,
} from "./helpers/fakeAdmin";

const VALID_SENDER_IBAN = "TR330006100519786457841326";

function campaignReceiptPath(campaignId: string, advertiserId = "adv_1"): string {
  const path = `influnex/private/receipts/${advertiserId}/${campaignId}/dekont.pdf`;
  seedReceiptFile(path);
  return path;
}

function seedApprovedCreator(creatorId: string, username: string) {
  seedDoc("influnex_publicCreatorProfiles", creatorId, {
    id: creatorId,
    tenantId: "influnex",
    username,
    displayName: username.toUpperCase(),
    citySlug: "istanbul",
    cityNameTr: "İstanbul",
    categorySlugs: ["guzellik"],
    status: "APPROVED",
  });
}

function makeCampaignPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: "10 Bin TL Ön Ödemeli Kozmetik Lansmanı",
    brandName: "Bade Natural",
    description:
      "Yeni seri serum tanıtımı için içerik üreticileriyle iş birliği yapılacaktır.",
    productOrService: "C Vitamini Aydınlatıcı Serum",
    targetCountryCode: "TR",
    targetAudience: "18-40 yaş cilt bakımı ilgilileri",
    requestedPlatforms: ["INSTAGRAM"],
    requestedContentType: "Instagram Reels + 2 Story",
    categorySlug: "guzellik",
    campaignType: "PAID",
    fundingModel: "PREPAID",
    budgetMinorUnits: 1_000_000, // 10.000 TL
    currency: "TRY",
    minFollowers: 2000,
    deliveryDeadline: "2026-12-30",
    applicationDeadline: "2026-12-20",
    requiresProductSampleShipping: true,
    usageRights: "30 gün organik marka kanalı paylaşımı",
    brandRules: "Ticaret Bakanlığı #reklam etiketi zorunludur.",
    ...overrides,
  };
}

async function createAndFund10kCampaign(
  advId = "adv_1",
  bankRef = "FAST-10000-REF1"
) {
  signInAs(advId, "ADVERTISER");
  const createRes = await createCampaign(
    jsonRequest("/api/v1/campaigns", makeCampaignPayload())
  );
  expect(createRes.status).toBe(201);
  const created = (await createRes.json()) as CampaignRecord;

  signInAs(advId, "ADVERTISER");
  const subRes = await submitCampaignFunding(
    jsonRequest(`/api/v1/campaigns/${created.id}/funding`, {
      action: "SUBMIT_FUNDING_REF",
      bankTransactionRef: bankRef,
      senderIban: VALID_SENDER_IBAN,
      senderName: "Bade Natural A.Ş.",
      receiptFilePath: campaignReceiptPath(created.id, advId),
    }),
    { params: Promise.resolve({ id: created.id }) }
  );
  expect(subRes.status).toBe(200);

  signInAs("admin_1", "ADMIN");
  const appRes = await submitCampaignFunding(
    jsonRequest(`/api/v1/campaigns/${created.id}/funding`, {
      action: "APPROVE_FUNDING",
      receivedAmountMinorUnits: 1_000_000,
    }),
    { params: Promise.resolve({ id: created.id }) }
  );
  expect(appRes.status).toBe(200);
  return (await appRes.json()) as { campaign: CampaignRecord };
}

describe("Prepaid campaign budget & multi-creator distribution", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  it("holds PREPAID campaign off public showcase until admin confirms incoming bank transfer", async () => {
    signInAs("adv_1", "ADVERTISER");
    const res = await createCampaign(
      jsonRequest("/api/v1/campaigns", makeCampaignPayload())
    );
    expect(res.status).toBe(201);
    const cmp = (await res.json()) as CampaignRecord;
    expect(cmp.campaignCode).toMatch(/^CMP-\d{4}-\d{6}$/);
    expect(cmp.fundingModel).toBe("PREPAID");
    expect(cmp.fundingStatus).toBe("PAYMENT_PENDING");
    expect(cmp.status).toBe("IN_REVIEW");

    // Public list must NOT show unpaid PREPAID campaign
    const pubList = await (
      await getCampaigns(new Request("https://www.influnex.com.tr/api/v1/campaigns"))
    ).json();
    expect(pubList.items).toHaveLength(0);

    // Owner ?mine=true MUST see it along with CMP code and payment status
    signInAs("adv_1", "ADVERTISER");
    const mineRes = await getCampaigns(
      jsonRequest("/api/v1/campaigns?mine=true")
    );
    expect(mineRes.status).toBe(200);
    const mineBody = (await mineRes.json()) as { items: CampaignRecord[] };
    expect(mineBody.items).toHaveLength(1);
    expect(mineBody.items[0]!.campaignCode).toBe(cmp.campaignCode);

    // Advertiser declares bank transfer + sender IBAN
    signInAs("adv_1", "ADVERTISER");
    const submitRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp.id}/funding`, {
        action: "SUBMIT_FUNDING_REF",
        bankTransactionRef: "fast-2026-8811",
        senderIban: VALID_SENDER_IBAN,
        senderName: "Bade Natural A.Ş.",
        receiptFilePath: campaignReceiptPath(cmp.id),
      }),
      { params: Promise.resolve({ id: cmp.id }) }
    );
    expect(submitRes.status).toBe(200);
    expect(readDoc("influnex_campaigns", cmp.id)).toMatchObject({
      fundingStatus: "PAYMENT_REVIEW",
      fundingBankTransactionRef: "FAST-2026-8811",
    });

    // Underpaid admin approval is rejected
    signInAs("admin_1", "ADMIN");
    const underRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp.id}/funding`, {
        action: "APPROVE_FUNDING",
        receivedAmountMinorUnits: 900_000,
      }),
      { params: Promise.resolve({ id: cmp.id }) }
    );
    expect(underRes.status).toBe(400);

    // Exact match approval opens campaign and writes ledger entry
    signInAs("admin_1", "ADMIN");
    const approveRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp.id}/funding`, {
        action: "APPROVE_FUNDING",
        receivedAmountMinorUnits: 1_000_000,
      }),
      { params: Promise.resolve({ id: cmp.id }) }
    );
    expect(approveRes.status).toBe(200);

    expect(readDoc("influnex_campaigns", cmp.id)).toMatchObject({
      status: "OPEN",
      fundingStatus: "FUNDED",
      fundedAmountMinorUnits: 1_000_000,
      allocatedAmountMinorUnits: 0,
      remainingAmountMinorUnits: 1_000_000,
    });

    const pubAfter = await (
      await getCampaigns(new Request("https://www.influnex.com.tr/api/v1/campaigns"))
    ).json();
    expect(pubAfter.items).toHaveLength(1);
    expect(pubAfter.items[0].fundingStatus).toBe("FUNDED");

    const ledger = listDocs("influnex_financialLedger");
    expect(
      ledger.some(
        (e) =>
          e.entryType === "CAMPAIGN_BUDGET_COLLECTED" &&
          e.amountMinorUnits === 1_000_000 &&
          e.campaignId === cmp.id
      )
    ).toBe(true);
  });

  it("prevents duplicate bank refs across campaigns and orders, and supports zero-bounce mode switching", async () => {
    signInAs("adv_1", "ADVERTISER");
    const cmp1 = (await (
      await createCampaign(jsonRequest("/api/v1/campaigns", makeCampaignPayload()))
    ).json()) as CampaignRecord;

    signInAs("adv_1", "ADVERTISER");
    await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp1.id}/funding`, {
        action: "SUBMIT_FUNDING_REF",
        bankTransactionRef: "UNIQUE-REF-999",
        senderIban: VALID_SENDER_IBAN,
        senderName: "Bade Natural A.Ş.",
        receiptFilePath: campaignReceiptPath(cmp1.id),
      }),
      { params: Promise.resolve({ id: cmp1.id }) }
    );

    // Second campaign using same bank ref -> 409
    signInAs("adv_1", "ADVERTISER");
    const cmp2 = (await (
      await createCampaign(jsonRequest("/api/v1/campaigns", makeCampaignPayload()))
    ).json()) as CampaignRecord;

    signInAs("adv_1", "ADVERTISER");
    const dupRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp2.id}/funding`, {
        action: "SUBMIT_FUNDING_REF",
        bankTransactionRef: "unique-ref-999",
        senderIban: VALID_SENDER_IBAN,
        senderName: "Bade Natural A.Ş.",
        receiptFilePath: campaignReceiptPath(cmp2.id),
      }),
      { params: Promise.resolve({ id: cmp2.id }) }
    );
    expect(dupRes.status).toBe(409);

    // Zero-bounce switch from PAYMENT_PENDING PREPAID -> OPEN POSTPAID_PER_ORDER
    signInAs("adv_1", "ADVERTISER");
    const switchRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp2.id}/funding`, {
        action: "SWITCH_TO_POSTPAID",
      }),
      { params: Promise.resolve({ id: cmp2.id }) }
    );
    expect(switchRes.status).toBe(200);
    expect(readDoc("influnex_campaigns", cmp2.id)).toMatchObject({
      fundingModel: "POSTPAID_PER_ORDER",
      status: "OPEN",
    });

    // Can upgrade back to PREPAID before any order exists
    signInAs("adv_1", "ADVERTISER");
    const upgradeRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${cmp2.id}/funding`, {
        action: "UPGRADE_TO_PREPAID",
      }),
      { params: Promise.resolve({ id: cmp2.id }) }
    );
    expect(upgradeRes.status).toBe(200);
    expect(readDoc("influnex_campaigns", cmp2.id)).toMatchObject({
      fundingModel: "PREPAID",
      fundingStatus: "PAYMENT_PENDING",
      status: "IN_REVIEW",
    });
  });

  it("distributes 10.000 TL across 3 creators (4k + 3.5k + 2.5k), starts sub-orders PAID, blocks over-budget, and avoids double-counting", async () => {
    const { campaign } = await createAndFund10kCampaign("adv_1");
    seedApprovedCreator("cr_a", "creator-a");
    seedApprovedCreator("cr_b", "creator-b");
    seedApprovedCreator("cr_c", "creator-c");
    seedApprovedCreator("cr_d", "creator-d");

    // Proposal exceeding budget (10.500 TL) -> 409
    signInAs("cr_d", "CREATOR");
    const overPropRes = await submitProposal(
      jsonRequest("/api/v1/proposals", {
        campaignId: campaign.id,
        creatorUsername: "creator-d",
        creatorDisplayName: "Creator D",
        priceMinorUnits: 1_050_000,
        deliveryDays: 3,
        pitchMessage: "Çok kapsamlı 5 adet video çekimi teklifim.",
      })
    );
    expect(overPropRes.status).toBe(409);

    const proposals: Array<{ id: string; price: number }> = [];
    for (const [cid, uname, price] of [
      ["cr_a", "creator-a", 400_000],
      ["cr_b", "creator-b", 350_000],
      ["cr_c", "creator-c", 250_000],
    ] as const) {
      signInAs(cid, "CREATOR");
      const pRes = await submitProposal(
        jsonRequest("/api/v1/proposals", {
          campaignId: campaign.id,
          creatorUsername: uname,
          creatorDisplayName: uname,
          priceMinorUnits: price,
          deliveryDays: 3,
          pitchMessage: "Kaliteli Reels ve Story içerik teslimi yapılacaktır.",
        })
      );
      expect(pRes.status).toBe(201);
      proposals.push({ id: ((await pRes.json()) as { id: string }).id, price });
    }

    // Extra proposal by cr_d for 300_000 while all 10k is still unallocated
    signInAs("cr_d", "CREATOR");
    const pDRes = await submitProposal(
      jsonRequest("/api/v1/proposals", {
        campaignId: campaign.id,
        creatorUsername: "creator-d",
        creatorDisplayName: "creator-d",
        priceMinorUnits: 300_000,
        deliveryDays: 3,
        pitchMessage: "Alternatif 3000 TL çekim teklifi sunuyorum.",
      })
    );
    expect(pDRes.status).toBe(201);
    const propD = (await pDRes.json()) as { id: string };

    // Accept A (4k), B (3.5k), C (2.5k) -> total 10k
    const createdOrders: OrderRecord[] = [];
    for (const prp of proposals) {
      signInAs("adv_1", "ADVERTISER");
      const ordRes = await createOrder(
        jsonRequest("/api/v1/orders", {
          sourceType: "CAMPAIGN_PROPOSAL",
          advertiserBrandName: "Bade Natural",
          proposalId: prp.id,
          acceptedTermsVersion: "v1.1",
        })
      );
      expect(ordRes.status).toBe(201);
      const ord = (await ordRes.json()) as OrderRecord;
      expect(ord.status).toBe("PAID");
      expect(ord.fundingSource).toBe("CAMPAIGN_PREPAID_BUDGET");
      expect(ord.fundedFromCampaignCode).toBe(campaign.campaignCode);
      createdOrders.push(ord);
    }

    // Campaign budget is now exhausted (0 remaining)
    expect(readDoc("influnex_campaigns", campaign.id)).toMatchObject({
      allocatedAmountMinorUnits: 1_000_000,
      remainingAmountMinorUnits: 0,
      status: "CLOSED",
    });

    // Accepting D (3k) must fail 409 because remaining budget is 0
    signInAs("adv_1", "ADVERTISER");
    const overAccept = await createOrder(
      jsonRequest("/api/v1/orders", {
        sourceType: "CAMPAIGN_PROPOSAL",
        advertiserBrandName: "Bade Natural",
        proposalId: propD.id,
        acceptedTermsVersion: "v1.1",
      })
    );
    expect(overAccept.status).toBe(409);

    // Complete Creator A's 4.000 TL order -> 15% = 600 TL, 85% = 3.400 TL; no second PAYMENT_COLLECTED
    const ordA = createdOrders[0]!;
    signInAs("cr_a", "CREATOR");
    await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "IN_PROGRESS",
        reason: "Çekim başladı.",
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    signInAs("cr_a", "CREATOR");
    await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "CONTENT_SUBMITTED",
        reason: "Taslak yüklendi.",
        submittedContentUrl: "https://drive.google.com/file/d/draft-a",
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    signInAs("adv_1", "ADVERTISER");
    await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "CONTENT_APPROVED",
        reason: "Taslak onaylandı.",
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    signInAs("cr_a", "CREATOR");
    await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "PUBLISHED",
        reason: "#reklam yayında.",
        publishedPostUrl: "https://www.instagram.com/reel/CreatorA1/",
        sponsorDisclosureConfirmed: true,
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    signInAs("adv_1", "ADVERTISER");
    const compA = await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "COMPLETED",
        reason: "Teslim onaylandı.",
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    expect(compA.status).toBe(200);

    const ledger = listDocs("influnex_financialLedger");
    expect(ledger.filter((e) => e.entryType === "PAYMENT_COLLECTED")).toHaveLength(0);
    expect(
      ledger.some(
        (e) =>
          e.orderId === ordA.id &&
          e.entryType === "COMMISSION_RECOGNIZED" &&
          e.amountMinorUnits === 60_000
      )
    ).toBe(true);
    expect(
      ledger.some(
        (e) =>
          e.orderId === ordA.id &&
          e.entryType === "CREATOR_PAYOUT_ACCRUED" &&
          e.amountMinorUnits === 340_000
      )
    ).toBe(true);
  });

  it("returns refunded sub-order funds back to open campaign pool, and refunds leftover balance to sender IBAN on close", async () => {
    const { campaign } = await createAndFund10kCampaign("adv_1");
    seedApprovedCreator("cr_a", "creator-a");
    seedApprovedCreator("cr_b", "creator-b");

    // Creator A proposes 4.000 TL, Creator B proposes 8.500 TL (accepted after A refunded or wait: B proposes 8.500 while 10k remaining!)
    signInAs("cr_a", "CREATOR");
    const pA = (await (
      await submitProposal(
        jsonRequest("/api/v1/proposals", {
          campaignId: campaign.id,
          creatorUsername: "creator-a",
          creatorDisplayName: "Creator A",
          priceMinorUnits: 400_000,
          deliveryDays: 3,
          pitchMessage: "4000 TL çekim teklifi sunuyorum.",
        })
      )
    ).json()) as { id: string };

    signInAs("cr_b", "CREATOR");
    const pB = (await (
      await submitProposal(
        jsonRequest("/api/v1/proposals", {
          campaignId: campaign.id,
          creatorUsername: "creator-b",
          creatorDisplayName: "Creator B",
          priceMinorUnits: 850_000,
          deliveryDays: 4,
          pitchMessage: "8500 TL kapsamlı çekim teklifi sunuyorum.",
        })
      )
    ).json()) as { id: string };

    // Accept A (4.000 TL -> 6.000 TL left)
    signInAs("adv_1", "ADVERTISER");
    const ordA = (await (
      await createOrder(
        jsonRequest("/api/v1/orders", {
          sourceType: "CAMPAIGN_PROPOSAL",
          advertiserBrandName: "Bade Natural",
          proposalId: pA.id,
          acceptedTermsVersion: "v1.1",
        })
      )
    ).json()) as OrderRecord;
    expect(readDoc("influnex_campaigns", campaign.id)?.remainingAmountMinorUnits).toBe(
      600_000
    );

    // Refund A -> returns 4.000 TL back to OPEN campaign pool (now 10.000 TL left again!)
    signInAs("admin_1", "ADMIN");
    await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "REFUND_PENDING",
        reason: "Üretici çekim yapamadı, bütçe serbest bırakılıyor.",
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    signInAs("admin_1", "ADMIN");
    const refA = await transitionOrder(
      jsonRequest(`/api/v1/orders/${ordA.id}`, {
        targetStatus: "REFUNDED",
        reason: "Bütçe kampanya havuzuna iade edildi.",
        bankTransactionRef: `RELEASE-${ordA.orderCode}`,
      }),
      { params: Promise.resolve({ id: ordA.id }) }
    );
    expect(refA.status).toBe(200);
    expect(readDoc("influnex_campaigns", campaign.id)).toMatchObject({
      allocatedAmountMinorUnits: 0,
      remainingAmountMinorUnits: 1_000_000,
    });

    // Now B's 8.500 TL proposal can be accepted, leaving 1.500 TL (150_000) unspent
    signInAs("adv_1", "ADVERTISER");
    const ordBRes = await createOrder(
      jsonRequest("/api/v1/orders", {
        sourceType: "CAMPAIGN_PROPOSAL",
        advertiserBrandName: "Bade Natural",
        proposalId: pB.id,
        acceptedTermsVersion: "v1.1",
      })
    );
    expect(ordBRes.status).toBe(201);
    expect(readDoc("influnex_campaigns", campaign.id)).toMatchObject({
      allocatedAmountMinorUnits: 850_000,
      remainingAmountMinorUnits: 150_000,
    });

    // Advertiser closes campaign and requests refund of unspent 1.500 TL
    signInAs("adv_1", "ADVERTISER");
    const closeRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${campaign.id}/funding`, {
        action: "CLOSE_AND_REQUEST_REFUND",
      }),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(closeRes.status).toBe(200);
    expect(readDoc("influnex_campaigns", campaign.id)).toMatchObject({
      status: "CLOSED",
      fundingStatus: "CLOSED_REFUND_PENDING",
      remainingAmountMinorUnits: 150_000,
    });

    // Admin completes refund back to sender IBAN
    signInAs("admin_1", "ADMIN");
    const settleRefund = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${campaign.id}/funding`, {
        action: "COMPLETE_BUDGET_REFUND",
        refundBankTransactionRef: "IADE-1500-TR1",
      }),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(settleRefund.status).toBe(200);
    expect(readDoc("influnex_campaigns", campaign.id)).toMatchObject({
      fundingStatus: "CLOSED_SETTLED",
      refundedAmountMinorUnits: 150_000,
      remainingAmountMinorUnits: 0,
      refundBankTransactionRef: "IADE-1500-TR1",
    });

    const ledger = listDocs("influnex_financialLedger");
    expect(
      ledger.some(
        (e) =>
          e.campaignId === campaign.id &&
          e.entryType === "CAMPAIGN_ALLOCATION_RELEASED" &&
          e.amountMinorUnits === 400_000
      )
    ).toBe(true);
    expect(
      ledger.some(
        (e) =>
          e.campaignId === campaign.id &&
          e.entryType === "CAMPAIGN_BUDGET_REFUNDED" &&
          e.amountMinorUnits === 150_000 &&
          e.bankReferenceId === "IADE-1500-TR1"
      )
    ).toBe(true);

    // If remaining balance is already 0, closing settles directly to CLOSED_SETTLED
    const { campaign: fullCmp } = await createAndFund10kCampaign(
      "adv_2",
      "FAST-10000-REF2"
    );
    seedApprovedCreator("cr_full", "creator-full");
    signInAs("cr_full", "CREATOR");
    const pFull = (await (
      await submitProposal(
        jsonRequest("/api/v1/proposals", {
          campaignId: fullCmp.id,
          creatorUsername: "creator-full",
          creatorDisplayName: "Creator Full",
          priceMinorUnits: 1_000_000,
          deliveryDays: 3,
          pitchMessage: "Tam 10.000 TL bütçelik kapsamlı video prodüksiyonu.",
        })
      )
    ).json()) as { id: string };
    signInAs("adv_2", "ADVERTISER");
    await createOrder(
      jsonRequest("/api/v1/orders", {
        sourceType: "CAMPAIGN_PROPOSAL",
        advertiserBrandName: "Marka 2",
        proposalId: pFull.id,
        acceptedTermsVersion: "v1.1",
      })
    );
    signInAs("adv_2", "ADVERTISER");
    const closeZeroRes = await submitCampaignFunding(
      jsonRequest(`/api/v1/campaigns/${fullCmp.id}/funding`, {
        action: "CLOSE_AND_REQUEST_REFUND",
      }),
      { params: Promise.resolve({ id: fullCmp.id }) }
    );
    expect(closeZeroRes.status).toBe(200);
    expect(readDoc("influnex_campaigns", fullCmp.id)?.fundingStatus).toBe(
      "CLOSED_SETTLED"
    );
  });
});
