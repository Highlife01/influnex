import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeAuth,
  fakeFirestore,
  jsonRequest,
  listDocs,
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

vi.mock("@/lib/notifications/mailer", () => ({
  sendWelcomeNotification: vi.fn().mockResolvedValue({ sent: false }),
}));

import { POST as syncAuthProfile } from "@/app/api/auth/profile/route";
import { GET as getAdminWorkspace } from "@/app/api/v1/admin/workspace/route";
import { POST as postAttributionHit } from "@/app/api/v1/attribution/hit/route";
import { POST as createCampaign } from "@/app/api/v1/campaigns/route";
import { POST as createOrder } from "@/app/api/v1/orders/route";
import { SUPER_ADMIN_EMAIL } from "@/lib/auth/roles";
import {
  buildFirmanexTrackingUrl,
  extractAttributionFromLocation,
  isAttributionExpired,
} from "@/lib/analytics/utmAttribution";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";

describe("Firmanex & UTM Attribution Measurement", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  it("extracts the exact Firmanex banner URL and auto-tags passive firmanex.com referrers", () => {
    const targetUrl = new URL(
      "https://www.influnex.com.tr/tr?utm_campaign=grid&utm_medium=banner&utm_source=firmanex"
    );
    const extracted = extractAttributionFromLocation({
      search: targetUrl.search,
      pathname: targetUrl.pathname,
      referrer: "",
      now: "2026-12-25T09:00:00.000Z",
    });

    expect(extracted).toEqual({
      utmSource: "firmanex",
      utmMedium: "banner",
      utmCampaign: "grid",
      landingPath: "/tr",
      capturedAt: "2026-12-25T09:00:00.000Z",
    });

    const referrerOnly = extractAttributionFromLocation({
      search: "",
      pathname: "/tr/influencer",
      referrer: "https://www.firmanex.com/vitrin",
      now: "2026-12-25T09:05:00.000Z",
    });

    expect(referrerOnly).toEqual({
      utmSource: "firmanex",
      utmMedium: "referral",
      landingPath: "/tr/influencer",
      referrerHost: "firmanex.com",
      capturedAt: "2026-12-25T09:05:00.000Z",
    });

    expect(
      extractAttributionFromLocation({
        search: "",
        pathname: "/tr",
        referrer: "https://www.influnex.com.tr/tr/influencer",
      })
    ).toBeNull();

    expect(
      isAttributionExpired(
        { capturedAt: "2026-11-01T00:00:00.000Z" },
        Date.parse("2026-12-25T09:00:00.000Z")
      )
    ).toBe(true);

    expect(
      buildFirmanexTrackingUrl({
        path: "/tr",
        utmSource: "Firmanex",
        utmMedium: "Banner",
        utmCampaign: "Grid",
      })
    ).toBe(
      "https://www.influnex.com.tr/tr?utm_campaign=grid&utm_medium=banner&utm_source=firmanex"
    );
  });

  it("persists zero-PII UTM hits via /api/v1/attribution/hit and enforces rate limits", async () => {
    const emptyRes = await postAttributionHit(
      jsonRequest("/api/v1/attribution/hit", { landingPath: "/tr" })
    );
    expect(emptyRes.status).toBe(400);

    const hitRes = await postAttributionHit(
      jsonRequest(
        "/api/v1/attribution/hit",
        {
          utmSource: "Firmanex",
          utmMedium: "Banner",
          utmCampaign: "Grid",
          landingPath: "/tr",
          locale: "tr",
        },
        {
          "fastly-client-ip": "198.51.100.42",
          "user-agent": "VitestAgent/1.0",
        }
      )
    );
    expect(hitRes.status).toBe(201);
    expect(hitRes.headers.get("Cache-Control")).toContain("no-store");

    const hits = listDocs("influnex_attributionHits");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      tenantId: "influnex",
      utmSource: "firmanex",
      utmMedium: "banner",
      utmCampaign: "grid",
      landingPath: "/tr",
      locale: "tr",
    });
    expect(typeof hits[0]?.sessionFingerprint).toBe("string");
    expect(String(hits[0]?.sessionFingerprint)).toHaveLength(24);
    expect(JSON.stringify(hits[0])).not.toContain("198.51.100.42");

    // 29 more allowed (total 30 within 1 minute for a dedicated test IP), 31st rate-limited
    for (let i = 0; i < 30; i += 1) {
      await postAttributionHit(
        jsonRequest(
          "/api/v1/attribution/hit",
          { utmSource: "firmanex", utmCampaign: "grid" },
          { "fastly-client-ip": "198.51.100.99" }
        )
      );
    }
    const throttled = await postAttributionHit(
      jsonRequest(
        "/api/v1/attribution/hit",
        { utmSource: "firmanex", utmCampaign: "grid" },
        { "fastly-client-ip": "198.51.100.99" }
      )
    );
    expect(throttled.status).toBe(429);
  });

  it("preserves first-touch Firmanex attribution across user signup, campaign, order, and admin workspace", async () => {
    await postAttributionHit(
      jsonRequest(
        "/api/v1/attribution/hit",
        {
          utmSource: "firmanex",
          utmMedium: "banner",
          utmCampaign: "grid",
          landingPath: "/tr",
          locale: "tr",
        },
        { "fastly-client-ip": "203.0.113.10" }
      )
    );

    // 1. Advertiser signs up with Firmanex attribution
    fakeAuth.getUser.mockResolvedValue({
      uid: "adv_firmanex",
      email: "adv_firmanex@ornek.com",
      customClaims: {},
    });
    signInAs("adv_firmanex", "ADVERTISER", { name: "Kozmetik Markası" });
    const firstProfileRes = await syncAuthProfile(
      jsonRequest("/api/auth/profile", {
        role: "ADVERTISER",
        displayName: "Kozmetik Markası",
        attribution: {
          utmSource: "Firmanex",
          utmMedium: "Banner",
          utmCampaign: "Grid",
          landingPath: "/tr",
        },
      })
    );
    expect(firstProfileRes.status).toBe(200);

    // Later login from another UTM must NOT overwrite first-touch attribution
    signInAs("adv_firmanex", "ADVERTISER", { name: "Kozmetik Markası" });
    await syncAuthProfile(
      jsonRequest("/api/auth/profile", {
        role: "ADVERTISER",
        attribution: {
          utmSource: "instagram",
          utmMedium: "social",
          utmCampaign: "retarget",
        },
      })
    );

    const savedUser = readDoc("influnex_users", "adv_firmanex");
    expect(savedUser?.attribution).toMatchObject({
      utmSource: "firmanex",
      utmMedium: "banner",
      utmCampaign: "grid",
      landingPath: "/tr",
    });

    // 2. Campaign inherits attribution from user doc when not sent explicitly
    signInAs("adv_firmanex", "ADVERTISER");
    const cmpRes = await createCampaign(
      jsonRequest("/api/v1/campaigns", {
        title: "Firmanex Marka İlanı",
        brandName: "Kozmetik Markası",
        description:
          "Yeni bakım serimiz için 15-45 saniye Instagram Reels içerik üretimi arıyoruz.",
        productOrService: "Cilt Bakım Serumu",
        targetAudience: "18-40 yaş kadın kullanıcılar",
        requestedPlatforms: ["INSTAGRAM"],
        requestedContentType: "Instagram Reels",
        categorySlug: "guzellik",
        budgetMinorUnits: 800_000,
        minFollowers: 5000,
        deliveryDeadline: "2027-01-15",
        applicationDeadline: "2027-01-05",
        requiresProductSampleShipping: true,
        usageRights: "30 gün organik paylaşım",
        brandRules: "#reklam etiketi zorunlu",
        campaignType: "PAID",
      })
    );
    expect(cmpRes.status).toBe(201);
    const createdCampaign = (await cmpRes.json()) as {
      id: string;
      attribution?: { utmSource?: string; utmCampaign?: string };
    };
    expect(createdCampaign.attribution).toMatchObject({
      utmSource: "firmanex",
      utmMedium: "banner",
      utmCampaign: "grid",
    });

    // 3. Direct service order inherits attribution from user doc
    seedDoc("influnex_publicCreatorProfiles", "cr_1", {
      id: "cr_1",
      tenantId: "influnex",
      username: "ayse-creator",
      displayName: "Ayşe Yılmaz",
      categorySlugs: ["guzellik"],
      status: "APPROVED",
    });
    seedDoc("influnex_services", "srv_1", {
      id: "srv_1",
      tenantId: "influnex",
      creatorId: "cr_1",
      creatorUsername: "ayse-creator",
      titleTr: "Instagram Reels Tanıtım Paketi",
      platform: "INSTAGRAM",
      priceMinorUnits: 350_000,
      deliveryDays: 3,
      revisionCount: 1,
      usageRightsTr: "30 gün organik paylaşım",
      paidAdsReuseAllowed: false,
      isActive: true,
    });

    signInAs("adv_firmanex", "ADVERTISER");
    const orderRes = await createOrder(
      jsonRequest("/api/v1/orders", {
        sourceType: "DIRECT_SERVICE",
        advertiserBrandName: "Kozmetik Markası",
        serviceId: "srv_1",
        acceptedTermsVersion: "v1.1",
      })
    );
    expect(orderRes.status).toBe(201);
    const createdOrder = (await orderRes.json()) as {
      id: string;
      attribution?: { utmSource?: string; utmCampaign?: string };
    };
    expect(createdOrder.attribution).toMatchObject({
      utmSource: "firmanex",
      utmMedium: "banner",
      utmCampaign: "grid",
    });

    // 4. Superadmin workspace exposes attributionHits + attributed records
    signInAs("admin_1", "ADMIN", { email: SUPER_ADMIN_EMAIL });
    const adminRes = await getAdminWorkspace(
      jsonRequest("/api/v1/admin/workspace")
    );
    expect(adminRes.status).toBe(200);
    const workspace = (await adminRes.json()) as {
      attributionHits?: Array<{ utmSource?: string; utmCampaign?: string }>;
      users?: Array<{ uid: string; attribution?: { utmSource?: string } }>;
      campaigns?: Array<{ id: string; attribution?: { utmSource?: string } }>;
      orders?: Array<{ id: string; attribution?: { utmSource?: string } }>;
    };
    expect(workspace.attributionHits).toHaveLength(1);
    expect(workspace.attributionHits?.[0]).toMatchObject({
      utmSource: "firmanex",
      utmMedium: "banner",
      utmCampaign: "grid",
    });
    expect(
      workspace.users?.find((u) => u.uid === "adv_firmanex")?.attribution
        ?.utmSource
    ).toBe("firmanex");
    expect(workspace.campaigns?.[0]?.attribution?.utmSource).toBe("firmanex");
    expect(workspace.orders?.[0]?.attribution?.utmSource).toBe("firmanex");
  });
});
