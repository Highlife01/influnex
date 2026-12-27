import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";

/**
 * Single source of truth for InfluNex technical SEO, canonical domain,
 * Open Graph defaults, and verified external profiles.
 */
export const SEO_CONFIG = {
  siteBaseUrl: (
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.influnex.com.tr"
  ).replace(/\/+$/, ""),
  canonicalHost: "www.influnex.com.tr",
  brandName: COMPANY_INFO.brandName,
  legalName: COMPANY_INFO.legalTitle,
  taxNumber: COMPANY_INFO.taxNumber,
  foundedDateIso: COMPANY_INFO.foundedDateIso,
  defaultLocale: "tr" as const,
  supportedLocales: ["tr", "en"] as const,
  targetCountry: "TR" as const,
  defaultTitleTr:
    "InfluNex | Markalar, Influencer ve UGC İçerik Üreticileri Pazaryeri",
  defaultTitleEn: "InfluNex | Global Influencer & UGC Creator Marketplace",
  defaultDescriptionTr:
    "Markanız için Instagram, TikTok, YouTube influencer'larını ve UGC içerik üreticilerini keşfedin. Yayıncı işin %85'ini alır, reklamveren gördüğü paket fiyatını öder.",
  defaultDescriptionEn:
    "Discover Instagram, TikTok, YouTube influencers and UGC creators. Creators keep 85% of each completed job and brands pay only the listed package price.",
  defaultOgImagePath: "/opengraph-image",
  logoPath: "/logo.png",
  contactEmail: SITE_CONTACT.email,
  adminEmail: SITE_CONTACT.adminEmail,
  phoneE164: SITE_CONTACT.phoneE164,
  address: {
    streetAddress: COMPANY_INFO.streetAddress,
    district: COMPANY_INFO.district,
    city: COMPANY_INFO.city,
    country: COMPANY_INFO.country,
  },
  // Only include external URLs that are live and verified by the business.
  verifiedSameAs: ["https://www.firmanex.com.tr/firma/influnex"] as const,
  alternateProductionHosts: [
    "influnex.com.tr",
    "influnex.web.app",
    "influnex.firebaseapp.com",
  ] as const,
} as const;
