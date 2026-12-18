import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

const emailMocks = vi.hoisted(() => ({
  sendBrandOfferAdminEmail: vi.fn(async () => ({ sent: true })),
  sendBrandOfferApprovedToCreatorEmail: vi.fn(async () => ({ sent: true })),
  sendBrandOfferAcceptedToAdvertiserEmail: vi.fn(async () => ({ sent: true })),
  sendBrandOfferRejectedToAdvertiserEmail: vi.fn(async () => ({ sent: true })),
}));

vi.mock("@/lib/email/brandOfferEmail", () => ({
  resolveNotificationEmail: vi.fn(async (_s: unknown, uid: string) => `${uid}@ornek.com`),
  ...emailMocks,
}));

import { POST as adminWorkspacePost } from "@/app/api/v1/admin/workspace/route";
import { POST as brandOfferActionPost } from "@/app/api/v1/brand-offers/[id]/action/route";
import {
  GET as brandOffersGet,
  POST as brandOffersPost,
} from "@/app/api/v1/brand-offers/route";
import { GET as categoryPricingGet } from "@/app/api/v1/category-pricing/route";
import { GET as creatorPayoutInfoGet } from "@/app/api/v1/creators/payout-info/route";
import { POST as ordersPost } from "@/app/api/v1/orders/route";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { invalidateCategoryPricingCache } from "@/lib/finance/categoryPricing";
import { calculateCommissionBreakdownWithRate } from "@/lib/finance/commission";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import {
  jsonRequest,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

describe("Categories, floor pricing, brand offers, and custom creator commissions", () => {
  beforeEach(() => {
    resetFakeAdmin();
    invalidateLiveStoreCache();
    invalidateCategoryPricingCache();
    vi.clearAllMocks();
  });

  it("expands taxonomy with Giyim, Kozmetik, Elektronik, Çocuk, and Muhasebe without slug collisions", () => {
    expect(INITIAL_CATEGORIES.length).toBeGreaterThanOrEqual(46);
    const slugsTr = INITIAL_CATEGORIES.map((c) => c.slugTr);
    const slugsEn = INITIAL_CATEGORIES.map((c) => c.slugEn);
    const citySlugs = new Set(INITIAL_CITIES.map((c) => c.slug));
    const platformSlugs = new Set(["instagram", "tiktok", "youtube", "ugc", "turkiye"]);

    expect(new Set(slugsTr).size).toBe(slugsTr.length);
    expect(new Set(slugsEn).size).toBe(slugsEn.length);
    for (const required of [
      "giyim",
      "kozmetik",
      "elektronik",
      "cocuk",
      "muhasebe",
    ]) {
      expect(slugsTr).toContain(required);
    }
    for (const slug of slugsTr) {
      expect(citySlugs.has(slug)).toBe(false);
      expect(platformSlugs.has(slug)).toBe(false);
    }
  });

  it("supports lowering creator commission between 0% and 15% and rejects rates above 15%", () => {
    const standard = calculateCommissionBreakdownWithRate(300_000, 1500, "TRY");
    expect(standard.platformCommissionMinorUnits).toBe(45_000);
    expect(standard.creatorNetPayoutMinorUnits).toBe(255_000);

    const discounted = calculateCommissionBreakdownWithRate(300_000, 1000, "TRY");
    expect(discounted.commissionBps).toBe(1000);
    expect(discounted.creatorPayoutBps).toBe(9000);
    expect(discounted.platformCommissionMinorUnits).toBe(30_000);
    expect(discounted.creatorNetPayoutMinorUnits).toBe(270_000);

    const zero = calculateCommissionBreakdownWithRate(300_000, 0, "TRY");
    expect(zero.platformCommissionMinorUnits).toBe(0);
    expect(zero.creatorNetPayoutMinorUnits).toBe(300_000);

    expect(() => calculateCommissionBreakdownWithRate(300_000, 1501, "TRY")).toThrow();
    expect(() => calculateCommissionBreakdownWithRate(300_000, -100, "TRY")).toThrow();

    const engine = new OrderStateMachineEngine();
    const order = engine.createOrder({
      sourceType: "BRAND_OFFER",
      commissionBps: 1000,
      advertiserId: "adv_1",
      advertiserBrandName: "Test Marka",
      creatorId: "cr_1",
      creatorUsername: "creator-one",
      serviceId: "srv_custom",
      serviceTitle: "Giyim Reels",
      platform: "INSTAGRAM",
      grossAmountMinorUnits: 300_000,
      deliveryDays: 5,
      maxRevisions: 2,
      usageRights: "30 gün",
      paidAdsReuseAllowed: false,
      acceptedTermsVersion: "2026-12-v1",
    });
    expect(order.snapshot.commissionBps).toBe(1000);
    expect(order.snapshot.creatorPayoutBps).toBe(9000);
    expect(order.snapshot.platformCommissionMinorUnits).toBe(30_000);
    expect(order.snapshot.creatorNetPayoutMinorUnits).toBe(270_000);
  });

  it("enforces category floor price on direct service orders and allows full Brand -> Admin -> Creator -> Order flow", async () => {
    seedDoc("influnex_publicCreatorProfiles", "cr_1", {
      tenantId: "influnex",
      username: "ayse-giyim",
      displayName: "Ayşe Yılmaz",
      categorySlugs: ["moda"],
      platforms: ["INSTAGRAM"],
      primaryPlatform: "INSTAGRAM",
      status: "APPROVED",
    });
    seedDoc("influnex_services", "srv_1", {
      tenantId: "influnex",
      creatorId: "cr_1",
      creatorUsername: "ayse-giyim",
      titleTr: "1 Reels Tanıtım",
      titleEn: "1 Reels Promo",
      serviceTypeSlug: "instagram-reels",
      platform: "INSTAGRAM",
      descriptionTr: "Ürün tanıtım reels videosu",
      descriptionEn: "Product promo reels video",
      priceMinorUnits: 300_000, // 3.000 TL
      currency: "TRY",
      deliveryDays: 5,
      revisionCount: 1,
      postRetentionDays: 30,
      usageRightsTr: "30 gün",
      usageRightsEn: "30 days",
      paidAdsReuseAllowed: false,
      usageDurationDays: 30,
      exclusivityTermsTr: "Yok",
      isUgcService: false,
      isActive: true,
      updatedAt: "2026-12-18T10:00:00.000Z",
    });

    // 1. Admin places creator into Giyim and sets Giyim floor to 5.000 TL and creator commission to 10%
    signInAs("admin_1", "ADMIN");
    const catRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "SET_CREATOR_CATEGORIES",
        creatorId: "cr_1",
        categorySlugs: ["giyim", "kozmetik"],
      })
    );
    expect(catRes.status).toBe(200);
    expect(readDoc("influnex_publicCreatorProfiles", "cr_1")?.categorySlugs).toEqual([
      "giyim",
      "kozmetik",
    ]);

    signInAs("admin_1", "ADMIN");
    const badFloorRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "SET_CATEGORY_FLOOR_PRICE",
        categorySlug: "giyim",
        minPriceMinorUnits: 5_000, // 50 TL invalid
      })
    );
    expect(badFloorRes.status).toBe(400);

    signInAs("admin_1", "ADMIN");
    const floorRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "SET_CATEGORY_FLOOR_PRICE",
        categorySlug: "giyim",
        minPriceMinorUnits: 500_000, // 5.000 TL
      })
    );
    expect(floorRes.status).toBe(200);

    const publicPricing = await categoryPricingGet();
    const pricingBody = (await publicPricing.json()) as {
      pricesMinorUnits: Record<string, number>;
    };
    expect(pricingBody.pricesMinorUnits.giyim).toBe(500_000);

    signInAs("admin_1", "ADMIN");
    const commRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "SET_CREATOR_COMMISSION",
        creatorId: "cr_1",
        commissionBps: 1000, // 10%
      })
    );
    expect(commRes.status).toBe(200);

    // 2. Advertiser direct checkout at 3.000 TL is blocked because Giyim floor is 5.000 TL
    signInAs("adv_1", "ADVERTISER");
    const blockedOrderRes = await ordersPost(
      jsonRequest("/api/v1/orders", {
        sourceType: "DIRECT_SERVICE",
        serviceId: "srv_1",
        advertiserBrandName: "Moda Evi",
        acceptedTermsVersion: "2026-12-v1",
      })
    );
    expect(blockedOrderRes.status).toBe(409);
    const blockedBody = (await blockedOrderRes.json()) as { error: string };
    expect(blockedBody.error).toBe("BELOW_CATEGORY_FLOOR");

    // 3. Advertiser submits 3.000 TL custom brand offer
    signInAs("adv_1", "ADVERTISER");
    const offerRes = await brandOffersPost(
      jsonRequest("/api/v1/brand-offers", {
        creatorId: "cr_1",
        categorySlug: "giyim",
        platform: "INSTAGRAM",
        proposedPriceMinorUnits: 300_000,
        deliveryDays: 5,
        sourceChannel: "CREATOR_INVITE",
        brief: "Yeni sezon ceket koleksiyonu için 1 Reels + 2 Story.",
        advertiserBrandName: "Moda Evi",
      })
    );
    expect(offerRes.status).toBe(201);
    const offer = (await offerRes.json()) as {
      id: string;
      status: string;
      sourceChannel?: string;
      categoryFloorMinorUnits: number;
    };
    expect(offer.status).toBe("PENDING_ADMIN_REVIEW");
    expect(offer.sourceChannel).toBe("CREATOR_INVITE");
    expect(offer.categoryFloorMinorUnits).toBe(500_000);
    expect(emailMocks.sendBrandOfferAdminEmail).toHaveBeenCalledTimes(1);

    // 4. Creator CANNOT see the offer or self-approve before Admin approves it
    signInAs("cr_1", "CREATOR");
    const creatorEarlyList = await brandOffersGet(
      jsonRequest("/api/v1/brand-offers")
    );
    const earlyItems = (await creatorEarlyList.json()) as { items: unknown[] };
    expect(earlyItems.items).toHaveLength(0);

    signInAs("cr_1", "CREATOR");
    const forbiddenApprove = await brandOfferActionPost(
      jsonRequest(`/api/v1/brand-offers/${offer.id}/action`, {
        action: "ADMIN_APPROVE",
      }),
      { params: Promise.resolve({ id: offer.id }) }
    );
    expect(forbiddenApprove.status).toBe(403);

    // Payout info reports the creator's custom 10% commission rate
    signInAs("cr_1", "CREATOR");
    const payoutRes = await creatorPayoutInfoGet(
      jsonRequest("/api/v1/creators/payout-info")
    );
    expect(payoutRes.status).toBe(200);
    const payoutBody = (await payoutRes.json()) as {
      commissionBps: number;
      creatorPayoutBps: number;
      isCustomCommission: boolean;
    };
    expect(payoutBody.commissionBps).toBe(1000);
    expect(payoutBody.creatorPayoutBps).toBe(9000);
    expect(payoutBody.isCustomCommission).toBe(true);

    // 5. Admin approves the 3.000 TL offer -> forwards to Creator
    signInAs("admin_1", "ADMIN");
    const approveRes = await brandOfferActionPost(
      jsonRequest(`/api/v1/brand-offers/${offer.id}/action`, {
        action: "ADMIN_APPROVE",
        note: "3.000 TL uygun görüldü.",
      }),
      { params: Promise.resolve({ id: offer.id }) }
    );
    expect(approveRes.status).toBe(200);
    expect(readDoc("influnex_brandOffers", offer.id)?.status).toBe(
      "PENDING_CREATOR_APPROVAL"
    );
    expect(emailMocks.sendBrandOfferApprovedToCreatorEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: "cr_1@ornek.com",
        commissionBps: 1000,
        agreedPriceMinorUnits: 300_000,
      })
    );

    // 6. Creator now sees and accepts the offer -> atomically creates PAYMENT_PENDING order with 10% commission
    signInAs("cr_1", "CREATOR");
    const creatorVisibleList = await brandOffersGet(
      jsonRequest("/api/v1/brand-offers")
    );
    const visibleItems = (await creatorVisibleList.json()) as {
      items: Array<{ id: string }>;
    };
    expect(visibleItems.items).toHaveLength(1);

    signInAs("cr_1", "CREATOR");
    const acceptRes = await brandOfferActionPost(
      jsonRequest(`/api/v1/brand-offers/${offer.id}/action`, {
        action: "CREATOR_ACCEPT",
      }),
      { params: Promise.resolve({ id: offer.id }) }
    );
    expect(acceptRes.status).toBe(200);
    const acceptBody = (await acceptRes.json()) as {
      offer: { status: string; orderId: string; orderCode: string };
      order: {
        id: string;
        status: string;
        sourceType: string;
        snapshot: {
          grossAmountMinorUnits: number;
          commissionBps: number;
          platformCommissionMinorUnits: number;
          creatorNetPayoutMinorUnits: number;
        };
      };
    };
    expect(acceptBody.offer.status).toBe("ACCEPTED_AWAITING_PAYMENT");
    expect(acceptBody.order.status).toBe("PAYMENT_PENDING");
    expect(acceptBody.order.sourceType).toBe("BRAND_OFFER");
    expect(acceptBody.order.snapshot.grossAmountMinorUnits).toBe(300_000);
    expect(acceptBody.order.snapshot.commissionBps).toBe(1000);
    expect(acceptBody.order.snapshot.platformCommissionMinorUnits).toBe(30_000);
    expect(acceptBody.order.snapshot.creatorNetPayoutMinorUnits).toBe(270_000);
    expect(emailMocks.sendBrandOfferAcceptedToAdvertiserEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: "adv_1@ornek.com",
        orderCode: acceptBody.offer.orderCode,
        agreedPriceMinorUnits: 300_000,
      })
    );

    // 7. Double-accept is rejected cleanly (no duplicate order)
    signInAs("cr_1", "CREATOR");
    const duplicateAccept = await brandOfferActionPost(
      jsonRequest(`/api/v1/brand-offers/${offer.id}/action`, {
        action: "CREATOR_ACCEPT",
      }),
      { params: Promise.resolve({ id: offer.id }) }
    );
    expect(duplicateAccept.status).toBe(409);

    // 8. Setting commission for a non-existent creator returns 404
    signInAs("admin_1", "ADMIN");
    const unknownCommRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "SET_CREATOR_COMMISSION",
        creatorId: "does-not-exist",
        commissionBps: 800,
      })
    );
    expect(unknownCommRes.status).toBe(404);

    // 9. Deleting a creator automatically cancels any open brand offers targeting them
    seedDoc("influnex_brandOffers", "ofr_open_del", {
      id: "ofr_open_del",
      tenantId: "influnex",
      advertiserId: "adv_1",
      creatorId: "cr_1",
      status: "PENDING_ADMIN_REVIEW",
    });
    signInAs("admin_1", "ADMIN");
    const delRes = await adminWorkspacePost(
      jsonRequest("/api/v1/admin/workspace", {
        action: "DELETE_CREATOR",
        creatorId: "cr_1",
      })
    );
    expect(delRes.status).toBe(200);
    expect(readDoc("influnex_brandOffers", "ofr_open_del")?.status).toBe(
      "CANCELLED"
    );
  });
});
