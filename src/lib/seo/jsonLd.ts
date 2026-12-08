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
import { SITE_CONTACT } from "../config/contact";
import { resolveCreatorSocialLinks } from "../social/creatorSocialLinks";
import { SITE_BASE_URL } from "./routeRegistry";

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
        url: SITE_BASE_URL,
        logo: `${SITE_BASE_URL}/logo.png`,
        telephone: SITE_CONTACT.phoneE164,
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
  _services: CreatorServiceRecord[],
  locale: SupportedLocale
) {
  const profileUrl =
    locale === "tr"
      ? `${SITE_BASE_URL}/tr/influencer/${profile.username}`
      : `${SITE_BASE_URL}/en/creators/${profile.username}`;
  const sameAsUrls = resolveCreatorSocialLinks(profile).map((link) => link.url);

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${profileUrl}#profilepage`,
    url: profileUrl,
    name: `${profile.displayName} (@${profile.username}) | InfluNex`,
    dateModified: profile.updatedAt,
    mainEntity: {
      "@type": "Person",
      "@id": `${profileUrl}#person`,
      name: profile.displayName,
      alternateName: profile.username,
      description: locale === "tr" ? profile.bioTr : profile.bioEn,
      address: {
        "@type": "PostalAddress",
        addressLocality: profile.cityNameTr,
        addressCountry: profile.countryCode,
      },
      knowsLanguage: profile.spokenLanguages,
      ...(sameAsUrls.length > 0 ? { sameAs: sameAsUrls } : {}),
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
}) {
  const pageUrl = `${SITE_BASE_URL}${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${pageUrl}#service`,
    name: params.title,
    description: params.description,
    provider: {
      "@id": `${SITE_BASE_URL}/#organization`,
    },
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
