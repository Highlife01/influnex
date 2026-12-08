import { describe, expect, it } from "vitest";
import { SITE_CONTACT } from "@/lib/config/contact";
import {
  generateAiCampaignDraft,
  recommendCreatorsFromNaturalLanguage,
} from "@/lib/ai/recommendationEngine";
import { INITIAL_CITIES } from "@/lib/data/catalog";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import {
  buildCreatorProfileJsonLd,
  buildOrganizationAndWebsiteJsonLd,
} from "@/lib/seo/jsonLd";
import { evaluateIndexQualityGate } from "@/lib/seo/qualityGate";
import {
  buildCanonicalUrl,
  buildHreflangAlternates,
  getCategoryNameBySlug,
  resolveDiscoverySlug,
} from "@/lib/seo/routeRegistry";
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
      telephone: "+905514549432",
      contactPoint: {
        telephone: "+905514549432",
        email: "info@influnex.com.tr",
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
});
