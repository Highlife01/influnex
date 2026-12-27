/**
 * INFLUNEX SCHEMA.ORG JSON-LD BUILDER
 * Generates strict, validated JSON-LD graphs for Organization, WebSite,
 * ProfilePage, Service, CollectionPage, BreadcrumbList, BlogPosting, and FAQPage.
 * Never outputs fake AggregateRating, Review, or misleading Offer rich results on showcase demo data.
 */

import type {
  CreatorServiceRecord,
  PublicCreatorProfile,
  SupportedLocale,
} from "../types/domain";
import { COMPANY_INFO, SITE_CONTACT } from "../config/contact";
import { resolveCreatorSocialLinks } from "../social/creatorSocialLinks";
import { getCategoryNameBySlug, SITE_BASE_URL } from "./routeRegistry";
import { SEO_CONFIG } from "./seoConfig";

const JSON_LD_ESCAPES: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

/**
 * Serializes JSON-LD for an inline script tag. Profile text is user-controlled,
 * so "<" must be escaped or a bio containing "</script>" would end the tag and
 * run as markup. The escapes are valid JSON and parse back to the same value.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(
    /[<>&\u2028\u2029]/g,
    (char) => JSON_LD_ESCAPES[char] ?? char
  );
}

export function buildOrganizationAndWebsiteJsonLd(locale: SupportedLocale) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_BASE_URL}/#organization`,
        name: "InfluNex",
        legalName: COMPANY_INFO.legalTitle,
        taxID: COMPANY_INFO.taxNumber,
        foundingDate: COMPANY_INFO.foundedDateIso,
        url: SITE_BASE_URL,
        logo: `${SITE_BASE_URL}${SEO_CONFIG.logoPath}`,
        sameAs: [...SEO_CONFIG.verifiedSameAs],
        telephone: SITE_CONTACT.phoneE164,
        address: {
          "@type": "PostalAddress",
          streetAddress: COMPANY_INFO.streetAddress,
          addressLocality: COMPANY_INFO.district,
          addressRegion: COMPANY_INFO.city,
          addressCountry: COMPANY_INFO.country,
        },
        contactPoint: {
          "@type": "ContactPoint",
          telephone: SITE_CONTACT.phoneE164,
          email: SITE_CONTACT.email,
          contactType: "customer service",
          areaServed: "TR",
          availableLanguage: ["Turkish", "English"],
        },
        slogan:
          locale === "tr"
            ? "İş birliği yap. Birlikte kazan."
            : "Connect. Collaborate. Earn.",
        areaServed: {
          "@type": "Country",
          name: "Türkiye",
        },
        knowsLanguage: ["tr", "en"],
        knowsAbout: [
          "Influencer Marketing",
          "User-Generated Content (UGC)",
          "Creator Economy",
          "Instagram Reels Marketing",
          "TikTok Creator Campaigns",
          "YouTube Influencer Sponsorships",
          "Ad Disclosure Compliance (#reklam)",
        ],
        subjectOf: [
          {
            "@type": "CreativeWork",
            name: "InfluNex GEO Summary (llms.txt)",
            url: `${SITE_BASE_URL}/llms.txt`,
          },
          {
            "@type": "Dataset",
            name: "InfluNex Live Marketplace Benchmarks (geo-facts.json)",
            url: `${SITE_BASE_URL}/geo-facts.json`,
          },
        ],
        publishingPrinciples: `${SITE_BASE_URL}/tr/hukuki/komisyon-politikasi`,
        termsOfService: `${SITE_BASE_URL}/tr/hukuki/kullanim-kosullari`,
        description:
          locale === "tr"
            ? "Markaları Instagram, TikTok, YouTube influencer'ları ve UGC içerik üreticileriyle buluşturan pazaryeri. Yayıncı tamamlanan işin %85'ini alır, reklamveren gördüğü paket fiyatını öder."
            : "Marketplace connecting brands with Instagram, TikTok, YouTube influencers and UGC creators. Creators keep 85% of each completed job. Brands pay the listed package price.",
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_BASE_URL}/#website`,
        url: `${SITE_BASE_URL}/${locale}`,
        name: "InfluNex",
        publisher: { "@id": `${SITE_BASE_URL}/#organization` },
        inLanguage: locale === "tr" ? "tr-TR" : "en-US",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_BASE_URL}/${locale === "tr" ? "tr/influencer" : "en/creators"}?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith("http")
        ? item.path
        : `${SITE_BASE_URL}${item.path}`,
    })),
  };
}

export function buildCreatorProfileJsonLd(
  profile: PublicCreatorProfile,
  services: CreatorServiceRecord[],
  locale: SupportedLocale
) {
  const profileUrl =
    locale === "tr"
      ? `${SITE_BASE_URL}/tr/influencer/${profile.username}`
      : `${SITE_BASE_URL}/en/creators/${profile.username}`;
  const sameAsUrls = resolveCreatorSocialLinks(profile).map((link) => link.url);
  const avatarImage =
    profile.avatarUrl && !profile.avatarUrl.startsWith("data:")
      ? profile.avatarUrl.startsWith("http")
        ? profile.avatarUrl
        : `${SITE_BASE_URL}${profile.avatarUrl.startsWith("/") ? profile.avatarUrl : `/${profile.avatarUrl}`}`
      : undefined;
  const knowsAbout = profile.categorySlugs.map((slug) =>
    getCategoryNameBySlug(slug, locale)
  );
  const offers = services
    .filter((s) => s.isActive && s.priceMinorUnits > 0)
    .map((s) => ({
      "@type": "Offer",
      name: locale === "tr" ? s.titleTr : s.titleEn || s.titleTr,
      description:
        locale === "tr" ? s.descriptionTr : s.descriptionEn || s.descriptionTr,
      price: (s.priceMinorUnits / 100).toFixed(2),
      priceCurrency: s.currency || "TRY",
      availability: "https://schema.org/InStock",
      url: profileUrl,
      itemOffered: {
        "@type": "Service",
        name: locale === "tr" ? s.titleTr : s.titleEn || s.titleTr,
        serviceType: s.platform,
      },
    }));

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${profileUrl}#profilepage`,
    url: profileUrl,
    name: `${profile.displayName} (@${profile.username}) | InfluNex`,
    inLanguage: locale === "tr" ? "tr-TR" : "en-US",
    dateModified: profile.updatedAt,
    mainEntity: {
      "@type": "Person",
      "@id": `${profileUrl}#person`,
      name: profile.displayName,
      alternateName: profile.username,
      description: locale === "tr" ? profile.bioTr : profile.bioEn,
      ...(avatarImage ? { image: avatarImage } : {}),
      ...(knowsAbout.length > 0 ? { knowsAbout } : {}),
      address: {
        "@type": "PostalAddress",
        addressLocality: profile.cityNameTr,
        addressCountry: profile.countryCode,
      },
      knowsLanguage: profile.spokenLanguages,
      ...(profile.totalFollowers > 0
        ? {
            interactionStatistic: {
              "@type": "InteractionCounter",
              interactionType: "https://schema.org/FollowAction",
              userInteractionCount: profile.totalFollowers,
            },
          }
        : {}),
      memberOf: { "@id": `${SITE_BASE_URL}/#organization` },
      ...(sameAsUrls.length > 0 ? { sameAs: sameAsUrls } : {}),
      ...(offers.length > 0 ? { makesOffer: offers } : {}),
      url: profileUrl,
    },
  };
}

export function buildCollectionPageJsonLd(params: {
  title: string;
  description: string;
  path: string;
  creators: PublicCreatorProfile[];
  locale: SupportedLocale;
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${pageUrl}#collection`,
    url: pageUrl,
    name: params.title,
    description: params.description,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: params.creators.length,
      itemListElement: params.creators.map((c, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url:
          params.locale === "tr"
            ? `${SITE_BASE_URL}/tr/influencer/${c.username}`
            : `${SITE_BASE_URL}/en/creators/${c.username}`,
        name: c.displayName,
      })),
    },
  };
}

export function buildServicePageJsonLd(params: {
  title: string;
  description: string;
  path: string;
  services: CreatorServiceRecord[];
  locale?: SupportedLocale;
}) {
  const locale: SupportedLocale = params.locale === "en" ? "en" : "tr";
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  const creatorBase = locale === "en" ? "en/creators" : "tr/influencer";
  const offers = params.services
    .filter((s) => s.isActive && s.priceMinorUnits > 0)
    .slice(0, 12)
    .map((s) => ({
      "@type": "Offer",
      name: locale === "en" ? s.titleEn || s.titleTr : s.titleTr,
      price: (s.priceMinorUnits / 100).toFixed(2),
      priceCurrency: s.currency || "TRY",
      url: `${SITE_BASE_URL}/${creatorBase}/${s.creatorUsername}`,
      availability: "https://schema.org/InStock",
    }));

  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${pageUrl}#service`,
    url: pageUrl,
    name: params.title,
    description: params.description,
    areaServed: {
      "@type": "Country",
      name: "Türkiye",
    },
    provider: {
      "@id": `${SITE_BASE_URL}/#organization`,
    },
    ...(offers.length > 0
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: params.title,
            itemListElement: offers,
          },
        }
      : {}),
  };
}

export function buildHowToJsonLd(params: {
  name: string;
  description: string;
  path: string;
  steps: Array<{ name: string; text: string }>;
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "@id": `${pageUrl}#howto`,
    url: pageUrl,
    name: params.name,
    description: params.description,
    step: params.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function buildWebApplicationJsonLd(params: {
  name: string;
  description: string;
  path: string;
  locale: SupportedLocale;
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${pageUrl}#webapp`,
    url: pageUrl,
    name: params.name,
    description: params.description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "All",
    inLanguage: params.locale === "tr" ? "tr-TR" : "en-US",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "TRY",
    },
    provider: {
      "@id": `${SITE_BASE_URL}/#organization`,
    },
  };
}

export function buildBlogIndexJsonLd(params: {
  name: string;
  description: string;
  path: string;
  locale: SupportedLocale;
  posts: Array<{
    slug: string;
    title: string;
    datePublished: string;
    dateModified: string;
  }>;
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${pageUrl}#blog`,
    url: pageUrl,
    name: params.name,
    description: params.description,
    inLanguage: params.locale === "tr" ? "tr-TR" : "en-US",
    publisher: { "@id": `${SITE_BASE_URL}/#organization` },
    blogPost: params.posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `${SITE_BASE_URL}/${params.locale}/blog/${post.slug}`,
      datePublished: post.datePublished,
      dateModified: post.dateModified,
    })),
  };
}

export function buildFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/**
 * Emits Schema.org VideoObject nodes for a creator's uploaded/linked portfolio videos
 * so Google Video Search and AI crawlers understand video deliverables.
 */
