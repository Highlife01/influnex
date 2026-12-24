import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeAuth,
  fakeFirestore,
  jsonRequest,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: fakeAuth,
    firestore: fakeFirestore,
  }),
}));

import { POST as adminWorkspacePost } from "@/app/api/v1/admin/workspace/route";
import { POST as upsertCreatorMe } from "@/app/api/v1/creators/me/route";
import {
  GET as verifySocialGet,
  POST as verifySocialPost,
} from "@/app/api/v1/creators/verify-social/route";
import { POST as createOrderPost } from "@/app/api/v1/orders/route";
import { mergeRemoteCreators } from "@/components/dashboard/dashboardTypes";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { sanitizeCsvCell } from "@/lib/finance/commission";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import { validateSocialProfileUrl } from "@/lib/social/verifySocialAccount";

describe("Security & Deep Audit Regression Guards", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    vi.restoreAllMocks();
  });

  it("blocks proposal-to-campaign IDOR tampering on POST /api/v1/orders", async () => {
    seedDoc("influnex_advertiserProfiles", "adv_attacker", {
      id: "adv_attacker",
      tenantId: "influnex",
      brandName: "Attacker Brand",
      phoneVerified: true,
      contactPhone: "+905551112233",
    });
    seedDoc("influnex_publicCreatorProfiles", "cr_target", {
      id: "cr_target",
      tenantId: "influnex",
      username: "hedef-yayinci",
      displayName: "Hedef Yayıncı",
      status: "APPROVED",
    });
    seedDoc("influnex_campaigns", "cmp_victim", {
      id: "cmp_victim",
      tenantId: "influnex",
      advertiserId: "adv_victim",
      brandName: "Victim Brand",
      fundingModel: "POSTPAID",
      status: "OPEN",
      acceptedTermsVersion: "2026-04-v1",
    });
    seedDoc("influnex_proposals", "prop_attacker", {
      id: "prop_attacker",
      tenantId: "influnex",
      advertiserId: "adv_attacker",
      campaignId: "cmp_victim",
      creatorId: "cr_target",
      creatorUsername: "hedef-yayinci",
      platform: "INSTAGRAM",
      serviceTitle: "Reels Paketi",
      priceMinorUnits: 200000,
      deliveryDays: 5,
      maxRevisions: 1,
      usageRights: "Organik",
      paidAdsReuseAllowed: false,
      status: "PENDING",
    });

    signInAs("adv_attacker", "ADVERTISER");
    const res = await createOrderPost(
      jsonRequest("/api/v1/orders", {
        sourceType: "CAMPAIGN_PROPOSAL",
        advertiserBrandName: "Attacker Brand",
        proposalId: "prop_attacker",
        acceptedTermsVersion: "2026-04-v1",
      })
    );
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toBe("PROPOSAL_CAMPAIGN_MISMATCH");
  });

  it("rejects non-profile social URLs and full-HTML comment spoofing during social verification", async () => {
    const searchCheck = validateSocialProfileUrl(
      "https://www.youtube.com/results?search_query=INF-123456",
      "YOUTUBE"
    );
    expect(searchCheck.ok).toBe(false);
    const watchCheck = validateSocialProfileUrl(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "YOUTUBE"
    );
    expect(watchCheck.ok).toBe(false);
    const reelCheck = validateSocialProfileUrl(
      "https://www.instagram.com/reel/ABC123/",
      "INSTAGRAM"
    );
    expect(reelCheck.ok).toBe(false);

    seedDoc("influnex_publicCreatorProfiles", "cr_verify_1", {
      id: "cr_verify_1",
      tenantId: "influnex",
      username: "verify-creator",
      displayName: "Verify Creator",
      status: "APPROVED",
      primaryPlatform: "YOUTUBE",
      platforms: ["YOUTUBE"],
      socialProfileUrl: "https://www.youtube.com/@verifycreator",
      totalFollowers: 0,
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch");

    signInAs("cr_verify_1", "CREATOR");
    const badUrlRes = await verifySocialPost(
      jsonRequest("/api/v1/creators/verify-social", {
        platform: "YOUTUBE",
        profileUrl: "https://www.youtube.com/results?search_query=INF-FAKE",
      })
    );
    expect(badUrlRes.status).toBe(422);
    expect(fetchSpy).not.toHaveBeenCalled();

    signInAs("cr_verify_1", "CREATOR");
    const genRes = await verifySocialGet(
      jsonRequest("/api/v1/creators/verify-social?platform=YOUTUBE")
    );
    expect(genRes.status).toBe(200);
    const genJson = (await genRes.json()) as { code: string };

    // Spoofed comment/body script text containing the code must NOT verify if bio meta tags lack it
    fetchSpy.mockResolvedValueOnce(
      new Response(
        `<html><head><meta name="description" content="Resmi kanal açıklaması"></head><body><!-- ${genJson.code} --><div>${genJson.code}</div></body></html>`,
        { status: 200, headers: { "content-type": "text/html" } }
      )
    );

    signInAs("cr_verify_1", "CREATOR");
    const verifyRes = await verifySocialPost(
      jsonRequest("/api/v1/creators/verify-social", {
        platform: "YOUTUBE",
        profileUrl: "https://www.youtube.com/@verifycreator",
      })
    );
    expect(verifyRes.status).toBe(422);
  });

  it("prevents client price override, keeps PENDING_REVIEW, and downgrades modified verified followers on POST /api/v1/creators/me", async () => {
    seedDoc("influnex_publicCreatorProfiles", "cr_me_1", {
      id: "cr_me_1",
      tenantId: "influnex",
      username: "gercek-uye",
      displayName: "Gerçek Üye",
      citySlug: "ankara",
      cityNameTr: "Ankara",
      categorySlugs: ["teknoloji"],
      primaryPlatform: "INSTAGRAM",
      platforms: ["INSTAGRAM"],
      totalFollowers: 25000,
      verifiedFollowersCount: 25000,
      metricVerificationSource: "API_VERIFIED",
      averageEngagementRate: 4.1,
      startingPriceMinorUnits: 150000,
      status: "PENDING_REVIEW",
    });
    seedDoc("influnex_services", "srv_me_1", {
      id: "srv_me_1",
      tenantId: "influnex",
      creatorId: "cr_me_1",
      priceMinorUnits: 320000,
      isActive: true,
    });

    signInAs("cr_me_1", "CREATOR");
    const res = await upsertCreatorMe(
      jsonRequest("/api/v1/creators/me", {
        username: "gercek-uye",
        displayName: "Gerçek Üye",
        citySlug: "ankara",
        cityNameTr: "Ankara",
        categorySlug: "teknoloji",
        platform: "INSTAGRAM",
        followers: 99000,
        startingPriceTl: 100,
        startingPriceMinorUnits: 10000,
        status: "APPROVED",
        bio: "Güncellenmiş creator biyografi açıklaması burada yer alıyor.",
      })
    );
    expect(res.status).toBe(200);

    const saved = readDoc("influnex_publicCreatorProfiles", "cr_me_1");
    expect(saved?.startingPriceMinorUnits).toBe(320000);
    expect(saved?.status).toBe("PENDING_REVIEW");
    expect(saved?.metricVerificationSource).toBe("USER_DECLARED");
    expect(saved?.totalFollowers).toBe(99000);
  });

  it("blocks admin deletion when campaign or creator has held/review funds", async () => {
    seedDoc("influnex_campaigns", "cmp_funded", {
      id: "cmp_funded",
      tenantId: "influnex",
      advertiserId: "adv_1",
      fundingModel: "PREPAID",
      status: "FUNDED",
      fundedAmountMinorUnits: 500000,
      remainingAmountMinorUnits: 500000,
    });
    seedDoc("influnex_publicCreatorProfiles", "cr_busy", {
      id: "cr_busy",
      tenantId: "influnex",
      username: "mesgul-uye",
      displayName: "Meşgul Üye",
      status: "APPROVED",
    });
    seedDoc("influnex_users", "cr_busy", {
      id: "cr_busy",
      tenantId: "influnex",
      role: "CREATOR",
      email: "busy@ornek.com",
    });
    seedDoc("influnex_orders", "ord_review", {
      id: "ord_review",
      tenantId: "influnex",
      creatorId: "cr_busy",
      advertiserId: "adv_1",
      status: "PAYMENT_REVIEW",
    });

    signInAs("admin_1", "ADMIN");
    const delCampaignRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "DELETE_CAMPAIGN",
        campaignId: "cmp_funded",
      })
    );
    expect(delCampaignRes.status).toBe(409);

    signInAs("admin_1", "ADMIN");
    const delCreatorRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "DELETE_CREATOR",
        creatorId: "cr_busy",
      })
    );
    expect(delCreatorRes.status).toBe(409);

    signInAs("admin_1", "ADMIN");
    const delUserRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "DELETE_USER",
        userId: "cr_busy",
      })
    );
    expect(delUserRes.status).toBe(409);
  });

  it("releases rejected bank refs, lets ADMIN resolve disputes, and supports prepaid refunds without external bank ref", () => {
    const engine = new OrderStateMachineEngine();
    const order = engine.createOrder({
      sourceType: "DIRECT_SERVICE",
      advertiserId: "adv_1",
      advertiserBrandName: "Brand",
      creatorId: "cr_1",
      creatorUsername: "creator-one",
      serviceId: "srv_1",
      serviceTitle: "Video",
      platform: "INSTAGRAM",
      grossAmountMinorUnits: 200000,
      deliveryDays: 3,
      maxRevisions: 1,
      usageRights: "Organik",
      paidAdsReuseAllowed: false,
      acceptedTermsVersion: "2026-04-v1",
    });

    engine.transition({
      orderId: order.id,
      actorId: "adv_1",
      actorRole: "ADVERTISER",
      targetStatus: "PAYMENT_REVIEW",
      reason: "Havale bildirimi",
      bankTransactionRef: "EFT-REUSE-001",
      receiptFilePath: `influnex/private/receipts/adv_1/${order.id}/dekont.pdf`,
    });
    engine.transition({
      orderId: order.id,
      actorId: "admin_1",
      actorRole: "ADMIN",
      targetStatus: "PAYMENT_PENDING",
      reason: "Hatalı referans, tekrar gönderin",
    });
    expect(order.bankTransactionRef).toBeUndefined();

    // Re-submitting the exact same reference now succeeds
    const resubmitted = engine.transition({
      orderId: order.id,
      actorId: "adv_1",
      actorRole: "ADVERTISER",
      targetStatus: "PAYMENT_REVIEW",
      reason: "Düzeltilmiş dekont",
      bankTransactionRef: "EFT-REUSE-001",
      receiptFilePath: `influnex/private/receipts/adv_1/${order.id}/dekont.pdf`,
    });
    expect(resubmitted.status).toBe("PAYMENT_REVIEW");

    // Admin dispute resolution: DISPUTED -> COMPLETED
    const prepaidOrder = engine.createOrder({
      sourceType: "CAMPAIGN_PROPOSAL",
      fundingSource: "CAMPAIGN_PREPAID_BUDGET",
      initialStatus: "PAID",
      advertiserId: "adv_1",
      advertiserBrandName: "Brand",
      creatorId: "cr_1",
      creatorUsername: "creator-one",
      serviceId: "srv_2",
      serviceTitle: "Kampanya",
      platform: "TIKTOK",
      grossAmountMinorUnits: 150000,
      deliveryDays: 5,
      maxRevisions: 1,
      usageRights: "Organik",
      paidAdsReuseAllowed: false,
      acceptedTermsVersion: "2026-04-v1",
    });
    engine.transition({
      orderId: prepaidOrder.id,
      actorId: "adv_1",
      actorRole: "ADVERTISER",
      targetStatus: "DISPUTED",
      reason: "İtiraz",
    });
    const resolved = engine.transition({
      orderId: prepaidOrder.id,
      actorId: "admin_1",
      actorRole: "ADMIN",
      targetStatus: "COMPLETED",
      reason: "İnceleme sonrası onay",
    });
    expect(resolved.status).toBe("PAYOUT_PENDING");

    // Prepaid dispute refund works without external bankTransactionRef
    const prepaidRefundOrder = engine.createOrder({
      sourceType: "CAMPAIGN_PROPOSAL",
      fundingSource: "CAMPAIGN_PREPAID_BUDGET",
      initialStatus: "PAID",
      advertiserId: "adv_1",
      advertiserBrandName: "Brand",
      creatorId: "cr_2",
      creatorUsername: "creator-two",
      serviceId: "srv_3",
      serviceTitle: "Kampanya 2",
      platform: "INSTAGRAM",
      grossAmountMinorUnits: 150000,
      deliveryDays: 5,
      maxRevisions: 1,
      usageRights: "Organik",
      paidAdsReuseAllowed: false,
      acceptedTermsVersion: "2026-04-v1",
    });
    engine.transition({
      orderId: prepaidRefundOrder.id,
      actorId: "adv_1",
      actorRole: "ADVERTISER",
      targetStatus: "DISPUTED",
      reason: "Teslim edilmedi",
    });
    engine.transition({
      orderId: prepaidRefundOrder.id,
      actorId: "admin_1",
      actorRole: "ADMIN",
      targetStatus: "REFUND_PENDING",
      reason: "İade süreci başlatıldı",
    });
    const refunded = engine.transition({
      orderId: prepaidRefundOrder.id,
      actorId: "admin_1",
      actorRole: "ADMIN",
      targetStatus: "REFUNDED",
      reason: "Havuza iade",
    });
    expect(refunded.status).toBe("REFUNDED");
  });

  it("neutralizes CSV formula prefixes and preserves real DRAFT creator state without fake seeds", () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell("+44123")).toBe("'+44123");
    expect(sanitizeCsvCell("-10")).toBe("'-10");
    expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell(1250)).toBe("1250");

    const merged = mergeRemoteCreators([
      {
        id: "cr_draft",
        username: "taslak-uye",
        name: "Taslak Üye",
        status: "DRAFT",
        followers: 0,
        averageEngagementRate: 0,
      },
    ]);
    expect(merged).toHaveLength(1);
    const [firstMerged] = merged;
    expect(firstMerged).toBeDefined();
    expect(firstMerged?.status).toBe("DRAFT");
    expect(firstMerged?.city).toBe("");
    expect(firstMerged?.category).toBe("");
    expect(merged.some((item) => item.username === "guldkoc")).toBe(false);
  });
});
