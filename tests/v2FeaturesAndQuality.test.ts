import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

import { POST as submitCampaignFunding } from "@/app/api/v1/campaigns/[id]/funding/route";
import { POST as submitAdminWorkspace } from "@/app/api/v1/admin/workspace/route";
import {
  GET as getVerifySocial,
  POST as postVerifySocial,
} from "@/app/api/v1/creators/verify-social/route";
import {
  GET as getOrderMessages,
  POST as postOrderMessage,
} from "@/app/api/v1/orders/[id]/messages/route";
import {
  GET as getOrderReview,
  POST as postOrderReview,
} from "@/app/api/v1/orders/[id]/review/route";
import {
  invalidateLiveStoreCache,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import {
  buildFundedCampaignAlertEmail,
  findMatchingCreatorsForCampaign,
  notifyMatchingCreatorsOfFundedCampaign,
} from "@/lib/email/campaignAlertEmail";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import {
  extractYoutubeVideoId,
  normalizePortfolioItems,
} from "@/lib/social/portfolioUtils";
import {
  generateSocialVerificationCode,
  parseYoutubeSubscriberCountText,
  validateSocialProfileUrl,
} from "@/lib/social/verifySocialAccount";
import type { CampaignRecord } from "@/lib/types/domain";
import {
  jsonRequest,
  listDocs,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

describe("v2 growth features, portfolio, reviews, alerts & social verification", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("portfolioUtils & smart showcase ranking", () => {
    it("extracts YouTube video IDs cleanly and resolves safe SVG fallbacks for non-YouTube URLs", () => {
      expect(
        extractYoutubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
      ).toBe("dQw4w9WgXcQ");
      expect(
        extractYoutubeVideoId("https://youtu.be/dQw4w9WgXcQ?si=test")
      ).toBe("dQw4w9WgXcQ");
      expect(
        extractYoutubeVideoId("https://www.youtube.com/shorts/abcDEF12345")
      ).toBe("abcDEF12345");
      expect(
        extractYoutubeVideoId("https://www.instagram.com/reel/Cx123/")
      ).toBeNull();

      const items = normalizePortfolioItems([
        {
          id: "pf_1",
          title: "Parfüm İnceleme Reels",
          platform: "INSTAGRAM",
          format: "REELS",
          contentUrl: "https://www.instagram.com/reel/Cx123/",
        },
        {
          id: "pf_2",
          title: "YouTube Vlog Tanıtım",
          platform: "YOUTUBE",
          format: "YOUTUBE_VIDEO",
          contentUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        },
        {
          id: "pf_bad",
          title: "Bad Scheme",
          platform: "INSTAGRAM",
          format: "REELS",
          contentUrl: "javascript:alert(1)",
        },
      ]);

      expect(items).toHaveLength(2);
      expect(items[0]!.thumbnailUrl).toMatch(/^data:image\/svg\+xml/);
      expect(items[1]!.thumbnailUrl).toBe(
        "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
      );
    });

    it("ranks complete profiles with real photo, active package, followers and portfolio ahead of sparse profiles", async () => {
      seedDoc("influnex_publicCreatorProfiles", "cr_sparse", {
        id: "cr_sparse",
        tenantId: "influnex",
        username: "sparsecreator",
        displayName: "Sparse Creator",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlugs: ["moda"],
        primaryPlatform: "INSTAGRAM",
        totalFollowers: 0,
        status: "APPROVED",
        avatarUrl: "",
        portfolio: [],
      });

      seedDoc("influnex_publicCreatorProfiles", "cr_complete", {
        id: "cr_complete",
        tenantId: "influnex",
        username: "completecreator",
        displayName: "Complete Creator",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlugs: ["moda"],
        primaryPlatform: "INSTAGRAM",
        totalFollowers: 18500,
        status: "APPROVED",
        avatarUrl: "https://cdn.example.com/real-avatar.jpg",
        portfolio: [
          {
            id: "pf_1",
            title: "Kampanya Örneği",
            platform: "INSTAGRAM",
            format: "REELS",
            contentUrl: "https://www.instagram.com/reel/Cx123/",
          },
        ],
        verifiedReviewCount: 3,
        averageRating: 4.9,
        completedOrdersCount: 3,
      });

      seedDoc("influnex_services", "srv_complete_1", {
        id: "srv_complete_1",
        tenantId: "influnex",
        creatorId: "cr_complete",
        creatorUsername: "completecreator",
        platform: "INSTAGRAM",
        titleTr: "Instagram Reels Moda Tanıtımı",
        priceMinorUnits: 350_000,
        isActive: true,
        deliveryDays: 3,
        revisionCount: 1,
        usageRightsTr: "Organik",
      });

      const { items: ranked } = await searchLiveCreators({ sortBy: "RECOMMENDED" });
      expect(ranked.length).toBeGreaterThanOrEqual(2);
      const completeIdx = ranked.findIndex((c) => c.id === "cr_complete");
      const sparseIdx = ranked.findIndex((c) => c.id === "cr_sparse");
      expect(completeIdx).toBeGreaterThanOrEqual(0);
      expect(sparseIdx).toBeGreaterThan(completeIdx);
      expect(ranked[completeIdx]!.portfolio).toHaveLength(1);
      expect(ranked[completeIdx]!.startingPriceMinorUnits).toBe(350_000);
    });
  });

  describe("order participant messaging & verified brand reviews", () => {
    function seedSampleOrder(status: string) {
      seedDoc("influnex_publicCreatorProfiles", "cr_ayse", {
        id: "cr_ayse",
        tenantId: "influnex",
        username: "aysedemir",
        displayName: "Ayşe Demir",
        citySlug: "izmir",
        cityNameTr: "İzmir",
        categorySlugs: ["guzellik"],
        status: "APPROVED",
      });
      seedDoc("influnex_orders", "ord_test_1", {
        id: "ord_test_1",
        orderCode: "INF-2026-000042",
        tenantId: "influnex",
        advertiserId: "adv_brand_1",
        advertiserBrandName: "Alya Parfüm",
        creatorId: "cr_ayse",
        creatorUsername: "aysedemir",
        status,
        currency: "TRY",
        snapshot: {
          serviceId: "srv_1",
          serviceTitle: "UGC Ürün Videosu",
          grossAmountMinorUnits: 300_000,
          platformCommissionMinorUnits: 45_000,
          creatorNetPayoutMinorUnits: 255_000,
          maxRevisions: 1,
        },
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-02T10:00:00.000Z",
      });
    }

    it("enforces order participant access on messages and persists thread in influnex_messages", async () => {
      seedSampleOrder("IN_PROGRESS");

      // Outsider blocked with 403
      signInAs("intruder_uid", "ADVERTISER");
      const outsiderRes = await getOrderMessages(
        jsonRequest("/api/v1/orders/ord_test_1/messages"),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(outsiderRes.status).toBe(403);

      // Brand sends message
      signInAs("adv_brand_1", "ADVERTISER");
      const sendBrand = await postOrderMessage(
        jsonRequest("/api/v1/orders/ord_test_1/messages", {
          body: "Ürünü Yurtiçi Kargo ile bugün gönderdik.",
        }),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(sendBrand.status).toBe(201);

      // Creator replies by orderCode resolution
      signInAs("cr_ayse", "CREATOR");
      const sendCreator = await postOrderMessage(
        jsonRequest("/api/v1/orders/INF-2026-000042/messages", {
          body: "Harika, kargo gelince çekime başlıyorum!",
        }),
        { params: Promise.resolve({ id: "INF-2026-000042" }) }
      );
      expect(sendCreator.status).toBe(201);

      signInAs("cr_ayse", "CREATOR");
      const listRes = await getOrderMessages(
        jsonRequest("/api/v1/orders/ord_test_1/messages"),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(listRes.status).toBe(200);
      const listJson = (await listRes.json()) as {
        items: Array<{ body: string; senderName: string }>;
      };
      expect(listJson.items).toHaveLength(2);
      expect(listJson.items[0]!.senderName).toBe("Alya Parfüm");
      expect(listJson.items[1]!.senderName).toBe("@aysedemir");
    });

    it("requires COMPLETED order, prevents cross-brand & duplicate reviews, and updates creator aggregate rating", async () => {
      seedSampleOrder("IN_PROGRESS");

      // Cannot review before completion
      signInAs("adv_brand_1", "ADVERTISER");
      const earlyRes = await postOrderReview(
        jsonRequest("/api/v1/orders/ord_test_1/review", {
          rating: 5,
          comment: "Henüz bitmedi ama iyi.",
        }),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(earlyRes.status).toBe(409);

      // Move order to COMPLETED
      seedSampleOrder("COMPLETED");

      // Other advertiser blocked
      signInAs("adv_other", "ADVERTISER");
      const crossBrandRes = await postOrderReview(
        jsonRequest("/api/v1/orders/ord_test_1/review", {
          rating: 1,
          comment: "Başka marka yorumu.",
        }),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(crossBrandRes.status).toBe(403);

      // Owning brand submits valid review
      signInAs("adv_brand_1", "ADVERTISER");
      const submitRes = await postOrderReview(
        jsonRequest("/api/v1/orders/ord_test_1/review", {
          rating: 5,
          comment: "Zamanında teslim, doğal anlatım ve güçlü ışık kalitesi!",
        }),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(submitRes.status).toBe(201);
      const submitBody = (await submitRes.json()) as {
        ok: boolean;
        verifiedReviewCount: number;
        averageRating: number;
      };
      expect(submitBody.verifiedReviewCount).toBe(1);
      expect(submitBody.averageRating).toBe(5);

      const updatedCreator = readDoc("influnex_publicCreatorProfiles", "cr_ayse");
      expect(updatedCreator?.verifiedReviewCount).toBe(1);
      expect(updatedCreator?.averageRating).toBe(5);
      expect(updatedCreator?.completedOrdersCount).toBe(1);

      // Creator can inspect their received review
      signInAs("cr_ayse", "CREATOR");
      const getRevRes = await getOrderReview(
        jsonRequest("/api/v1/orders/ord_test_1/review"),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(getRevRes.status).toBe(200);

      // Duplicate submission rejected
      signInAs("adv_brand_1", "ADVERTISER");
      const dupRes = await postOrderReview(
        jsonRequest("/api/v1/orders/ord_test_1/review", {
          rating: 4,
          comment: "İkinci kez gönderim denemesi.",
        }),
        { params: Promise.resolve({ id: "ord_test_1" }) }
      );
      expect(dupRes.status).toBe(409);
    });
  });

  describe("funded campaign automatic creator matching & alert emails", () => {
    it("matches approved creators with real emails prioritizing category & platform", async () => {
      seedDoc("influnex_publicCreatorProfiles", "cr_match_high", {
        id: "cr_match_high",
        ownerUid: "cr_match_high",
        tenantId: "influnex",
        username: "beautypro",
        displayName: "Beauty Pro",
        categorySlug: "guzellik",
        citySlug: "istanbul",
        platform: "INSTAGRAM",
        status: "APPROVED",
      });
      seedDoc("influnex_privateCreatorProfiles", "cr_match_high", {
        privateEmail: "beautypro@gmail.com",
      });

      seedDoc("influnex_publicCreatorProfiles", "cr_unapproved", {
        id: "cr_unapproved",
        tenantId: "influnex",
        username: "pendingcr",
        displayName: "Pending Cr",
        categorySlug: "guzellik",
        platform: "INSTAGRAM",
        status: "PENDING_REVIEW",
      });
      seedDoc("influnex_privateCreatorProfiles", "cr_unapproved", {
        privateEmail: "pending@gmail.com",
      });

      seedDoc("influnex_publicCreatorProfiles", "cr_unrelated", {
        id: "cr_unrelated",
        tenantId: "influnex",
        username: "gamercr",
        displayName: "Gamer",
        categorySlug: "oyun",
        citySlug: "ankara",
        platform: "YOUTUBE",
        status: "APPROVED",
      });
      seedDoc("influnex_privateCreatorProfiles", "cr_unrelated", {
        privateEmail: "gamer@gmail.com",
      });

      const campaign: CampaignRecord = {
        id: "cmp_alert_1",
        tenantId: "influnex",
        campaignCode: "CMP-2026-000777",
        advertiserId: "adv_1",
        brandName: "Niş Parfüm <Evi>",
        title: "Sonbahar Parfüm Lansmanı",
        description: "30sn Reels ürün incelemesi.",
        productOrService: "Niş Parfüm Serisi",
        targetCountryCode: "TR",
        targetCitySlug: "istanbul",
        targetAudience: "20-40 yaş parfüm meraklıları",
        requestedPlatforms: ["INSTAGRAM"],
        requestedContentType: "Instagram Reels",
        categorySlug: "guzellik",
        campaignType: "PAID",
        fundingModel: "PREPAID",
        fundingStatus: "FUNDED",
        budgetMinorUnits: 1_500_000,
        fundedAmountMinorUnits: 1_500_000,
        allocatedAmountMinorUnits: 0,
        remainingAmountMinorUnits: 1_500_000,
        refundedAmountMinorUnits: 0,
        currency: "TRY",
        minFollowers: 5000,
        proposalsCount: 0,
        deliveryDeadline: "2026-12-30",
        applicationDeadline: "2026-12-20",
        requiresProductSampleShipping: true,
        usageRights: "Organik",
        brandRules: "#reklam",
        status: "OPEN",
        createdAt: "2026-12-05T10:00:00.000Z",
        updatedAt: "2026-12-05T10:00:00.000Z",
      };

      const matches = await findMatchingCreatorsForCampaign(campaign);
      expect(matches).toHaveLength(1);
      expect(matches[0]!.email).toBe("beautypro@gmail.com");

      const rendered = buildFundedCampaignAlertEmail({
        campaign,
        creatorDisplayName: "Beauty Pro",
        creatorUsername: "beautypro",
      });
      expect(rendered.subject).toContain("Bütçesi Onaylı Kampanya");
      expect(rendered.html).toContain("&lt;Evi&gt;");
      expect(rendered.html).toContain("CMP-2026-000777");

      // Should cleanly skip when SMTP password is absent in tests
      const prevPass = process.env.INFLUNEX_SMTP_PASS;
      delete process.env.INFLUNEX_SMTP_PASS;
      const skipped = await notifyMatchingCreatorsOfFundedCampaign(campaign);
      if (prevPass !== undefined) process.env.INFLUNEX_SMTP_PASS = prevPass;
      expect(skipped.skippedReason).toBe("SMTP_NOT_CONFIGURED");
    });

    it("triggers creatorAlerts cleanly on APPROVE_FUNDING without failing the HTTP route", async () => {
      seedDoc("influnex_campaigns", "cmp_prepaid_alert", {
        id: "cmp_prepaid_alert",
        campaignCode: "CMP-2026-000888",
        tenantId: "influnex",
        advertiserId: "adv_1",
        brandName: "Velvet Cosmetics",
        title: "Ön Ödemeli UGC Paketi",
        description: "UGC ürün videosu çekimi.",
        productOrService: "Serum",
        targetCountryCode: "TR",
        targetCitySlug: "istanbul",
        targetAudience: "18-35 yaş",
        requestedPlatforms: ["UGC"],
        requestedContentType: "UGC Video",
        categorySlug: "guzellik",
        campaignType: "PAID",
        fundingModel: "PREPAID",
        fundingStatus: "PAYMENT_REVIEW",
        fundingBankTransactionRef: "FAST-6000-REF1",
        fundingReceiptFilePath:
          "influnex/private/receipts/adv_1/cmp_prepaid_alert/dekont.pdf",
        budgetMinorUnits: 600_000,
        fundedAmountMinorUnits: 0,
        allocatedAmountMinorUnits: 0,
        remainingAmountMinorUnits: 0,
        refundedAmountMinorUnits: 0,
        currency: "TRY",
        minFollowers: 1000,
        status: "IN_REVIEW",
        createdAt: "2026-12-05T10:00:00.000Z",
        updatedAt: "2026-12-05T10:00:00.000Z",
      });

      signInAs("admin_super", "ADMIN");
      const res = await submitCampaignFunding(
        jsonRequest("/api/v1/campaigns/cmp_prepaid_alert/funding", {
          action: "APPROVE_FUNDING",
          receivedAmountMinorUnits: 600_000,
        }),
        { params: Promise.resolve({ id: "cmp_prepaid_alert" }) }
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        ok: boolean;
        campaign: CampaignRecord;
        creatorAlerts?: { skippedReason?: string };
      };
      expect(body.campaign.fundingStatus).toBe("FUNDED");
      expect(body.creatorAlerts).toBeDefined();
    });
  });

  describe("social bio-code ownership & YouTube stats verification", () => {
    it("generates deterministic codes, parses YouTube subscriber strings & blocks non-allowlisted URLs", () => {
      const code1 = generateSocialVerificationCode("uid_abc", "YOUTUBE");
      const code2 = generateSocialVerificationCode("uid_abc", "YOUTUBE");
      const codeIg = generateSocialVerificationCode("uid_abc", "INSTAGRAM");
      expect(code1).toMatch(/^INF-[A-F0-9]{6}$/);
      expect(code1).toBe(code2);
      expect(code1).not.toBe(codeIg);

      expect(parseYoutubeSubscriberCountText("125K subscribers")).toBe(125000);
      expect(parseYoutubeSubscriberCountText("1,4 Mn abone")).toBe(1400000);
      expect(parseYoutubeSubscriberCountText("12.400 abone")).toBe(12400);

      expect(
        validateSocialProfileUrl("http://www.youtube.com/@test", "YOUTUBE").ok
      ).toBe(false);
      expect(
        validateSocialProfileUrl("https://evil.example/@test", "YOUTUBE").ok
      ).toBe(false);
      expect(
        validateSocialProfileUrl("https://127.0.0.1/@test", "INSTAGRAM").ok
      ).toBe(false);
      expect(
        validateSocialProfileUrl("https://www.instagram.com/", "INSTAGRAM").ok
      ).toBe(false);
      expect(
        validateSocialProfileUrl("https://www.youtube.com/@testkanal", "YOUTUBE")
          .ok
      ).toBe(true);
    });

    it("verifies YouTube channel bio code + pulls real subscriber count via GET/POST verify-social and supports Admin override", async () => {
      seedDoc("influnex_publicCreatorProfiles", "cr_yt_user", {
        id: "cr_yt_user",
        ownerUid: "cr_yt_user",
        tenantId: "influnex",
        username: "ytcreator",
        displayName: "YT Creator",
        citySlug: "ankara",
        cityNameTr: "Ankara",
        categorySlugs: ["teknoloji"],
        primaryPlatform: "YOUTUBE",
        totalFollowers: 0,
        status: "APPROVED",
      });

      signInAs("cr_yt_user", "CREATOR");
      const codeRes = await getVerifySocial(
        jsonRequest("/api/v1/creators/verify-social?platform=YOUTUBE")
      );
      expect(codeRes.status).toBe(200);
      const { code } = (await codeRes.json()) as { code: string };
      expect(code).toMatch(/^INF-[A-F0-9]{6}$/);

      // Mock HTML without code first -> expect 422
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response("<html><body>Merhaba YouTube</body></html>", { status: 200 })
        )
      );
      signInAs("cr_yt_user", "CREATOR");
      const missingRes = await postVerifySocial(
        jsonRequest("/api/v1/creators/verify-social", {
          platform: "YOUTUBE",
          profileUrl: "https://www.youtube.com/@ytcreator",
        })
      );
      expect(missingRes.status).toBe(422);

      // Mock YouTube channel HTML containing INF code and real subscriber metadata
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response(
            `<html><meta name="description" content="Teknoloji kanalı ${code}"><script>var x={"subscriberCountText":{"simpleText":"42,5 B abone"}};</script></html>`,
            { status: 200 }
          )
        )
      );
      signInAs("cr_yt_user", "CREATOR");
      const okRes = await postVerifySocial(
        jsonRequest("/api/v1/creators/verify-social", {
          platform: "YOUTUBE",
          profileUrl: "https://www.youtube.com/@ytcreator",
        })
      );
      expect(okRes.status).toBe(200);
      const okBody = (await okRes.json()) as {
        verified: boolean;
        verifiedFollowerCount: number;
        metricVerificationSource: string;
      };
      expect(okBody.verified).toBe(true);
      expect(okBody.verifiedFollowerCount).toBe(42500);
      expect(okBody.metricVerificationSource).toBe("API_VERIFIED");

      const creatorDoc = readDoc("influnex_publicCreatorProfiles", "cr_yt_user");
      expect(
        (creatorDoc?.verificationBadges as Record<string, unknown>)?.socialVerified
      ).toBe(true);
      expect(creatorDoc?.totalFollowers).toBe(42500);

      const socialAccounts = listDocs("influnex_socialAccounts");
      expect(socialAccounts).toHaveLength(1);

      // Admin manual toggle override works too
      signInAs("admin_super", "ADMIN");
      const adminToggleRes = await submitAdminWorkspace(
        jsonRequest("/api/v1/admin/workspace", {
          action: "SET_CREATOR_SOCIAL_VERIFIED",
          creatorId: "cr_yt_user",
          socialVerified: false,
        })
      );
      expect(adminToggleRes.status).toBe(200);
      const afterUnverify = readDoc("influnex_publicCreatorProfiles", "cr_yt_user");
      expect(
        (afterUnverify?.verificationBadges as Record<string, unknown>)
          ?.socialVerified
      ).toBe(false);
    });
  });
});