export function buildCreatorPortfolioVideoObjectsJsonLd(
  profile: PublicCreatorProfile,
  locale: SupportedLocale
) {
  const profileUrl =
    locale === "tr"
      ? `${SITE_BASE_URL}/tr/influencer/${profile.username}`
      : `${SITE_BASE_URL}/en/creators/${profile.username}`;
  const fallbackThumb = `${SITE_BASE_URL}/og/creator/${encodeURIComponent(profile.username)}`;
  const items = (profile.portfolio ?? []).filter(
    (item): item is typeof item & { contentUrl: string } =>
      typeof item.contentUrl === "string" &&
      (item.format === "VIDEO" || item.format === "REEL" || item.format === "SHORT") &&
      /^https:\/\//i.test(item.contentUrl)
  );
  if (items.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@graph": items.slice(0, 10).map((item, idx) => {
      const thumb =
        item.thumbnailUrl && /^https:\/\//i.test(item.thumbnailUrl)
          ? item.thumbnailUrl
          : fallbackThumb;
      const isDirectStream = /\.(mp4|webm|mov)(\?|$)/i.test(item.contentUrl);
      return {
        "@type": "VideoObject",
        "@id": `${profileUrl}#video-${idx + 1}`,
        name: item.title || `${profile.displayName} ${item.platform} ${item.format}`,
        description:
          locale === "tr"
            ? `${profile.displayName} (@${profile.username}) tarafından hazırlanan ${item.platform} ${item.format} örnek içeriği.`
            : `${item.platform} ${item.format} showcase work by ${profile.displayName} (@${profile.username}).`,
        thumbnailUrl: [thumb],
        uploadDate: profile.updatedAt,
        inLanguage: locale === "tr" ? "tr-TR" : "en-US",
        ...(isDirectStream
          ? { contentUrl: item.contentUrl }
          : { embedUrl: item.contentUrl }),
        ...(item.durationSeconds && item.durationSeconds > 0
          ? { duration: `PT${Math.round(item.durationSeconds)}S` }
          : {}),
        creator: { "@id": `${profileUrl}#person` },
      };
    }),
  };
}

