import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

import { GET as getLlmsFullTxt } from "@/app/llms-full.txt/route";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import { GET as getRobotsTxt } from "@/app/robots.txt/route";
import { GET as getSitemapXml } from "@/app/sitemap.xml/route";
import { GET as getSubSitemap } from "@/app/sitemaps/[type]/route";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import { invalidateLiveStoreCache, searchLiveCreators } from "@/lib/data/liveStore";
import { GET as getCreatorAvatar } from "@/app/creator-avatar/[username]/route";
import { POST as postFirmanexWebhook } from "@/app/api/v1/firmanex/webhook/route";
import { metadata as panelMetadata } from "@/app/[locale]/panel/layout";
import { generateMetadata as generateLegalMetadata } from "@/app/[locale]/hukuki/[slug]/page";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import {
  generateAiCampaignDraft,
  recommendCreatorsFromNaturalLanguage,
} from "@/lib/ai/recommendationEngine";
import { INITIAL_CITIES } from "@/lib/data/catalog";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import {
  buildCreatorProfileJsonLd,
  buildHowToJsonLd,
  buildOrganizationAndWebsiteJsonLd,
  buildServicePageJsonLd,
  buildWebApplicationJsonLd,
} from "@/lib/seo/jsonLd";
import {
  computeCreatorQualityScore,
  evaluateIndexQualityGate,
} from "@/lib/seo/qualityGate";
import {
  buildLiveDirectoryActivity,
  getLocalizedServiceSlug,
  resolveLocalizedCategorySlug,
} from "@/lib/seo/internalLinking";
import { generateMetadata as generateEnUgcCityMetadata } from "@/app/[locale]/ugc-creators/[city]/page";
import {
  buildBilingualPageMetadata,
  buildCanonicalUrl,
  buildHreflangAlternates,
  getCategoryNameBySlug,
  resolveDiscoverySlug,
} from "@/lib/seo/routeRegistry";
import { resetFakeAdmin, seedDoc } from "./helpers/fakeAdmin";
import {
  buildInstagramProfileUrlFromInput,
  getPlatformContentActionLabel,
  resolveCreatorSocialLinks,
  sanitizeSocialUrl,
} from "@/lib/social/creatorSocialLinks";

