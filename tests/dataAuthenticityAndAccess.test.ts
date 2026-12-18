import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendWelcomeMock } = vi.hoisted(() => ({ sendWelcomeMock: vi.fn() }));

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

vi.mock("@/lib/email/welcomeEmail", () => ({
  sendWelcomeEmailViaSmtp: sendWelcomeMock,
}));

vi.mock("@/lib/email/proposalNotificationEmail", () => ({
  resolveAdvertiserNotificationTarget: async () => null,
  sendProposalNotificationViaSmtp: vi.fn(),
}));

import { POST as syncAuthProfile } from "@/app/api/auth/profile/route";
import { POST as sendWelcome } from "@/app/api/auth/welcome/route";
import { POST as adminWorkspace } from "@/app/api/v1/admin/workspace/route";
import { POST as saveOwnProfile } from "@/app/api/v1/creators/me/route";
import { POST as submitProposal } from "@/app/api/v1/proposals/route";
import {
  DELETE as deleteServicePackage,
  POST as upsertServicePackage,
} from "@/app/api/v1/services/route";
import {
  getLiveCreatorServices,
  getLiveOpenCampaigns,
  invalidateLiveStoreCache,
  resolveLiveDiscoverySlug,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import {
  resetApiRateLimitBuckets,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import { getClientRateKeys } from "@/lib/security/rateLimit";
import { serializeJsonLd } from "@/lib/seo/jsonLd";
import {
  fakeAuth,
  jsonRequest,
  listDocs,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

const approvedProfile = (id: string, username: string, extra = {}) => ({
  id,
  tenantId: "influnex",
  username,
  displayName: "Gerçek Yayıncı",
  citySlug: "adana",
  cityNameTr: "Adana",
  categorySlugs: ["moda"],
  platforms: ["INSTAGRAM"],
  primaryPlatform: "INSTAGRAM",
  status: "APPROVED",
  ...extra,
});

function adminAction(body: Record<string, unknown>) {
  signInAs("admin_1", "ADMIN");
  return adminWorkspace(jsonRequest("/api/v1/admin/workspace", body));
}

function recentAuthUser() {
  fakeAuth.getUser.mockResolvedValue({
    customClaims: {},
    photoURL: null,
    metadata: { creationTime: new Date().toUTCString() },
  });
}

describe("Real data only", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    sendWelcomeMock.mockReset();
  });

  it("never serves a bundled sample profile or its packages as a live page", async () => {
    seedDoc("influnex_publicCreatorProfiles", "uid_1", approvedProfile("uid_1", "gercek-yayinci"));

    expect((await resolveLiveDiscoverySlug("selin-akalin-stil", "tr")).kind).toBe(
      "NOT_FOUND"
    );
    expect((await resolveLiveDiscoverySlug("gercek-yayinci", "tr")).kind).toBe(
      "CREATOR_PROFILE"
    );
    expect(await getLiveCreatorServices("cr_adana_guzellik_guldkoc")).toEqual([]);
  });

  it("lists a profile only when it is approved and has a real city and category", async () => {
    seedDoc("influnex_publicCreatorProfiles", "uid_ok", approvedProfile("uid_ok", "tam-profil"));
    seedDoc(
      "influnex_publicCreatorProfiles",
      "uid_no_city",
      approvedProfile("uid_no_city", "sehirsiz", { citySlug: "", cityNameTr: "", categorySlugs: [] })
    );
    seedDoc(
      "influnex_publicCreatorProfiles",
      "uid_odd_status",
      approvedProfile("uid_odd_status", "tuhaf-durum", { status: "LIVE" })
    );

    const { items } = await searchLiveCreators({ limit: 50 });

    expect(items.map((c) => c.username)).toEqual(["tam-profil"]);
    expect(items[0]).toMatchObject({
      averageEngagementRate: 0,
      audienceSummaryTr: "",
      startingPriceMinorUnits: 0,
    });
  });

  it("skips packages without a price and campaigns without a budget or an explicit OPEN status", async () => {
    seedDoc("influnex_services", "srv_priced", {
      id: "srv_priced",
      tenantId: "influnex",
      creatorId: "uid_1",
      creatorUsername: "gercek-yayinci",
      titleTr: "Reels",
      priceMinorUnits: 250_000,
    });
    seedDoc("influnex_services", "srv_unpriced", {
      id: "srv_unpriced",
      tenantId: "influnex",
      creatorId: "uid_1",
      creatorUsername: "gercek-yayinci",
      titleTr: "Fiyatsız Paket",
    });
    const campaign = (id: string, extra: Record<string, unknown>) =>
      seedDoc("influnex_campaigns", id, {
        id,
        tenantId: "influnex",
        advertiserId: "adv_1",
        title: `Kampanya ${id}`,
        brandName: "Örnek Marka",
        ...extra,
      });
    campaign("cmp_open", { budgetMinorUnits: 500_000, status: "OPEN" });
    campaign("cmp_no_budget", { status: "OPEN" });
    campaign("cmp_odd_status", { budgetMinorUnits: 500_000, status: "ACTIVE" });

    expect((await getLiveCreatorServices("uid_1")).map((s) => s.id)).toEqual([
      "srv_priced",
    ]);
    const open = await getLiveOpenCampaigns();
    expect(open.map((c) => c.id)).toEqual(["cmp_open"]);
    expect(open[0]).toMatchObject({
      deliveryDeadline: "",
      targetAudience: "",
      minFollowers: 0,
    });
  });

  it("writes unknown metrics and unchecked badges as unknown when a creator saves a profile", async () => {
    signInAs("uid_new", "CREATOR", { email_verified: false });
    fakeAuth.getUser.mockResolvedValue({ photoURL: null });

    const res = await saveOwnProfile(
      jsonRequest("/api/v1/creators/me", {
        displayName: "Yeni Yayıncı",
        username: "yeni-yayinci",
        citySlug: "adana",
        cityNameTr: "Adana",
        categorySlug: "moda",
        platform: "INSTAGRAM",
        followers: 1200,
        socialUrl: "https://www.instagram.com/yeniyayinci/",
      })
    );

    expect(res.status).toBe(200);
    expect(readDoc("influnex_publicCreatorProfiles", "uid_new")).toMatchObject({
      averageEngagementRate: 0,
      verificationBadges: {
        emailVerified: false,
        phoneVerified: false,
        identityVerified: false,
        socialVerified: false,
      },
    });
  });
});

