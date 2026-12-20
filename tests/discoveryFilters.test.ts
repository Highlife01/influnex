import { beforeEach, describe, expect, it, vi } from "vitest";

const collections = new Map<string, Array<Record<string, unknown>>>();

vi.mock("@/lib/firebase/admin", () => ({
  getInfluNexAdminServices: () => ({
    firestore: {
      collection: (name: string) => ({
        get: async () => ({
          docs: (collections.get(name) || []).map((row) => ({
            id: String(row.id),
            data: () => row,
          })),
        }),
      }),
    },
  }),
}));

import { invalidateLiveStoreCache, searchLiveCreators } from "@/lib/data/liveStore";

function makeCreator(overrides: Record<string, unknown>) {
  return {
    id: "cr_test",
    tenantId: "influnex",
    username: "testcreator",
    displayName: "Test Creator",
    countryCode: "TR",
    citySlug: "adana",
    cityNameTr: "Adana",
    cityNameEn: "Adana",
    categorySlugs: ["giyim"],
    platforms: ["INSTAGRAM"],
    totalFollowers: 15000,
    averageEngagementRate: 4.2,
    startingPriceMinorUnits: 0,
    status: "APPROVED",
    metricVerificationSource: "USER_DECLARED",
    qualityScore: 80,
    offersUgc: false,
    spokenLanguages: ["tr"],
    updatedAt: "2026-12-20T00:00:00.000Z",
    ...overrides,
  };
}

describe("searchLiveCreators combined filters", () => {
  beforeEach(() => {
    collections.clear();
    invalidateLiveStoreCache();

    collections.set("influnex_publicCreatorProfiles", [
      makeCreator({
        id: "cr_unpriced",
        username: "unpriced",
        citySlug: "adana",
        categorySlugs: ["giyim"],
        platforms: ["INSTAGRAM"],
        totalFollowers: 20000,
        metricVerificationSource: "ADMIN_VERIFIED",
      }),
      makeCreator({
        id: "cr_budget",
        username: "budget",
        citySlug: "adana",
        categorySlugs: ["giyim", "kozmetik"],
        platforms: ["INSTAGRAM", "TIKTOK"],
        totalFollowers: 12000,
        metricVerificationSource: "API_VERIFIED",
      }),
      makeCreator({
        id: "cr_premium",
        username: "premium",
        citySlug: "istanbul",
        categorySlugs: ["elektronik"],
        platforms: ["YOUTUBE"],
        totalFollowers: 85000,
        metricVerificationSource: "ADMIN_VERIFIED",
      }),
    ]);

    collections.set("influnex_services", [
      {
        id: "srv_budget",
        tenantId: "influnex",
        creatorId: "cr_budget",
        creatorUsername: "budget",
        titleTr: "Reels Paketi",
        platform: "INSTAGRAM",
        priceMinorUnits: 450000,
        deliveryDays: 3,
        isActive: true,
      },
      {
        id: "srv_premium",
        tenantId: "influnex",
        creatorId: "cr_premium",
        creatorUsername: "premium",
        titleTr: "YouTube İnceleme",
        platform: "YOUTUBE",
        priceMinorUnits: 2500000,
        deliveryDays: 5,
        isActive: true,
      },
    ]);
  });

  it("excludes unpriced creators (0 minor units) when maxPriceMinorUnits is set", async () => {
    const res = await searchLiveCreators({ maxPriceMinorUnits: 500000 });
    expect(res.items.map((c) => c.username)).toEqual(["budget"]);
  });

  it("filters accurately by combined city, category, platform, minFollowers, and verifiedOnly", async () => {
    const res = await searchLiveCreators({
      citySlug: "adana",
      categorySlug: "kozmetik",
      platform: "TIKTOK",
      minFollowers: 10000,
      verifiedOnly: true,
    });
    expect(res.items.map((c) => c.username)).toEqual(["budget"]);

    const none = await searchLiveCreators({
      citySlug: "adana",
      minFollowers: 50000,
    });
    expect(none.total).toBe(0);
  });
});