describe("InfluNex SEO, Programmatic Quality Gate, Schema.org & AI Engine", () => {
  it("provides 1,000 approved public creator profiles and 1,000 outreach directory records without fake emails", () => {
    const publicSearch = marketplaceStore.searchCreators({ limit: 1000 });
    expect(publicSearch.total).toBe(1000);
    expect(publicSearch.items).toHaveLength(1000);

    const adminContacts = marketplaceStore.searchAdminCreatorContacts({
      limit: 1000,
    });
    expect(adminContacts.total).toBe(1000);
    expect(adminContacts.items).toHaveLength(1000);
    expect("contactEmail" in (adminContacts.items[0] || {})).toBe(false);
  });

  it("covers all 81 official Turkish provinces (plates 1..81) with indexable programmatic SEO pages", () => {
    expect(INITIAL_CITIES).toHaveLength(81);
    const plates = new Set(INITIAL_CITIES.map((c) => c.plateCode));
    expect(plates.size).toBe(81);

    for (const city of INITIAL_CITIES) {
      expect(resolveDiscoverySlug(city.slug).kind).toBe("CITY");
      const { total } = marketplaceStore.searchCreators({
        citySlug: city.slug,
      });
      expect(total).toBeGreaterThanOrEqual(3);
      const gate = evaluateIndexQualityGate({
        path: `/tr/influencer/${city.slug}`,
        approvedCreatorCount: total,
        activeServiceCount: total,
        uniqueDescriptionText: city.descriptionTr,
      });
      expect(gate.indexable).toBe(true);
    }
  });

  it("enforces Programmatic SEO Index Quality Gate (minimum 3 approved creators required)", () => {
    // Adana Otomotiv has 3 approved creators -> passes Quality Gate (index, follow)
    const adanaCreators = marketplaceStore.searchCreators({
      citySlug: "adana",
      categorySlug: "otomotiv",
    }).items;
    expect(adanaCreators.length).toBeGreaterThanOrEqual(3);

    const passingGate = evaluateIndexQualityGate({
      path: "/tr/influencer/adana/otomotiv",
      approvedCreatorCount: adanaCreators.length,
      activeServiceCount: adanaCreators.length,
      uniqueDescriptionText:
        "Adana'daki onaylı otomotiv influencer ve içerik üreticilerini keşfedin. Instagram Reels, TikTok ve YouTube reklam fiyatlarını karşılaştırın.",
    });
    expect(passingGate.indexable).toBe(true);
    expect(passingGate.includeInSitemap).toBe(true);
    expect(passingGate.robotsDirective).toBe("index, follow");

    // A city+category combination with only 1 creator must be noindex and excluded from sitemap
    const failingGate = evaluateIndexQualityGate({
      path: "/tr/influencer/ankara/teknoloji",
      approvedCreatorCount: 1,
      activeServiceCount: 1,
      uniqueDescriptionText:
        "Ankara'daki teknoloji influencer ve YouTuber listesi, yazılım ve donanım inceleme kanalları ile reklam iş birliği seçenekleri.",
    });
    expect(failingGate.indexable).toBe(false);
    expect(failingGate.includeInSitemap).toBe(false);
    expect(failingGate.robotsDirective).toBe("noindex, follow");
  });

  it("resolves platforms, cities, categories, creator profiles, human-readable category labels, and 301 old username redirects without collision", () => {
    expect(resolveDiscoverySlug("instagram").kind).toBe("PLATFORM");
    expect(resolveDiscoverySlug("adana").kind).toBe("CITY");
    expect(resolveDiscoverySlug("otomotiv").kind).toBe("CATEGORY");
    expect(resolveDiscoverySlug("emre-toros-oto").kind).toBe("CREATOR_PROFILE");
    const guldkocResolved = resolveDiscoverySlug("guldkoc");
    expect(guldkocResolved.kind).toBe("CREATOR_PROFILE");
    if (guldkocResolved.kind === "CREATOR_PROFILE") {
      expect(guldkocResolved.profile.displayName).toBe("Gül Koç");
      expect(guldkocResolved.profile.citySlug).toBe("adana");
      expect(guldkocResolved.profile.isInfluencerLeader).toBe(true);
      expect(guldkocResolved.profile.platforms).toContain("TIKTOK");
      expect(guldkocResolved.profile.socialLinks).toEqual({
        INSTAGRAM: "https://www.instagram.com/guldkoc/",
        TIKTOK: "https://www.tiktok.com/@guldkoc",
      });
      const socialButtons = resolveCreatorSocialLinks(guldkocResolved.profile);
      expect(socialButtons.map((s) => s.url)).toEqual([
        "https://www.instagram.com/guldkoc/",
        "https://www.tiktok.com/@guldkoc",
      ]);
      expect(socialButtons[1]?.label).toBe("TikTok (@guldkoc)");
      expect(getPlatformContentActionLabel("TIKTOK", "tr")).toBe(
        "TikTok'ta İncele ↗"
      );
      const gulJsonLd = buildCreatorProfileJsonLd(
        guldkocResolved.profile,
        marketplaceStore.getCreatorServices(guldkocResolved.profile.id),
        "tr"
      );
      expect(gulJsonLd.mainEntity.sameAs).toEqual([
        "https://www.instagram.com/guldkoc/",
        "https://www.tiktok.com/@guldkoc",
      ]);
      expect(
        marketplaceStore.getCreatorServices(guldkocResolved.profile.id)
      ).toHaveLength(3);
    }
    const topCreators = marketplaceStore.searchCreators({
      sortBy: "RECOMMENDED",
    }).items;
    expect(topCreators[0]?.username).toBe("guldkoc");
    expect(getCategoryNameBySlug("teknoloji", "tr")).toBe("Teknoloji");
    expect(getCategoryNameBySlug("yemek-ve-gastronomi", "tr")).toBe(
      "Yemek ve Gastronomi"
    );

    // Old username triggers permanent 301 redirect
    const redirectRes = resolveDiscoverySlug("emretorosauto", "tr");
    expect(redirectRes.kind).toBe("CREATOR_REDIRECT_301");
    if (redirectRes.kind === "CREATOR_REDIRECT_301") {
      expect(redirectRes.destinationPath).toBe(
        "/tr/influencer/emre-toros-oto"
      );
    }
  });

  it("generates self-referencing canonicals, pagination canonicals, and reciprocal tr-TR/en/x-default hreflang tags", () => {
    expect(buildCanonicalUrl("/tr/influencer/adana/")).toBe(
      "https://www.influnex.com.tr/tr/influencer/adana"
    );
    // Page 2 is never canonicalized to page 1
    expect(buildCanonicalUrl("/tr/influencer/adana", 2)).toBe(
      "https://www.influnex.com.tr/tr/influencer/adana?page=2"
    );

    const alternates = buildHreflangAlternates(
      "/tr/influencer/istanbul",
      "/en/creators/istanbul",
      "tr"
    );
    expect(alternates.canonical).toBe(
      "https://www.influnex.com.tr/tr/influencer/istanbul"
    );
    expect(alternates.languages["tr-TR"]).toBe(
      "https://www.influnex.com.tr/tr/influencer/istanbul"
    );
    expect(alternates.languages.en).toBe(
      "https://www.influnex.com.tr/en/creators/istanbul"
    );
    expect(alternates.languages["x-default"]).toBe(
      "https://www.influnex.com.tr/tr/influencer/istanbul"
    );
  });

  it("builds valid Schema.org JSON-LD with consistent @id and real service offers", () => {
    const orgGraph = buildOrganizationAndWebsiteJsonLd("tr");
    expect(orgGraph["@context"]).toBe("https://schema.org");
    expect(orgGraph["@graph"]).toHaveLength(2);
    expect(SITE_CONTACT.phoneDigits).toBe("05514549432");
    expect(SITE_CONTACT.whatsappUrl).toContain("https://wa.me/905514549432");
    expect(orgGraph["@graph"][0]).toMatchObject({
      legalName: COMPANY_INFO.legalTitle,
      taxID: "7290579568",
      foundingDate: "2016-03-28",
      telephone: "+905514549432",
      contactPoint: {
        telephone: "+905514549432",
        email: "info@influnex.com.tr",
      },
    });
    expect(COMPANY_INFO.displayTitle).toContain("Peteks");
    const aboutAlternates = buildHreflangAlternates(
      "/tr/hakkimizda",
      "/en/about",
      "tr"
    );
    expect(aboutAlternates.canonical).toBe(
      "https://www.influnex.com.tr/tr/hakkimizda"
    );
    expect(aboutAlternates.languages.en).toBe(
      "https://www.influnex.com.tr/en/about"
    );

    const creator = marketplaceStore.resolveCreatorByUsername("emre-toros-oto");
    expect(creator.type).toBe("FOUND");
    if (creator.type === "FOUND") {
      const services = marketplaceStore.getCreatorServices(creator.profile.id);
      const profileJsonLd = buildCreatorProfileJsonLd(
        creator.profile,
        services,
        "tr"
      );
      expect(profileJsonLd["@type"]).toBe("ProfilePage");
      expect(profileJsonLd["@id"]).toContain(
        "/tr/influencer/emre-toros-oto#profilepage"
      );
    }
  });

  it("answers natural language AI recommendations using strictly real platform creators and explains why", () => {
    const res = recommendCreatorsFromNaturalLanguage(
      "Adana'da otomobil içerikleri paylaşan, 10.000 TL bütçeme uygun Instagram influencer'ları bul."
    );

    expect(res.parsedIntent.detectedCitySlug).toBe("adana");
    expect(res.parsedIntent.detectedCategorySlug).toBe("otomotiv");
    expect(res.parsedIntent.detectedPlatform).toBe("INSTAGRAM");
    expect(res.parsedIntent.detectedMaxBudgetMinorUnits).toBe(1000000);

    expect(res.recommendations.length).toBeGreaterThanOrEqual(3);
    for (const item of res.recommendations) {
      expect(item.creator.citySlug).toBe("adana");
      expect(item.creator.categorySlugs).toContain("otomotiv");
      expect(item.creator.startingPriceMinorUnits).toBeLessThanOrEqual(1000000);
      expect(item.explanationTr).toContain("Adana");
    }
  });

  it("generates SSRF-protected AI campaign drafts requiring explicit advertiser confirmation", () => {
    const draft = generateAiCampaignDraft({
      brandName: "Toros Auto Care",
      brandWebsite: "https://torosautocare.com.tr",
      productDescription: "Nano seramik hızlı cila ve otomobil bakım seti",
      budgetMinorUnits: 1000000,
    });

    expect(draft.requiresAdvertiserApproval).toBe(true);
    expect(draft.disclosureDraft).toContain("#reklam");
    expect(draft.recommendedCategorySlugs).toContain("otomotiv");

    expect(() =>
      generateAiCampaignDraft({
        brandName: "Internal Probe",
        brandWebsite: "http://169.254.169.254/latest/meta-data",
        productDescription: "SSRF test",
        budgetMinorUnits: 100000,
      })
    ).toThrow(/SSRF_URL_REJECTED/);
  });

  it("rejects malformed social URLs containing spaces and preserves valid Instagram + YouTube links", () => {
    expect(
      sanitizeSocialUrl(
        "https://www.instagram.com/Instagram : cihaztv Youtube : @cihaztvvideo/"
      )
    ).toBeUndefined();
    expect(sanitizeSocialUrl("https://www.instagram.com/aliosmanuz/")).toBe(
      "https://www.instagram.com/aliosmanuz/"
    );
    expect(
      buildInstagramProfileUrlFromInput(
        "Instagram : cihaztv Youtube : @cihaztvvideo"
      )
    ).toBeUndefined();
    expect(buildInstagramProfileUrlFromInput("@aliosmanuz")).toBe(
      "https://www.instagram.com/aliosmanuz/"
    );
    expect(
      buildInstagramProfileUrlFromInput("https://www.instagram.com/aliosmanuz/")
    ).toBe("https://www.instagram.com/aliosmanuz/");

    const buttons = resolveCreatorSocialLinks({
      username: "aliosmanuz",
      primaryPlatform: "INSTAGRAM",
      socialProfileUrl: "https://www.instagram.com/aliosmanuz/",
      socialLinks: {
        INSTAGRAM: "https://www.instagram.com/aliosmanuz/",
        YOUTUBE: "https://www.youtube.com/@cihaztvvideo",
      },
    });
    expect(buttons.map((b) => [b.platform, b.label, b.url])).toEqual([
      ["INSTAGRAM", "Instagram (@aliosmanuz)", "https://www.instagram.com/aliosmanuz/"],
      ["YOUTUBE", "YouTube (@cihaztvvideo)", "https://www.youtube.com/@cihaztvvideo"],
    ]);
  });

  it("scores complete creator profiles >= 70 for sitemap inclusion and embeds real offers and search action in JSON-LD", () => {
    const completeWithoutStoredScore = computeCreatorQualityScore({
      displayName: "Ali Osman Uz",
      username: "cihaztv",
      citySlug: "istanbul",
      categorySlugs: ["teknoloji"],
      bioTr: "Donanım, akıllı telefon ve teknoloji incelemeleri üreten YouTube kanalı.",
      hasSocialLink: true,
      totalFollowers: 75322,
      startingPriceMinorUnits: 1_500_000,
    });
    expect(completeWithoutStoredScore).toBeGreaterThanOrEqual(70);

    const incompleteDraft = computeCreatorQualityScore({
      displayName: "Eksik Hesap",
      username: "eksik-hesap",
      citySlug: "istanbul",
      categorySlugs: ["moda"],
      bioTr: "",
      headlineTr: "",
      hasSocialLink: false,
      totalFollowers: 0,
      startingPriceMinorUnits: 0,
    });
    expect(incompleteDraft).toBeLessThan(70);

    const orgGraph = buildOrganizationAndWebsiteJsonLd("tr");
    expect(orgGraph["@graph"][1]).toMatchObject({
      "@type": "WebSite",
      potentialAction: {
        "@type": "SearchAction",
      },
    });

    const creator = marketplaceStore.resolveCreatorByUsername("emre-toros-oto");
    expect(creator.type).toBe("FOUND");
    if (creator.type === "FOUND") {
      const services = marketplaceStore.getCreatorServices(creator.profile.id);
      const profileJsonLd = buildCreatorProfileJsonLd(
        creator.profile,
        services,
        "tr"
      );
      expect(profileJsonLd.mainEntity).not.toHaveProperty("aggregateRating");
      expect(profileJsonLd.mainEntity.makesOffer?.length).toBeGreaterThan(0);
      expect(profileJsonLd.mainEntity.makesOffer?.[0]).toMatchObject({
        "@type": "Offer",
        priceCurrency: "TRY",
      });

      const serviceJsonLd = buildServicePageJsonLd({
        title: "Instagram Reels Reklam Hizmeti",
        description: "Instagram Reels test açıklaması",
        path: "/tr/hizmetler/instagram-reels",
        services,
      });
      expect(serviceJsonLd.hasOfferCatalog).toMatchObject({
        "@type": "OfferCatalog",
      });
    }

    const howTo = buildHowToJsonLd({
      name: "Nasıl Çalışır",
      description: "Adım adım rehber",
      path: "/tr/nasil-calisir",
      steps: [{ name: "Adım 1", text: "Açıklama" }],
    });
    expect(howTo["@type"]).toBe("HowTo");

    const webApp = buildWebApplicationJsonLd({
      name: "Marka Tarama",
      description: "Ücretsiz araç",
      path: "/tr/marka-tarama",
      locale: "tr",
    });
    expect(webApp["@type"]).toBe("WebApplication");
  });

  beforeEach(() => {
    resetFakeAdmin();
    invalidateLiveStoreCache();
  });

  it("builds consistent bilingual metadata, GEO endpoints (/robots.txt, /llms.txt, /llms-full.txt), blog XML/EN, and sub-sitemaps", async () => {
    resetFakeAdmin();
    invalidateLiveStoreCache();
    seedDoc("influnex_publicCreatorProfiles", "cr_cihaztv", {
      id: "cr_cihaztv",
      tenantId: "influnex",
      username: "cihaztv",
      displayName: "Ali Osman Uz",
      citySlug: "istanbul",
      cityNameTr: "İstanbul",
      categorySlugs: ["teknoloji"],
      platforms: ["YOUTUBE", "INSTAGRAM"],
      primaryPlatform: "YOUTUBE",
      totalFollowers: 75322,
      bioTr: "Donanım, akıllı telefon ve teknoloji incelemeleri üreten YouTube kanalı.",
      socialProfileUrl: "https://www.youtube.com/@cihaztvvideo",
      avatarUrl: "https://www.influnex.com.tr/creators/cihaztv.jpg",
      status: "APPROVED",
      updatedAt: "2026-12-09T10:00:00.000Z",
    });
    seedDoc("influnex_services", "srv_cihaztv_1", {
      id: "srv_cihaztv_1",
      tenantId: "influnex",
      creatorId: "cr_cihaztv",
      creatorUsername: "cihaztv",
      titleTr: "YouTube Özel İnceleme Videosu",
      serviceTypeSlug: "youtube-entegrasyon",
      platform: "YOUTUBE",
      priceMinorUnits: 1_500_000,
      isActive: true,
    });
    seedDoc("influnex_privateCreatorProfiles", "cr_cihaztv", {
      creatorId: "cr_cihaztv",
      phone: "+905514549432",
      privateEmail: "gizli@cihaztv.com",
    });
    seedDoc("influnex_campaigns", "cmp_live_1", {
      id: "cmp_live_1",
      tenantId: "influnex",
      advertiserId: "adv_1",
      title: "Teknoloji Lansman Kampanyası",
      brandName: "TechMarka",
      campaignType: "PAID",
      categorySlug: "teknoloji",
      requestedPlatforms: ["YOUTUBE"],
      budgetMinorUnits: 1_500_000,
      status: "OPEN",
      createdAt: "2026-12-09T09:00:00.000Z",
    });

    const meta = buildBilingualPageMetadata({
      title: "Adana Instagram Influencer'ları",
      description: "Adana onaylı Instagram içerik üreticileri",
      trPath: "/tr/influencer/adana/instagram",
      enPath: "/en/creators/adana/instagram",
      locale: "tr",
      indexable: true,
    });
    expect(meta.alternates?.canonical).toBe(
      "https://www.influnex.com.tr/tr/influencer/adana/instagram"
    );
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    expect(meta.openGraph).toMatchObject({ locale: "tr_TR" });

    for (const post of EDITORIAL_BLOG_POSTS) {
      expect(post.contentTr.length).toBeGreaterThanOrEqual(2);
      expect(post.contentEn.length).toBeGreaterThanOrEqual(2);
    }

    const robotsText = await (await getRobotsTxt()).text();
    expect(robotsText).toContain("OAI-SearchBot");
    expect(robotsText).toContain("Claude-SearchBot");
    expect(robotsText).toContain("Allow: /llms-full.txt");
    expect(robotsText).toContain("Disallow: /tr/admin");

    const llmsText = await (await getLlmsTxt()).text();
    expect(llmsText).toContain("/llms-full.txt");
    expect(llmsText).toContain("Peteks");
    expect(llmsText).toContain("/tr/hakkimizda");
    expect(llmsText).toContain("Published Approved Creators: 1");
    expect(llmsText).toContain("Active Open Campaigns: 1");
    expect(llmsText).toContain("5 Supported Collaboration Models");
    expect(llmsText).toContain("/tr/model-cast");
    expect(llmsText).toContain("/en/models-cast");
    expect(llmsText).toContain("/tr/reklam-yuzu");

    const llmsFullText = await (await getLlmsFullTxt()).text();
    expect(llmsFullText).toContain("Complete Public GEO Knowledge Document");
    expect(llmsFullText).toContain("Peteks");
    expect(llmsFullText).toContain("@cihaztv");
    expect(llmsFullText).toContain("/tr/model-cast");
    expect(llmsFullText).toContain("Teknoloji Lansman Kampanyası");
    expect(llmsFullText).not.toContain("+905514549432");
    expect(llmsFullText).not.toContain("gizli@cihaztv.com");

    const pagesXml = await (
      await getSubSitemap(
        new Request("https://www.influnex.com.tr/sitemaps/pages.xml"),
        { params: Promise.resolve({ type: "pages.xml" }) }
      )
    ).text();
    expect(pagesXml).toContain("https://www.influnex.com.tr/tr/hakkimizda");
    expect(pagesXml).toContain("https://www.influnex.com.tr/tr/model-cast");
    expect(pagesXml).toContain("https://www.influnex.com.tr/en/models-cast");
    expect(pagesXml).toContain("https://www.influnex.com.tr/tr/reklam-yuzu");
    expect(pagesXml).toContain("https://www.influnex.com.tr/en/advertising-faces");
    expect(pagesXml).toContain("https://www.influnex.com.tr/en/about");

    const profilesXml = await (
      await getSubSitemap(
        new Request("https://www.influnex.com.tr/sitemaps/profiles-1.xml"),
        { params: Promise.resolve({ type: "profiles-1.xml" }) }
      )
    ).text();
    expect(profilesXml).toContain("https://www.influnex.com.tr/tr/influencer/cihaztv");
    expect(profilesXml).toContain("https://www.influnex.com.tr/en/creators/cihaztv");
    expect(profilesXml).toContain("<image:image>");

    const sitemapIndexXml = await (await getSitemapXml()).text();
    expect(sitemapIndexXml).toContain("2026-12-09T10:00:00.000Z");

    const blogXmlRes = await getSubSitemap(
      new Request("https://www.influnex.com.tr/sitemaps/blog.xml"),
      { params: Promise.resolve({ type: "blog.xml" }) }
    );
    expect(blogXmlRes.status).toBe(200);
    const blogXml = await blogXmlRes.text();
    expect(blogXml).toContain("/tr/blog/");
    expect(blogXml).toContain("/en/blog/");

    const notFoundXml = await getSubSitemap(
      new Request("https://www.influnex.com.tr/sitemaps/unknown.xml"),
      { params: Promise.resolve({ type: "unknown.xml" }) }
    );
    expect(notFoundXml.status).toBe(404);
  });

  it("localizes EN category/service/UGC canonical slugs and computes live directory activity without empty bloat", async () => {
    resetFakeAdmin();
    invalidateLiveStoreCache();

    expect(resolveLocalizedCategorySlug("alisveris", "en")).toBe("shopping");
    expect(resolveLocalizedCategorySlug("shopping", "tr")).toBe("alisveris");
    expect(resolveLocalizedCategorySlug("guzellik", "en")).toBe("beauty");
    expect(resolveLocalizedCategorySlug("ugc-icerik-uretimi", "en")).toBe(
      "ugc-content-creation"
    );
    expect(
      getLocalizedServiceSlug(
        { slug: "ugc-urun-videosu", slugEn: "ugc-product-video" },
        "en"
      )
    ).toBe("ugc-product-video");
    expect(
      getLocalizedServiceSlug(
        { slug: "ugc-urun-videosu", slugEn: "ugc-product-video" },
        "tr"
      )
    ).toBe("ugc-urun-videosu");

    const creators = marketplaceStore.searchCreators({ limit: 5 }).items;
    const [first, second] = creators;
    expect(first).toBeDefined();
    const activity = buildLiveDirectoryActivity([
      { ...first!, status: "APPROVED", citySlug: "istanbul", categorySlugs: ["guzellik"], platforms: ["INSTAGRAM", "UGC"], offersUgc: true },
      { ...second!, id: "cr_draft", status: "DRAFT", citySlug: "hakkari", categorySlugs: ["otomotiv"], platforms: ["TIKTOK"], offersUgc: false },
    ]);
    expect(activity.totalApprovedCreators).toBe(1);
    expect(activity.cityCounts.get("istanbul")).toBe(1);
    expect(activity.cityCounts.get("hakkari")).toBeUndefined();
    expect(activity.cityCategoryCounts.get("istanbul::guzellik")).toBe(1);
    expect(activity.cityUgcCounts.get("istanbul")).toBe(1);

    const enUgcMeta = await generateEnUgcCityMetadata({
      params: Promise.resolve({ locale: "en", city: "istanbul" }),
    });
    expect(enUgcMeta.alternates?.canonical).toBe(
      "https://www.influnex.com.tr/en/ugc-creators/istanbul"
    );
    expect(enUgcMeta.alternates?.languages).toMatchObject({
      "tr-TR": "https://www.influnex.com.tr/tr/ugc/istanbul",
      en: "https://www.influnex.com.tr/en/ugc-creators/istanbul",
    });

    for (const idx of [1, 2, 3]) {
      seedDoc("influnex_publicCreatorProfiles", `cr_ist_ugc_${idx}`, {
        id: `cr_ist_ugc_${idx}`,
        tenantId: "influnex",
        username: `ist_ugc_${idx}`,
        displayName: `Istanbul UGC ${idx}`,
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlugs: ["guzellik"],
        platforms: ["INSTAGRAM", "UGC"],
        primaryPlatform: "UGC",
        offersUgc: true,
        status: "APPROVED",
        updatedAt: "2026-12-10T10:00:00.000Z",
      });
    }
    invalidateLiveStoreCache();
    const indexableEnUgcMeta = await generateEnUgcCityMetadata({
      params: Promise.resolve({ locale: "en", city: "istanbul" }),
    });
    expect(indexableEnUgcMeta.robots).toMatchObject({ index: true, follow: true });

    const citiesXml = await (
      await getSubSitemap(
        new Request("https://www.influnex.com.tr/sitemaps/cities.xml"),
        { params: Promise.resolve({ type: "cities.xml" }) }
      )
    ).text();
    expect(citiesXml).toContain("https://www.influnex.com.tr/en/ugc-creators/istanbul");
    expect(citiesXml).not.toContain("https://www.influnex.com.tr/en/ugc/istanbul");
  });

  it("rewrites raster base64 avatars to cacheable HTTP routes, enforces webhook auth, and keeps panel noindex", async () => {
    resetFakeAdmin();
    invalidateLiveStoreCache();

    // Small 1x1 JPEG base64 sample
    const sampleB64 = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP///w==";
    seedDoc("influnex_publicCreatorProfiles", "cr_b64", {
      id: "cr_b64",
      tenantId: "influnex",
      username: "b64creator",
      displayName: "Base64 Creator",
      citySlug: "istanbul",
      cityNameTr: "İstanbul",
      categorySlugs: ["guzellik"],
      platforms: ["INSTAGRAM"],
      primaryPlatform: "INSTAGRAM",
      totalFollowers: 15000,
      bioTr: "İstanbul merkezli içerik üreticisi ve moda/güzellik video yapımcısı.",
      socialProfileUrl: "https://www.instagram.com/b64creator/",
      avatarUrl: `data:image/jpeg;base64,${sampleB64}`,
      status: "APPROVED",
      updatedAt: "2026-12-10T10:00:00.000Z",
    });

    const live = await searchLiveCreators({ limit: 10 });
    const creator = live.items.find((c) => c.username === "b64creator");
    expect(creator).toBeDefined();
    expect(creator?.avatarUrl.startsWith("/creator-avatar/b64creator?v=")).toBe(true);

    const avatarRes = await getCreatorAvatar(
      new Request("https://www.influnex.com.tr/creator-avatar/b64creator"),
      { params: Promise.resolve({ username: "b64creator" }) }
    );
    expect(avatarRes.status).toBe(200);
    expect(avatarRes.headers.get("content-type")).toBe("image/jpeg");
    expect(avatarRes.headers.get("cache-control")).toContain("s-maxage=86400");

    const profilesXml = await (
      await getSubSitemap(
        new Request("https://www.influnex.com.tr/sitemaps/profiles-1.xml"),
        { params: Promise.resolve({ type: "profiles-1.xml" }) }
      )
    ).text();
    expect(profilesXml).toContain("https://www.influnex.com.tr/creator-avatar/b64creator");

    // Firmanex webhook must reject unauthenticated callers
    const prevSecret = process.env.FIRMANEX_WEBHOOK_SECRET;
    process.env.FIRMANEX_WEBHOOK_SECRET = "test-shared-secret";
    try {
      const unauthRes = await postFirmanexWebhook(
        new Request("https://www.influnex.com.tr/api/v1/firmanex/webhook", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userConsentConfirmed: true }),
        })
      );
      expect(unauthRes.status).toBe(401);

      const authRes = await postFirmanexWebhook(
        new Request("https://www.influnex.com.tr/api/v1/firmanex/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-firmanex-webhook-secret": "test-shared-secret",
          },
          body: JSON.stringify({ userConsentConfirmed: true, city: "istanbul" }),
        })
      );
      expect(authRes.status).toBe(200);
    } finally {
      if (prevSecret === undefined) {
        delete process.env.FIRMANEX_WEBHOOK_SECRET;
      } else {
        process.env.FIRMANEX_WEBHOOK_SECRET = prevSecret;
      }
    }

    // Unified panel metadata must match X-Robots-Tag noindex directive
    expect(panelMetadata.robots).toMatchObject({ index: false, follow: false });

    const prevApproved = process.env.LEGAL_TERMS_APPROVED;
    process.env.LEGAL_TERMS_APPROVED = "true";
    try {
      const legalMeta = await generateLegalMetadata({
        params: Promise.resolve({ locale: "en", slug: "kullanim-kosullari" }),
      });
      expect(String(legalMeta.title)).not.toContain("PRE-LAUNCH-DRAFT");
    } finally {
      if (prevApproved === undefined) {
        delete process.env.LEGAL_TERMS_APPROVED;
      } else {
        process.env.LEGAL_TERMS_APPROVED = prevApproved;
      }
    }
  });
});
