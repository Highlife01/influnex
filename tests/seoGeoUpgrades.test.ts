import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeAuth,
  fakeFirestore,
  resetFakeAdmin,
  seedDoc,
} from "./helpers/fakeAdmin";

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: fakeAuth,
    firestore: fakeFirestore,
  }),
}));

import { GET as getAgentManifest } from "@/app/agent.json/route";
import { GET as getAiPluginManifest } from "@/app/ai-plugin.json/route";
import { GET as getGeoFacts } from "@/app/geo-facts.json/route";
import { GET as getIndexNowKey } from "@/app/indexnow-key/route";
import { GET as getCreatorOgImage } from "@/app/og/creator/[username]/route";
import { GET as getRssFeed } from "@/app/rss.xml/route";
import { GET as getSubSitemap } from "@/app/sitemaps/[type]/route";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { middleware } from "@/middleware";
import { submitIndexNowUrls } from "@/lib/seo/indexNow";
import {
  buildCreatorPortfolioVideoObjectsJsonLd,
  buildCreatorProfileJsonLd,
  buildDatasetJsonLd,
  buildDefinedTermSetJsonLd,
  buildOrganizationAndWebsiteJsonLd,
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { getLiveMarketplaceGeoStats } from "@/lib/seo/marketplaceStats";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

describe("SEO & GEO Enhancements (Benchmarks, RSS, Machine Discovery, OG, Schemas)", () => {
  beforeEach(() => {
    resetFakeAdmin();
    invalidateLiveStoreCache();
    vi.restoreAllMocks();
    delete process.env.INDEXNOW_KEY;
  });

  function seedSampleMarketplace() {
    seedDoc("influnex_publicCreatorProfiles", "cr_geo_1", {
      id: "cr_geo_1",
      tenantId: "influnex",
      username: "sena-izmir",
      displayName: "Sena İzmir",
      headlineTr: "İzmir güzellik ve UGC içerik üreticisi",
      bioTr: "Doğal ürün deneyimi, Instagram Reels ve UGC reklam videoları üretmektedir.",
      citySlug: "izmir",
      cityNameTr: "İzmir",
      categorySlugs: ["guzellik"],
      platforms: ["INSTAGRAM", "UGC"],
      primaryPlatform: "INSTAGRAM",
      totalFollowers: 48000,
      metricVerificationSource: "API_VERIFIED",
      socialProfileUrl: "https://www.instagram.com/senaizmir/",
      offersUgc: true,
      status: "APPROVED",
      updatedAt: "2026-12-13T09:00:00.000Z",
      portfolio: [
        {
          id: "vid_1",
          title: "Cilt Bakım Reels",
          platform: "INSTAGRAM",
          format: "REEL",
          contentUrl: "https://storage.googleapis.com/bucket/clip.mp4",
          durationSeconds: 32,
        },
      ],
    });
    seedDoc("influnex_privateCreatorProfiles", "cr_geo_1", {
      creatorId: "cr_geo_1",
      phone: "+905559998877",
      privateEmail: "secret@sena.com",
      iban: "TR120001001234567890123456",
    });
    seedDoc("influnex_services", "srv_geo_1", {
      id: "srv_geo_1",
      tenantId: "influnex",
      creatorId: "cr_geo_1",
      creatorUsername: "sena-izmir",
      titleTr: "Instagram Reels Tanıtımı",
      platform: "INSTAGRAM",
      serviceTypeSlug: "instagram-reels",
      priceMinorUnits: 600_000,
      deliveryDays: 4,
      isActive: true,
    });
    seedDoc("influnex_services", "srv_geo_2", {
      id: "srv_geo_2",
      tenantId: "influnex",
      creatorId: "cr_geo_1",
      creatorUsername: "sena-izmir",
      titleTr: "UGC Reklam Videosu",
      platform: "UGC",
      serviceTypeSlug: "ugc-reklam-videosu",
      priceMinorUnits: 400_000,
      deliveryDays: 3,
      isActive: true,
    });
    seedDoc("influnex_campaigns", "cmp_geo_1", {
      id: "cmp_geo_1",
      tenantId: "influnex",
      advertiserId: "adv_geo",
      title: "İzmir Güneş Kremi Lansmanı",
      brandName: "SolCare TR",
      campaignType: "PAID",
      categorySlug: "guzellik",
      requestedPlatforms: ["INSTAGRAM", "UGC"],
      budgetMinorUnits: 2_500_000,
      status: "OPEN",
      createdAt: "2026-12-13T10:00:00.000Z",
    });
  }

  it("computes real live platform benchmarks without synthetic fallbacks for empty platforms", async () => {
    seedSampleMarketplace();
    const stats = await getLiveMarketplaceGeoStats();
    expect(stats.approvedCreatorCount).toBe(1);
    expect(stats.activePackageCount).toBe(2);
    expect(stats.openCampaignCount).toBe(1);
    expect(stats.verificationBreakdown.apiVerified).toBe(1);

    const ig = stats.platformBenchmarks.find((b) => b.platform === "INSTAGRAM");
    const yt = stats.platformBenchmarks.find((b) => b.platform === "YOUTUBE");
    expect(ig?.minPriceMinorUnits).toBe(600_000);
    expect(ig?.avgDeliveryDays).toBe(4);
    expect(yt?.packageCount).toBe(0);
    expect(yt?.minPriceMinorUnits).toBeNull();
    expect(stats.topCities[0]?.slugTr).toBe("izmir");
  });

  it("serves sanitized /geo-facts.json, /ai-plugin.json, /agent.json, and /rss.xml with zero PII", async () => {
    seedSampleMarketplace();

    const geoRes = await getGeoFacts();
    expect(geoRes.status).toBe(200);
    const geoText = await geoRes.text();
    expect(geoText).toContain('"creatorNetSharePercent":85');
    expect(geoText).toContain('"approvedCreatorCount":1');
    expect(geoText).toContain('"modelCastTr":"https://www.influnex.com.tr/tr/model-cast"');
    expect(geoText).toContain('"modelCast"');
    expect(geoText).not.toContain("+905559998877");
    expect(geoText).not.toContain("secret@sena.com");
    expect(geoText).not.toContain("TR120001001234567890123456");

    const pluginJson = (await (await getAiPluginManifest()).json()) as {
      name_for_model: string;
      api: { url: string };
    };
    expect(pluginJson.name_for_model).toBe("influnex_marketplace");
    expect(pluginJson.api.url).toContain("/api/v1/openapi");

    const agentJson = (await (await getAgentManifest()).json()) as {
      endpoints: { geoFacts: string };
    };
    expect(agentJson.endpoints.geoFacts).toContain("/geo-facts.json");

    const rssRes = await getRssFeed();
    expect(rssRes.status).toBe(200);
    expect(rssRes.headers.get("content-type")).toContain("application/rss+xml");
    const rssXml = await rssRes.text();
    expect(rssXml).toContain("<rss version=\"2.0\"");
    expect(rssXml).toContain("Sena İzmir");
    expect(rssXml).toContain("İzmir Güneş Kremi Lansmanı");
    expect(rssXml).not.toContain("secret@sena.com");
  });

  it("generates dynamic creator OG images and includes fallback OG/Twitter images in metadata", async () => {
    seedSampleMarketplace();

    const ogRes = await getCreatorOgImage(
      new Request("https://www.influnex.com.tr/og/creator/sena-izmir"),
      { params: Promise.resolve({ username: "sena-izmir" }) }
    );
    expect(ogRes.status).toBe(200);
    expect(ogRes.headers.get("content-type")).toContain("image/png");
    const ogBuf = await ogRes.arrayBuffer();
    expect(ogBuf.byteLength).toBeGreaterThan(1000);

    const fallbackOgRes = await getCreatorOgImage(
      new Request("https://www.influnex.com.tr/og/creator/nonexistent"),
      { params: Promise.resolve({ username: "nonexistent" }) }
    );
    expect(fallbackOgRes.status).toBe(200);
    const fallbackBuf = await fallbackOgRes.arrayBuffer();
    expect(fallbackBuf.byteLength).toBeGreaterThan(1000);

    const meta = buildBilingualPageMetadata({
      title: "Sözlük",
      description: "Terimler sözlüğü açıklaması",
      trPath: "/tr/sozluk",
      enPath: "/en/glossary",
      locale: "tr",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["https://www.influnex.com.tr/opengraph-image"],
    });
  });

  it("emits valid VideoObject, Dataset, DefinedTermSet, and Speakable schemas + sitemap pages", async () => {
    seedSampleMarketplace();
    const { resolveLiveCreatorByUsername } = await import("@/lib/data/liveStore");
    const found = await resolveLiveCreatorByUsername("sena-izmir");
    expect(found.type).toBe("FOUND");
    if (found.type === "FOUND") {
      const videoLd = buildCreatorPortfolioVideoObjectsJsonLd(found.profile, "tr");
      expect(videoLd?.["@graph"]).toHaveLength(1);
      expect(videoLd?.["@graph"][0]).toMatchObject({
        "@type": "VideoObject",
        duration: "PT32S",
        contentUrl: "https://storage.googleapis.com/bucket/clip.mp4",
      });
    }

    const datasetLd = buildDatasetJsonLd({
      name: "Pazar Verileri",
      description: "Açıklama",
      path: "/tr/influencer-reklam-fiyatlari",
      locale: "tr",
      dateModified: "2026-12-13T10:00:00.000Z",
      variablesMeasured: ["Minimum rate (TRY)"],
      distributionJsonPath: "/geo-facts.json",
    });
    expect(datasetLd["@type"]).toBe("Dataset");
    expect(datasetLd.distribution?.[0]?.contentUrl).toContain("/geo-facts.json");

    const termSetLd = buildDefinedTermSetJsonLd({
      name: "Sözlük",
      description: "Açıklama",
      path: "/tr/sozluk",
      locale: "tr",
      terms: [{ slug: "ugc", term: "UGC", definition: "Markaya özel içerik" }],
    });
    expect(termSetLd["@type"]).toBe("DefinedTermSet");
    expect(termSetLd.hasDefinedTerm).toHaveLength(1);

    const speakableLd = buildSpeakableWebPageJsonLd({
      name: "Karşılaştırma",
      description: "Açıklama",
      path: "/tr/karsilastirma",
      locale: "tr",
    });
    expect(speakableLd.speakable["@type"]).toBe("SpeakableSpecification");

    const pagesXml = await (
      await getSubSitemap(
        new Request("https://www.influnex.com.tr/sitemaps/pages.xml"),
        { params: Promise.resolve({ type: "pages.xml" }) }
      )
    ).text();
    expect(pagesXml).toContain("/tr/sozluk");
    expect(pagesXml).toContain("/en/glossary");
    expect(pagesXml).toContain("/tr/karsilastirma");
    expect(pagesXml).toContain("/en/compare");
  });

  it("handles IndexNow key route, requested key validation, and submission cleanly", async () => {
    const unsetRes = await getIndexNowKey(
      new Request("https://www.influnex.com.tr/indexnow-key")
    );
    expect(unsetRes.status).toBe(404);
    const noopResult = await submitIndexNowUrls(["/tr/influencer/sena-izmir"]);
    expect(noopResult.submitted).toBe(false);
    expect(noopResult.reason).toBe("INDEXNOW_KEY_UNSET");

    process.env.INDEXNOW_KEY = "influnex_test_indexnow_key_1234";
    const keyRes = await getIndexNowKey(
      new Request("https://www.influnex.com.tr/indexnow-key")
    );
    expect(keyRes.status).toBe(200);
    expect(await keyRes.text()).toBe("influnex_test_indexnow_key_1234");

    const matchedTxtRes = await getIndexNowKey(
      new Request(
        "https://www.influnex.com.tr/indexnow-key?requested=influnex_test_indexnow_key_1234"
      )
    );
    expect(matchedTxtRes.status).toBe(200);

    const directTxtMatchRes = await getIndexNowKey(
      new Request(
        "https://www.influnex.com.tr/influnex_test_indexnow_key_1234.txt"
      )
    );
    expect(directTxtMatchRes.status).toBe(200);

    const directWrongTxtRes = await getIndexNowKey(
      new Request("https://www.influnex.com.tr/randomwrongkey.txt")
    );
    expect(directWrongTxtRes.status).toBe(404);

    const mismatchedTxtRes = await getIndexNowKey(
      new Request("https://www.influnex.com.tr/indexnow-key?requested=wrongkey")
    );
    expect(mismatchedTxtRes.status).toBe(404);

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 202 }));
    const sent = await submitIndexNowUrls(["/tr/influencer/sena-izmir"]);
    expect(sent.submitted).toBe(true);
    expect(sent.statusCode).toBe(202);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const bodyArg = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(bodyArg.keyLocation).toBe(
      "https://www.influnex.com.tr/influnex_test_indexnow_key_1234.txt"
    );
  });

  it("never emits X-Robots-Tag noindex behind Firebase Hosting proxy, only on direct .run.app hosts", () => {
    const proxiedProdReq = new NextRequest("https://www.influnex.com.tr/tr", {
      headers: {
        host: "influnex-web-3leyi2oluq-uc.a.run.app",
        "x-forwarded-host": "www.influnex.com.tr",
        "x-fh-requested-host": "www.influnex.com.tr",
      },
    });
    const proxiedRes = middleware(proxiedProdReq);
    expect(proxiedRes.headers.get("x-robots-tag")).toBeNull();

    const directCloudRunReq = new NextRequest(
      "https://influnex-web-3leyi2oluq-uc.a.run.app/tr",
      {
        headers: {
          host: "influnex-web-3leyi2oluq-uc.a.run.app",
        },
      }
    );
    const previewRes = middleware(directCloudRunReq);
    expect(previewRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");

    const apexRedirectReq = new NextRequest("https://influnex.com.tr/tr/ugc", {
      headers: {
        host: "influnex-web-3leyi2oluq-uc.a.run.app",
        "x-forwarded-host": "influnex.com.tr",
      },
    });
    const redirectRes = middleware(apexRedirectReq);
    expect(redirectRes.status).toBe(301);
    expect(redirectRes.headers.get("location")).toBe(
      "https://www.influnex.com.tr/tr/ugc"
    );

    // Single-hop 301 from alternate host root directly to canonical /tr (no 308 -> 301 chain)
    const webAppRootReq = new NextRequest("https://influnex.web.app/?ref=123", {
      headers: {
        host: "influnex-web-3leyi2oluq-uc.a.run.app",
        "x-fh-requested-host": "influnex.web.app",
      },
    });
    const webAppRootRes = middleware(webAppRootReq);
    expect(webAppRootRes.status).toBe(301);
    expect(webAppRootRes.headers.get("location")).toBe(
      "https://www.influnex.com.tr/tr?ref=123"
    );

    const canonicalRootReq = new NextRequest("https://www.influnex.com.tr/?utm_source=test", {
      headers: {
        host: "influnex-web-3leyi2oluq-uc.a.run.app",
        "x-fh-requested-host": "www.influnex.com.tr",
      },
    });
    const canonicalRootRes = middleware(canonicalRootReq);
    expect(canonicalRootRes.status).toBe(301);
    expect(canonicalRootRes.headers.get("location")).toBe(
      "https://www.influnex.com.tr/tr?utm_source=test"
    );

    const unrelatedB2bReq = new NextRequest("https://www.influnex.com.tr/firma/iveco", {
      headers: {
        host: "influnex-web-3leyi2oluq-uc.a.run.app",
        "x-fh-requested-host": "www.influnex.com.tr",
      },
    });
    const unrelatedB2bRes = middleware(unrelatedB2bReq);
    expect(unrelatedB2bRes.status).toBe(410);
    expect(unrelatedB2bRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(unrelatedB2bRes.headers.get("cache-control")).toContain("s-maxage=86400");

    const precomposedIconReq = new NextRequest(
      "https://www.influnex.com.tr/apple-touch-icon-precomposed.png",
      {
        headers: {
          host: "influnex-web-3leyi2oluq-uc.a.run.app",
          "x-fh-requested-host": "www.influnex.com.tr",
        },
      }
    );
    const precomposedIconRes = middleware(precomposedIconReq);
    expect(precomposedIconRes.status).toBe(301);
    expect(precomposedIconRes.headers.get("location")).toBe(
      "https://www.influnex.com.tr/apple-touch-icon.png?v=2"
    );
  });

  it("includes platform hubs in pages.xml when >= 3 approved creators exist, enriches schemas & category metadata", async () => {
    for (let i = 1; i <= 3; i += 1) {
      seedDoc("influnex_publicCreatorProfiles", `cr_ig_${i}`, {
        id: `cr_ig_${i}`,
        tenantId: "influnex",
        username: `ig-creator-${i}`,
        displayName: `IG Creator ${i}`,
        headlineTr: "Instagram içerik üreticisi",
        bioTr: "Instagram Reels ve Story reklam içerikleri üretmektedir.",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlugs: ["moda"],
        platforms: ["INSTAGRAM"],
        primaryPlatform: "INSTAGRAM",
        totalFollowers: 25000 + i * 1000,
        metricVerificationSource: "ADMIN_VERIFIED",
        offersUgc: false,
        status: "APPROVED",
        updatedAt: "2026-12-16T10:00:00.000Z",
      });
    }

    const pagesXml = await (
      await getSubSitemap(
        new Request("https://www.influnex.com.tr/sitemaps/pages.xml"),
        { params: Promise.resolve({ type: "pages.xml" }) }
      )
    ).text();
    expect(pagesXml).toContain("https://www.influnex.com.tr/tr/influencer/instagram");
    expect(pagesXml).toContain("https://www.influnex.com.tr/en/creators/instagram");
    expect(pagesXml).not.toContain("/tr/influencer/youtube");

    const orgGraph = buildOrganizationAndWebsiteJsonLd("tr");
    const orgNode = orgGraph["@graph"][0] as Record<string, unknown>;
    expect(Array.isArray(orgNode.knowsAbout)).toBe(true);
    expect(Array.isArray(orgNode.subjectOf)).toBe(true);

    const creatorLdWithFollowers = buildCreatorProfileJsonLd(
      {
        id: "cr_test",
        tenantId: "influnex",
        username: "test-creator",
        previousUsernames: [],
        displayName: "Test Creator",
        headlineTr: "Test",
        headlineEn: "Test",
        bioTr: "Test bio",
        bioEn: "Test bio",
        avatarUrl: "",
        coverUrl: "",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        countryCode: "TR",
        categorySlugs: ["moda"],
        platforms: ["INSTAGRAM"],
        primaryPlatform: "INSTAGRAM",
        totalFollowers: 42000,
        averageEngagementRate: 0,
        averageViews: 0,
        metricVerificationSource: "API_VERIFIED",
        audienceSummaryTr: "",
        audienceSummaryEn: "",
        startingPriceMinorUnits: 500_000,
        currency: "TRY",
        spokenLanguages: ["tr"],
        averageDeliveryDays: 4,
        completedOrdersCount: 0,
        verifiedReviewCount: 0,
        averageRating: null,
        offersUgc: false,
        verificationBadges: {
          emailVerified: true,
          phoneVerified: false,
          identityVerified: false,
          socialVerified: true,
        },
        status: "APPROVED",
        qualityScore: 85,
        portfolio: [],
        updatedAt: "2026-12-16T10:00:00.000Z",
      },
      [],
      "tr"
    );
    expect(
      (creatorLdWithFollowers.mainEntity as Record<string, unknown>)
        .interactionStatistic
    ).toMatchObject({
      "@type": "InteractionCounter",
      userInteractionCount: 42000,
    });

    for (const cat of INITIAL_CATEGORIES) {
      expect(cat.seoDescriptionTr.length).toBeGreaterThanOrEqual(115);
      expect(cat.seoDescriptionEn.length).toBeGreaterThanOrEqual(115);
    }
  });
});
