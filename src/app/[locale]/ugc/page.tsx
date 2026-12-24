import type { Metadata } from "next";
import Link from "next/link";
import { CreatorCard } from "@/components/CreatorCard";
import { INITIAL_CITIES } from "@/lib/data/catalog";
import { searchLiveCreators } from "@/lib/data/liveStore";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildFaqJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import { JsonLd } from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "UGC İçerik Üreticileri ve Reklam Videosu Hizmetleri"
        : "UGC Content Creators & Ad Video Services",
    description:
      locale === "tr"
        ? "Markanızın Meta, TikTok ve YouTube reklamlarında kullanabileceği yüksek dönüşümlü UGC ürün ve reklam videoları üreten içerik üreticileri."
        : "Hire verified UGC creators for Meta, TikTok, and YouTube ads. Creators set rates and keep 85%; brands pay the listed package price with zero hidden fees.",
    trPath: "/tr/ugc",
    enPath: "/en/ugc-creators",
    locale,
  });
}

export default async function UgcDirectoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const { items: ugcCreators } = await searchLiveCreators({
    ugcOnly: true,
    authenticOnly: true,
  });
  const pagePath = locale === "tr" ? "/tr/ugc" : "/en/ugc-creators";
  const collectionJsonLd = buildCollectionPageJsonLd({
    title:
      locale === "tr"
        ? "UGC İçerik Üreticileri ve Reklam Videosu Hizmetleri"
        : "UGC Content Creators & Ad Video Services",
    description:
      locale === "tr"
        ? "Markanızın Meta Ads, TikTok Ads ve organik sosyal kanallarında kullanabileceği ürün deneyim ve reklam videoları."
        : "Authentic user-generated product and ad creatives for Meta Ads, TikTok Ads, and brand channels.",
    path: pagePath,
    creators: ugcCreators,
    locale,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    { name: locale === "tr" ? "UGC İçerik Üreticileri" : "UGC Creators", path: pagePath },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question:
        locale === "tr"
          ? "UGC videosu ile influencer paylaşımı arasındaki fark nedir?"
          : "What is the difference between UGC videos and influencer posts?",
      answer:
        locale === "tr"
          ? "UGC üreticisi markanın kendi sosyal medya hesaplarında ve reklam yöneticisinde (Meta/TikTok Ads) kullanması için yüksek dönüşümlü ürün videosu teslim eder; kendi profilinde yayınlamak zorunda değildir."
          : "UGC creators produce licensed product videos for the brand's own channels and paid ad accounts without requiring publication on the creator's feed.",
    },
  ]);

  const activeUgcCitySlugs = new Set(ugcCreators.map((c) => c.citySlug));
  const ugcCitiesToLink =
    activeUgcCitySlugs.size > 0
      ? INITIAL_CITIES.filter((city) => activeUgcCitySlugs.has(city.slug))
      : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <h1 className="text-3xl font-extrabold text-slate-900">
        {locale === "tr"
          ? "UGC İçerik Üreticileri ve Reklam Videosu Hizmetleri"
          : "UGC Content Creators & Ad Video Services"}
      </h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-600">
        {locale === "tr"
          ? "Markanızın kendi sosyal medya hesaplarında ve ücretli reklamlarında (Meta Ads, TikTok Ads) kullanabileceği doğal kullanıcı deneyimi videoları."
          : "Authentic user-generated product and ad creatives for your brand channels and paid social campaigns (Meta Ads, TikTok Ads)."}
      </p>

      {ugcCitiesToLink.length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-2 text-xs">
          {ugcCitiesToLink.map((city) => (
            <Link
              key={city.id}
              href={`${localizedPath(locale, "ugc")}/${city.slug}`}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:border-indigo-400"
            >
              {locale === "tr"
                ? `${city.nameTr} UGC Üreticileri`
                : `${city.nameEn} UGC Creators`}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {ugcCreators.map((c, index) => (
          <CreatorCard
            key={c.id}
            creator={c}
            locale={locale}
            priority={index < 3}
          />
        ))}
      </div>
    </div>
  );
}