describe("Signup profile and welcome mail", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    sendWelcomeMock.mockReset();
    sendWelcomeMock.mockResolvedValue({ sent: true, messageId: "<m1@influnex>" });
  });

  const syncProfile = (body: Record<string, unknown>) =>
    syncAuthProfile(jsonRequest("/api/auth/profile", body));

  it("keeps a creator who chose no city or category as a draft with nothing invented", async () => {
    recentAuthUser();
    fakeAuth.verifyIdToken.mockResolvedValueOnce({
      uid: "uid_google",
      email: "yeni@ornek.com",
      email_verified: true,
      name: "Yeni Yayıncı",
    });

    const res = await syncProfile({ role: "CREATOR" });

    expect(res.status).toBe(200);
    expect(readDoc("influnex_publicCreatorProfiles", "uid_google")).toMatchObject({
      status: "DRAFT",
      citySlug: "",
      cityNameTr: "",
      categorySlugs: [],
    });
  });

  it("never gives a new account a username that another creator or a city page owns", async () => {
    recentAuthUser();
    seedDoc("influnex_publicCreatorProfiles", "uid_first", approvedProfile("uid_first", "ayse-demir"));

    fakeAuth.verifyIdToken.mockResolvedValueOnce({
      uid: "Uid2ndAccount",
      email: "ikinci@ornek.com",
      email_verified: true,
    });
    await syncProfile({ role: "CREATOR", displayName: "Ayşe Demir" });
    expect(readDoc("influnex_publicCreatorProfiles", "Uid2ndAccount")?.username).toBe(
      "ayse-demir-uid2nd"
    );

    fakeAuth.verifyIdToken.mockResolvedValueOnce({
      uid: "Uid3rdAccount",
      email: "ucuncu@ornek.com",
      email_verified: true,
    });
    await syncProfile({ role: "CREATOR", socialHandle: "adana" });
    expect(readDoc("influnex_publicCreatorProfiles", "Uid3rdAccount")?.username).toBe(
      "adana-uid3rd"
    );
  });

  it("sends the welcome mail only after the address is verified, and only once", async () => {
    recentAuthUser();
    const token = (emailVerified: boolean) =>
      fakeAuth.verifyIdToken.mockResolvedValueOnce({
        uid: "uid_email",
        email: "kayit@ornek.com",
        email_verified: emailVerified,
      });

    token(false);
    await syncProfile({ role: "ADVERTISER", displayName: "Yeni Marka" });
    expect(sendWelcomeMock).not.toHaveBeenCalled();

    token(false);
    const direct = await sendWelcome(jsonRequest("/api/auth/welcome", {}));
    expect(await direct.json()).toMatchObject({
      sent: false,
      skipped: "EMAIL_NOT_VERIFIED",
    });
    expect(sendWelcomeMock).not.toHaveBeenCalled();

    token(true);
    await syncProfile({ role: "ADVERTISER" });
    token(true);
    await syncProfile({ role: "ADVERTISER" });
    expect(sendWelcomeMock).toHaveBeenCalledTimes(1);
    expect(sendWelcomeMock.mock.calls[0]?.[0]).toMatchObject({
      toEmail: "kayit@ornek.com",
    });
  });
});

