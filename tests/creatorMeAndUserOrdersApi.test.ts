import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildInitialsAvatarDataUri, extractInitials } from "@/lib/avatar";

const {
  verifyIdTokenMock,
  getUserMock,
  whereGetMock,
  docGetMock,
  docSetMock,
  collectionGetMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getUserMock: vi.fn(),
  whereGetMock: vi.fn(),
  docGetMock: vi.fn(),
  docSetMock: vi.fn(),
  collectionGetMock: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: {
      verifyIdToken: verifyIdTokenMock,
      getUser: getUserMock,
    },
    firestore: {
      collection: (name: string) => ({
        get: () => collectionGetMock(name),
        where: (field: string, op: string, val: unknown) => ({
          get: () => whereGetMock(name, field, op, val),
        }),
        doc: (docId: string) => ({
          get: () => docGetMock(name, docId),
          set: (data: unknown, opts?: unknown) =>
            docSetMock(name, docId, data, opts),
        }),
      }),
    },
  }),
}));

import { POST as upsertOwnProfile } from "@/app/api/v1/creators/me/route";
import { POST as postOrderUserAction } from "@/app/api/v1/orders/user-action/route";
import {
  invalidateLiveStoreCache,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";

describe("Phase A Upgrades: Creator Profile Security, Live Showcase Authenticity & Order Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  it("generates gender-neutral SVG monogram avatars with Turkish uppercase initials", () => {
    expect(extractInitials("Ömer Göçmen")).toBe("ÖG");
    expect(extractInitials("Çağla")).toBe("ÇA");
    const uri = buildInitialsAvatarDataUri("İrem Şahin");
    expect(uri.startsWith("data:image/svg+xml;utf8,")).toBe(true);
    expect(decodeURIComponent(uri)).toContain("İŞ");
  });

  it("excludes synthetic cr_gen_* clones from liveStore when Firestore is connected", async () => {
    collectionGetMock.mockResolvedValue({
      docs: [
        {
          id: "uid_real_1",
          data: () => ({
            id: "uid_real_1",
            tenantId: "influnex",
            username: "gercek-yayinci",
            displayName: "Gerçek Yayıncı",
            citySlug: "istanbul",
            cityNameTr: "İstanbul",
            categorySlugs: ["kozmetik"],
            platforms: ["INSTAGRAM"],
            primaryPlatform: "INSTAGRAM",
            totalFollowers: 42000,
            status: "APPROVED",
          }),
        },
      ],
    });

    const liveResult = await searchLiveCreators({ limit: 500 });
    expect(liveResult.items.some((c) => c.id.startsWith("cr_gen_"))).toBe(
      false
    );
    expect(liveResult.items.some((c) => c.username === "guldkoc")).toBe(true);
    expect(liveResult.items.some((c) => c.username === "gercek-yayinci")).toBe(
      true
    );

    const homepage = await searchLiveCreators({
      limit: 24,
      authenticOnly: true,
    });
    expect(homepage.items.some((c) => c.username === "guldkoc")).toBe(false);
    expect(homepage.items.some((c) => c.id.startsWith("cr_gen_"))).toBe(false);
    expect(homepage.items.map((c) => c.username)).toEqual(["gercek-yayinci"]);
    expect(homepage.total).toBe(1);
  });

  it("uses a creator's cheapest active package as the starting price on live listings", async () => {
    const creatorDoc = (id: string, username: string) => ({
      id,
      data: () => ({
        id,
        tenantId: "influnex",
        username,
        displayName: username,
        citySlug: "adana",
        cityNameTr: "Adana",
        categorySlugs: ["moda"],
        platforms: ["INSTAGRAM"],
        primaryPlatform: "INSTAGRAM",
        startingPriceMinorUnits: 0,
        status: "APPROVED",
      }),
    });
    const serviceDoc = (id: string, priceMinorUnits: number, isActive = true) => ({
      id,
      data: () => ({
        id,
        tenantId: "influnex",
        creatorId: "uid_hande",
        creatorUsername: "hande",
        titleTr: "Reels paketi",
        priceMinorUnits,
        isActive,
      }),
    });
    collectionGetMock.mockImplementation(async (name: string) =>
      name === "influnex_services"
        ? {
            docs: [
              serviceDoc("srv_a", 350_000),
              serviceDoc("srv_b", 180_000),
              serviceDoc("srv_off", 50_000, false),
            ],
          }
        : {
            docs: [
              creatorDoc("uid_hande", "hande"),
              creatorDoc("uid_new", "yeni-uye"),
            ],
          }
    );

    const live = await searchLiveCreators({ authenticOnly: true });
    const priceOf = (username: string) =>
      live.items.find((c) => c.username === username)?.startingPriceMinorUnits;
    expect(priceOf("hande")).toBe(180_000);
    expect(priceOf("yeni-uye")).toBe(0);

    const priced = await searchLiveCreators({
      authenticOnly: true,
      minPriceMinorUnits: 100_000,
    });
    expect(priced.items.map((c) => c.username)).toEqual(["hande"]);

    const merged = await searchLiveCreators({ limit: 500 });
    expect(
      merged.items.find((c) => c.username === "hande")?.startingPriceMinorUnits
    ).toBe(180_000);
  });

  it("blocks reserved SEO slugs and taken usernames on POST /api/v1/creators/me", async () => {
    verifyIdTokenMock.mockResolvedValue({
      uid: "creator_uid_1",
      email: "creator1@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });

    // 1. Reserved city slug ("istanbul") -> 409
    const reservedRes = await upsertOwnProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Test Yayıncı",
          username: "istanbul",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "kozmetik",
          platform: "INSTAGRAM",
          followers: 15000,
        }),
      })
    );
    expect(reservedRes.status).toBe(409);

    // 2. Username owned by another Firestore UID -> 409
    whereGetMock.mockResolvedValueOnce({
      docs: [{ id: "other_creator_uid", data: () => ({ username: "alindi" }) }],
    });
    const takenRes = await upsertOwnProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Test Yayıncı",
          username: "alindi",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "kozmetik",
          platform: "INSTAGRAM",
          followers: 15000,
        }),
      })
    );
    expect(takenRes.status).toBe(409);

    // 3. Valid unique username -> 200 & tracks previousUsernames
    whereGetMock.mockResolvedValueOnce({ docs: [] });
    docGetMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({ username: "eski-kullanici-adi" }),
    });
    getUserMock.mockResolvedValueOnce({ photoURL: null });
    docSetMock.mockResolvedValueOnce(undefined);

    const okRes = await upsertOwnProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Ömer Göçmen",
          username: "omer-gocmen",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "teknoloji",
          platform: "YOUTUBE",
          followers: 55000,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_publicCreatorProfiles",
      "creator_uid_1",
      expect.objectContaining({
        username: "omer-gocmen",
        previousUsernames: ["eski-kullanici-adi"],
        startingPriceMinorUnits: 0,
      }),
      { merge: true }
    );
  });

  it("enforces IDOR and persists creator delivery & advertiser bank refs via /api/v1/orders/user-action", async () => {
    // Wrong creator trying to deliver another creator's order -> 403
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "intruder_creator",
      email: "intruder@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    docGetMock.mockResolvedValueOnce({
      id: "INF-2026-000010",
      exists: true,
      data: () => ({
        tenantId: "influnex",
        orderCode: "INF-2026-000010",
        advertiserId: "adv_1",
        creatorId: "real_creator_1",
      }),
    });

    const forbiddenRes = await postOrderUserAction(
      new Request("https://www.influnex.com.tr/api/v1/orders/user-action", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "SUBMIT_CREATOR_DELIVERY",
          orderCode: "INF-2026-000010",
          publishUrl: "https://www.instagram.com/reel/ABC123/",
        }),
      })
    );
    expect(forbiddenRes.status).toBe(403);

    // Legitimate creator -> 200 persisted
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "real_creator_1",
      email: "real@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    docGetMock.mockResolvedValueOnce({
      id: "INF-2026-000010",
      exists: true,
      data: () => ({
        tenantId: "influnex",
        orderCode: "INF-2026-000010",
        advertiserId: "adv_1",
        creatorId: "real_creator_1",
      }),
    });
    docSetMock.mockResolvedValueOnce(undefined);

    const okDelivery = await postOrderUserAction(
      new Request("https://www.influnex.com.tr/api/v1/orders/user-action", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "SUBMIT_CREATOR_DELIVERY",
          orderCode: "INF-2026-000010",
          publishUrl: "https://www.instagram.com/reel/ABC123/",
        }),
      })
    );
    expect(okDelivery.status).toBe(200);
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_orders",
      "INF-2026-000010",
      expect.objectContaining({
        publishUrl: "https://www.instagram.com/reel/ABC123/",
        state: "COMPLETED",
        adDisclosureVerified: true,
      }),
      { merge: true }
    );
  });

  it("allows unverified email/password creators to save profile and syncs service creatorUsername + active price", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_unverified_1",
      email: "yeniyayinci@example.com",
      email_verified: false,
      role: "CREATOR",
    });
    whereGetMock
      .mockResolvedValueOnce({ docs: [] }) // username check
      .mockResolvedValueOnce({
        docs: [
          {
            id: "srv_berfin_1",
            data: () => ({
              creatorId: "creator_unverified_1",
              creatorUsername: "eski-kullanici",
              priceMinorUnits: 353_000,
              isActive: true,
            }),
          },
        ],
      });
    docGetMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({ username: "eski-kullanici", startingPriceMinorUnits: 200_000 }),
    });
    getUserMock.mockResolvedValueOnce({ photoURL: null });
    docSetMock.mockResolvedValue(undefined);

    const res = await upsertOwnProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-unverified-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Berfin Güler",
          username: "berfinguler",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "guzellik-kozmetik",
          platform: "INSTAGRAM",
          followers: 12_500,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_publicCreatorProfiles",
      "creator_unverified_1",
      expect.objectContaining({
        username: "berfinguler",
        startingPriceMinorUnits: 353_000,
      }),
      { merge: true }
    );
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_services",
      "srv_berfin_1",
      expect.objectContaining({
        creatorUsername: "berfinguler",
      }),
      { merge: true }
    );
  });

  it("resets stale startingPriceMinorUnits to 0 when a live creator has no active packages left", async () => {
    collectionGetMock.mockImplementation(async (name: string) =>
      name === "influnex_services"
        ? { docs: [] }
        : {
            docs: [
              {
                id: "uid_stale",
                data: () => ({
                  id: "uid_stale",
                  tenantId: "influnex",
                  username: "stalesilindi",
                  displayName: "Paketi Silindi",
                  citySlug: "istanbul",
                  cityNameTr: "İstanbul",
                  categorySlugs: ["moda-yasam"],
                  platforms: ["INSTAGRAM"],
                  primaryPlatform: "INSTAGRAM",
                  totalFollowers: 5000,
                  startingPriceMinorUnits: 350_000,
                  status: "APPROVED",
                }),
              },
            ],
          }
    );

    const live = await searchLiveCreators({ authenticOnly: true });
    expect(live.items.find((c) => c.username === "stalesilindi")?.startingPriceMinorUnits).toBe(0);
  });

  it("preserves socialLinks (Instagram + TikTok) across Firestore liveStore normalization and /api/v1/creators/me updates", async () => {
    collectionGetMock.mockImplementation(async (name: string) =>
      name === "influnex_services"
        ? { docs: [] }
        : {
            docs: [
              {
                id: "cr_adana_guzellik_guldkoc",
                data: () => ({
                  id: "cr_adana_guzellik_guldkoc",
                  tenantId: "influnex",
                  username: "guldkoc",
                  displayName: "Gül Koç",
                  citySlug: "adana",
                  cityNameTr: "Adana",
                  categorySlugs: ["guzellik"],
                  platforms: ["INSTAGRAM", "TIKTOK", "UGC"],
                  primaryPlatform: "INSTAGRAM",
                  socialProfileUrl: "https://www.instagram.com/guldkoc/",
                  socialLinks: {
                    INSTAGRAM: "https://www.instagram.com/guldkoc/",
                    TIKTOK: "https://www.tiktok.com/@guldkoc",
                  },
                  status: "APPROVED",
                }),
              },
            ],
          }
    );

    const tiktokCreators = await searchLiveCreators({
      platform: "TIKTOK",
      authenticOnly: true,
    });
    const gul = tiktokCreators.items.find((c) => c.username === "guldkoc");
    expect(gul?.socialLinks).toEqual({
      INSTAGRAM: "https://www.instagram.com/guldkoc/",
      TIKTOK: "https://www.tiktok.com/@guldkoc",
    });

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_tiktok_1",
      email: "tiktok@example.com",
      email_verified: true,
      role: "CREATOR",
    });
    whereGetMock.mockResolvedValue({ docs: [] });
    docGetMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        username: "guldkoc-test",
        platforms: ["INSTAGRAM"],
        socialLinks: {
          INSTAGRAM: "https://www.instagram.com/guldkoc-test/",
        },
      }),
    });
    getUserMock.mockResolvedValueOnce({ photoURL: null });
    docSetMock.mockResolvedValue(undefined);

    const saveRes = await upsertOwnProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Gül Koç Test",
          username: "guldkoc-test",
          citySlug: "adana",
          cityNameTr: "Adana",
          categorySlug: "guzellik-kozmetik",
          platform: "INSTAGRAM",
          followers: 10398,
          socialUrl: "https://www.instagram.com/guldkoc-test/",
          tiktokUrl: "https://www.tiktok.com/@guldkoc-test",
        }),
      })
    );
    expect(saveRes.status).toBe(200);
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_publicCreatorProfiles",
      "creator_tiktok_1",
      expect.objectContaining({
        platforms: expect.arrayContaining(["INSTAGRAM", "TIKTOK"]),
        socialLinks: {
          INSTAGRAM: "https://www.instagram.com/guldkoc-test/",
          TIKTOK: "https://www.tiktok.com/@guldkoc-test",
        },
      }),
      { merge: true }
    );
  });

  it("drops broken whitespace socialProfileUrl values during Firestore liveStore normalization", async () => {
    collectionGetMock.mockImplementation(async (name: string) =>
      name === "influnex_services"
        ? { docs: [] }
        : {
            docs: [
              {
                id: "uid_broken_social",
                data: () => ({
                  id: "uid_broken_social",
                  tenantId: "influnex",
                  username: "broken-social-test",
                  displayName: "Broken Social Test",
                  citySlug: "istanbul",
                  cityNameTr: "İstanbul",
                  categorySlugs: ["teknoloji"],
                  platforms: ["INSTAGRAM"],
                  primaryPlatform: "INSTAGRAM",
                  socialProfileUrl:
                    "https://www.instagram.com/Instagram : cihaztv Youtube : @cihaztvvideo/",
                  status: "APPROVED",
                }),
              },
            ],
          }
    );

    const live = await searchLiveCreators({ authenticOnly: true });
    const matched = live.items.find((c) => c.username === "broken-social-test");
    expect(matched?.socialProfileUrl).toBeUndefined();
    expect(matched?.socialLinks).toBeUndefined();
  });
});
