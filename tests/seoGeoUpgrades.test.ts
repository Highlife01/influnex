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
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { submitIndexNowUrls } from "@/lib/seo/indexNow";
import {
  buildCreatorPortfolioVideoObjectsJsonLd,
  buildDatasetJsonLd,
  buildDefinedTermSetJsonLd,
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

  it("handles IndexNow key route and submission cleanly with and without INDEXNOW_KEY", async () => {
    const unsetRes = await getIndexNowKey();
    expect(unsetRes.status).toBe(404);
    const noopResult = await submitIndexNowUrls(["/tr/influencer/sena-izmir"]);
    expect(noopResult.submitted).toBe(false);
    expect(noopResult.reason).toBe("INDEXNOW_KEY_UNSET");

    process.env.INDEXNOW_KEY = "influnex_test_indexnow_key_1234";
    const keyRes = await getIndexNowKey();
    expect(keyRes.status).toBe(200);
    expect(await keyRes.text()).toBe("influnex_test_indexnow_key_1234");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 202 }));
    const sent = await submitIndexNowUrls(["/tr/influencer/sena-izmir"]);
    expect(sent.submitted).toBe(true);
    expect(sent.statusCode).toBe(202);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