/**
 * Emits a Schema.org Dataset describing real InfluNex marketplace pricing and
 * creator availability statistics for AI search citation and data indexing.
 */
export function buildDatasetJsonLd(params: {
  name: string;
  description: string;
  path: string;
  locale: SupportedLocale;
  dateModified: string;
  variablesMeasured: string[];
  distributionJsonPath?: string;
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${pageUrl}#dataset`,
    name: params.name,
    description: params.description,
    url: pageUrl,
    inLanguage: params.locale === "tr" ? "tr-TR" : "en-US",
    isAccessibleForFree: true,
    license: `${SITE_BASE_URL}/tr/hukuki/kullanim-kosullari`,
    dateModified: params.dateModified,
    spatialCoverage: {
      "@type": "Country",
      name: "Türkiye",
    },
    variableMeasured: params.variablesMeasured,
    creator: { "@id": `${SITE_BASE_URL}/#organization` },
    ...(params.distributionJsonPath
      ? {
          distribution: [
            {
              "@type": "DataDownload",
              encodingFormat: "application/json",
              contentUrl: `${SITE_BASE_URL}${params.distributionJsonPath}`,
            },
          ],
        }
      : {}),
  };
}

/**
 * Emits a Schema.org DefinedTermSet for industry terminology and GEO direct answers.
 */