describe("Proposals and admin moderation", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    seedDoc("influnex_campaigns", "cmp_1", {
      id: "cmp_1",
      tenantId: "influnex",
      advertiserId: "adv_brand",
      title: "Kış Kampanyası",
      brandName: "Örnek Marka",
      budgetMinorUnits: 500_000,
      status: "OPEN",
    });
  });

  const propose = () =>
    submitProposal(
      jsonRequest("/api/v1/proposals", {
        campaignId: "cmp_1",
        creatorUsername: "guldkoc",
        creatorDisplayName: "Başkasının Adı",
        priceMinorUnits: 300_000,
        deliveryDays: 5,
        pitchMessage: "Bu kampanya için uygun bir içerik planım var.",
      })
    );

  it("signs a proposal with the creator's own published profile, not the name the client sent", async () => {
    signInAs("uid_1", "CREATOR");
    expect((await propose()).status).toBe(409);
    expect(listDocs("influnex_proposals")).toHaveLength(0);

    seedDoc("influnex_publicCreatorProfiles", "uid_1", approvedProfile("uid_1", "gercek-yayinci"));
    signInAs("uid_1", "CREATOR");
    expect((await propose()).status).toBe(201);
    expect(listDocs("influnex_proposals")[0]).toMatchObject({
      creatorId: "uid_1",
      creatorUsername: "gercek-yayinci",
      creatorDisplayName: "Gerçek Yayıncı",
      advertiserId: "adv_brand",
    });
  });

  it("keeps a campaign with its brand when an admin edits it", async () => {
    const res = await adminAction({
      action: "UPSERT_CAMPAIGN",
      campaign: {
        id: "cmp_1",
        title: "Kış Kampanyası",
        brandName: "Örnek Marka",
        requestedPlatforms: ["INSTAGRAM"],
        requestedContentType: "Reels",
        budgetMinorUnits: 500_000,
        status: "CLOSED",
      },
    });

    expect(res.status).toBe(200);
    expect(readDoc("influnex_campaigns", "cmp_1")).toMatchObject({
      advertiserId: "adv_brand",
      status: "CLOSED",
    });
  });

  it("moderates an existing creator without overwriting the creator's own data", async () => {
    seedDoc(
      "influnex_publicCreatorProfiles",
      "uid_1",
      approvedProfile("uid_1", "gercek-yayinci", {
        totalFollowers: 42_000,
        averageRating: 4.8,
        metricVerificationSource: "API_VERIFIED",
        portfolio: [{ id: "p1" }],
        verificationBadges: { emailVerified: true, socialVerified: true },
      })
    );

    const moderated = await adminAction({
      action: "UPSERT_CREATOR",
      creator: {
        ...approvedProfile("uid_1", "baska-ad"),
        totalFollowers: 0,
        averageEngagementRate: 0,
        startingPriceMinorUnits: 0,
        headlineTr: "Adana Moda İçerik Üreticisi",
        bioTr: "Adana merkezli moda içerik üreticisi.",
        avatarUrl: "/creators/x.jpg",
        offersUgc: false,
        status: "SUSPENDED",
      },
    });
    const badge = await adminAction({
      action: "SET_CREATOR_LEADER",
      creatorId: "uid_1",
      isInfluencerLeader: true,
    });

    expect(moderated.status).toBe(200);
    expect(badge.status).toBe(200);
    expect(readDoc("influnex_publicCreatorProfiles", "uid_1")).toMatchObject({
      status: "SUSPENDED",
      isInfluencerLeader: true,
      username: "gercek-yayinci",
      totalFollowers: 42_000,
      averageRating: 4.8,
      metricVerificationSource: "API_VERIFIED",
      portfolio: [{ id: "p1" }],
      verificationBadges: { emailVerified: true, socialVerified: true },
    });
  });

  it("fills missing city and category on a DRAFT creator without overwriting existing profile data", async () => {
    seedDoc("influnex_users", "uid_draft", {
      uid: "uid_draft",
      tenantId: "influnex",
      role: "CREATOR",
      displayName: "Taslak Yayıncı",
      citySlug: "",
      primaryCategory: "",
    });
    seedDoc(
      "influnex_publicCreatorProfiles",
      "uid_draft",
      approvedProfile("uid_draft", "taslak-yayinci", {
        status: "DRAFT",
        citySlug: "",
        cityNameTr: "",
        categorySlugs: [],
        headlineTr: "İçerik Üreticisi",
        bioTr: "",
        totalFollowers: 12_500,
        portfolio: [{ id: "p_keep" }],
      })
    );

    const res = await adminAction({
      action: "UPSERT_CREATOR",
      creator: {
        ...approvedProfile("uid_draft", "baska-slug"),
        citySlug: "izmir",
        cityNameTr: "İzmir",
        categorySlugs: ["moda"],
        headlineTr: "İzmir Moda İçerik Üreticisi",
        bioTr: "İzmir merkezli moda içerik üreticisi.",
        totalFollowers: 0,
        averageEngagementRate: 0,
        startingPriceMinorUnits: 0,
        avatarUrl: "/creators/x.jpg",
        offersUgc: true,
        status: "APPROVED",
      },
    });

    expect(res.status).toBe(200);
    expect(readDoc("influnex_publicCreatorProfiles", "uid_draft")).toMatchObject({
      status: "APPROVED",
      username: "taslak-yayinci",
      citySlug: "izmir",
      cityNameTr: "İzmir",
      categorySlugs: ["moda"],
      headlineTr: "İzmir Moda İçerik Üreticisi",
      bioTr: "İzmir merkezli moda içerik üreticisi.",
      totalFollowers: 12_500,
      portfolio: [{ id: "p_keep" }],
    });
    expect(readDoc("influnex_users", "uid_draft")).toMatchObject({
      citySlug: "izmir",
      primaryCategory: "moda",
    });
  });

  it("deletes a member completely, but not while their paid order is still open", async () => {
    seedDoc("influnex_users", "uid_1", { uid: "uid_1", tenantId: "influnex", role: "CREATOR" });
    seedDoc("influnex_publicCreatorProfiles", "uid_1", approvedProfile("uid_1", "gercek-yayinci"));
    seedDoc("influnex_advertiserProfiles", "uid_1", { advertiserId: "uid_1", phone: "+905514549432" });
    seedDoc("influnex_services", "srv_1", { id: "srv_1", creatorId: "uid_1" });
    seedDoc("influnex_proposals", "prp_1", {
      id: "prp_1",
      creatorId: "uid_1",
      advertiserId: "adv_brand",
      status: "PENDING",
    });
    seedDoc("influnex_orders", "ord_1", {
      id: "ord_1",
      tenantId: "influnex",
      creatorId: "uid_1",
      advertiserId: "adv_brand",
      status: "PAID",
    });

    const blocked = await adminAction({ action: "DELETE_USER", userId: "uid_1" });
    expect(blocked.status).toBe(409);
    expect(fakeAuth.deleteUser).not.toHaveBeenCalled();
    expect(readDoc("influnex_users", "uid_1")).toBeDefined();

    // SuperAdmin account cannot be deleted by another admin either.
    seedDoc("influnex_users", "other_super", {
      uid: "other_super",
      tenantId: "influnex",
      role: "ADMIN",
      email: "guldanekoc04@gmail.com",
    });
    const superBlocked = await adminAction({
      action: "DELETE_USER",
      userId: "other_super",
    });
    expect(superBlocked.status).toBe(409);
    expect(fakeAuth.deleteUser).not.toHaveBeenCalled();

    seedDoc("influnex_orders", "ord_1", {
      ...readDoc("influnex_orders", "ord_1"),
      status: "PAYOUT_COMPLETED",
    });
    const deleted = await adminAction({ action: "DELETE_USER", userId: "uid_1" });
    expect(deleted.status).toBe(200);
    expect(fakeAuth.deleteUser).toHaveBeenCalledWith("uid_1");
    expect(readDoc("influnex_users", "uid_1")).toBeUndefined();
    expect(readDoc("influnex_publicCreatorProfiles", "uid_1")).toBeUndefined();
    expect(readDoc("influnex_advertiserProfiles", "uid_1")).toBeUndefined();
    expect(readDoc("influnex_services", "srv_1")).toBeUndefined();
    expect(readDoc("influnex_proposals", "prp_1")?.status).toBe("REJECTED");
    expect(readDoc("influnex_orders", "ord_1")).toBeDefined();
  });

  it("manages creator packages via /api/v1/services with ownership, starting price sync, and audit logs", async () => {
    signInAs("no_profile_uid", "CREATOR");
    const noProfileRes = await upsertServicePackage(
      jsonRequest("/api/v1/services", {
        title: "Instagram Reels Paketi",
        platform: "INSTAGRAM",
        priceMinorUnits: 250_000,
        deliveryDays: 3,
        revisionCount: 1,
      })
    );
    expect(noProfileRes.status).toBe(403);

    seedDoc(
      "influnex_publicCreatorProfiles",
      "uid_1",
      approvedProfile("uid_1", "gercek-yayinci", { startingPriceMinorUnits: 0 })
    );
    seedDoc(
      "influnex_publicCreatorProfiles",
      "uid_2",
      approvedProfile("uid_2", "ikinci-yayinci", { startingPriceMinorUnits: 0 })
    );

    // Owner creates two packages -> startingPriceMinorUnits reflects cheapest active price.
    signInAs("uid_1", "CREATOR");
    const createHigh = await upsertServicePackage(
      jsonRequest("/api/v1/services", {
        id: "srv_high",
        title: "TikTok + Reels Combo",
        platform: "TIKTOK",
        priceMinorUnits: 450_000,
        deliveryDays: 4,
        revisionCount: 2,
      })
    );
    expect(createHigh.status).toBe(201);
    expect(readDoc("influnex_publicCreatorProfiles", "uid_1")?.startingPriceMinorUnits).toBe(
      450_000
    );

    signInAs("uid_1", "CREATOR");
    const createLow = await upsertServicePackage(
      jsonRequest("/api/v1/services", {
        id: "srv_low",
        title: "Tekli Reels Paketi",
        platform: "INSTAGRAM",
        priceMinorUnits: 200_000,
        deliveryDays: 3,
        revisionCount: 1,
      })
    );
    expect(createLow.status).toBe(201);
    expect(readDoc("influnex_publicCreatorProfiles", "uid_1")?.startingPriceMinorUnits).toBe(
      200_000
    );

    // Non-owner creator cannot delete uid_1's package (IDOR blocked).
    signInAs("uid_2", "CREATOR");
    const idorDelete = await deleteServicePackage(
      new Request("https://www.influnex.com.tr/api/v1/services", {
        method: "DELETE",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer test-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ serviceId: "srv_low" }),
      })
    );
    expect(idorDelete.status).toBe(403);
    expect(readDoc("influnex_services", "srv_low")).toBeDefined();

    // Owner deletes cheaper package -> startingPriceMinorUnits automatically rises to 450_000.
    signInAs("uid_1", "CREATOR");
    const ownerDelete = await deleteServicePackage(
      new Request("https://www.influnex.com.tr/api/v1/services", {
        method: "DELETE",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer test-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ serviceId: "srv_low" }),
      })
    );
    expect(ownerDelete.status).toBe(200);
    expect(readDoc("influnex_services", "srv_low")).toBeUndefined();
    expect(readDoc("influnex_publicCreatorProfiles", "uid_1")?.startingPriceMinorUnits).toBe(
      450_000
    );
    expect(
      listDocs("influnex_adminAuditLogs").some(
        (entry) => entry.action === "UPSERT_CREATOR_SERVICE"
      )
    ).toBe(true);
    expect(
      listDocs("influnex_adminAuditLogs").some(
        (entry) => entry.action === "DELETE_CREATOR_SERVICE"
      )
    ).toBe(true);
  });
});