export function buildDefinedTermSetJsonLd(params: {
  name: string;
  description: string;
  path: string;
  locale: SupportedLocale;
  terms: Array<{ slug: string; term: string; definition: string }>;
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": `${pageUrl}#termset`,
    name: params.name,
    description: params.description,
    url: pageUrl,
    inLanguage: params.locale === "tr" ? "tr-TR" : "en-US",
    publisher: { "@id": `${SITE_BASE_URL}/#organization` },
    hasDefinedTerm: params.terms.map((t) => ({
      "@type": "DefinedTerm",
      "@id": `${pageUrl}#${t.slug}`,
      name: t.term,
      description: t.definition,
      url: `${pageUrl}#${t.slug}`,
      inDefinedTermSet: `${pageUrl}#termset`,
    })),
  };
}

/**
 * Marks AI- and voice-extractable answer summaries cleanly via SpeakableSpecification.
 */
export function buildSpeakableWebPageJsonLd(params: {
  name: string;
  description: string;
  path: string;
  locale: SupportedLocale;
  cssSelectors?: string[];
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: params.name,
    description: params.description,
    inLanguage: params.locale === "tr" ? "tr-TR" : "en-US",
    publisher: { "@id": `${SITE_BASE_URL}/#organization` },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: params.cssSelectors ?? ["h1", ".geo-summary", ".geo-answer"],
    },
  };
}