describe("Request hardening", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
  });

  it("limits one account even when every request claims a different address", async () => {
    const attempt = (spoofedIp: string) => {
      signInAs("adv_1", "ADVERTISER");
      return verifyApiMutationRequest(
        jsonRequest("/api/v1/orders", {}, { "x-forwarded-for": `${spoofedIp}, 34.1.1.1` }),
        {
          endpoint: "/api/v1/orders",
          action: "CREATE_ORDER",
          allowedRoles: ["ADVERTISER"],
          maxRequestsPerMinute: 3,
        }
      );
    };

    for (const ip of ["1.1.1.1", "2.2.2.2", "3.3.3.3"]) {
      expect((await attempt(ip)).allowed).toBe(true);
    }
    expect(await attempt("4.4.4.4")).toMatchObject({ allowed: false, status: 429 });
  });

  it("reads the visitor from the CDN header and the edge from the last forwarded hop", () => {
    const keys = getClientRateKeys(
      new Request("https://www.influnex.com.tr/api/v1/brand-scan", {
        headers: {
          "fastly-client-ip": "88.1.2.3",
          "x-forwarded-for": "9.9.9.9, 88.1.2.3, 151.101.1.1",
        },
      })
    );

    expect(keys).toEqual({ client: "88.1.2.3", edge: "151.101.1.1" });
  });

  it("keeps creator text inside the JSON-LD script tag", () => {
    const bio = `</script><script>alert(document.domain)</script>`;

    const serialized = serializeJsonLd({ description: bio });

    expect(serialized).not.toContain("<");
    expect(JSON.parse(serialized)).toEqual({ description: bio });
  });
});
