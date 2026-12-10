import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CreatorCard } from "@/components/CreatorCard";
import { JsonLd } from "@/components/JsonLd";
import { INITIAL_CITIES } from "@/lib/data/catalog";
import { searchLiveCreators } from "@/lib/data/liveStore";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildFaqJsonLd,
} from "@/lib/seo/jsonLd";
import { evaluateIndexQualityGate } from "@/lib/seo/qualityGate";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; city: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, city: citySlug } = await params;
  const locale = normalizeLocale(rawLocale);
  const city = INITIAL_CITIES.find((c) => c.slug === citySlug.toLowerCase());
  if (!city) {
    return { title: "Bulunamadı", robots: { index: false, follow: false } };
  }
  const { items } = await searchLiveCreators({
    citySlug: city.slug,
    ugcOnly: true,
    authenticOnly: true,
  });
  const desc =
    locale === "tr"
      ? `${city.nameTr}'daki UGC içerik üreticilerini keşfedin. E-ticaret ve marka reklamlarınız için kullanım haklarıyla teslim edilen UGC ürün videoları.`
      : `Discover verified UGC content creators in ${city.nameEn}. Browse usage-licensed product videos and high-converting ad creatives for Meta and TikTok campaigns.`;
  const ugcBase = localizedPath(locale, "ugc");
  const gate = evaluateIndexQualityGate({
    path: `${ugcBase}/${city.slug}`,
    approvedCreatorCount: items.length,
    activeServiceCount: items.length,
    uniqueDescriptionText: desc,
  });
  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? `${city.nameTr} UGC İçerik Üreticileri`
        : `${city.nameEn} UGC Content Creators`,
    description: desc,
    trPath: `/tr/ugc/${city.slug}`,
    enPath: `/en/ugc-creators/${city.slug}`,
    locale,
    indexable: gate.indexable,
  });
}

export default async function UgcCityPage({
  params,
}: {
  params: Promise<{ locale: string; city: string }>;
}) {
  const { locale: rawLocale, city: citySlug } = await params;
  const locale = normalizeLocale(rawLocale);
  const city = INITIAL_CITIES.find((c) => c.slug === citySlug.toLowerCase());
  if (!city) notFound();

  const { items: creators } = await searchLiveCreators({
    citySlug: city.slug,
    ugcOnly: true,
    authenticOnly: true,
  });
  const ugcBase = localizedPath(locale, "ugc");
  const pagePath = `${ugcBase}/${city.slug}`;
  const title =
    locale === "tr"
      ? `${city.nameTr} UGC İçerik Üreticileri`
      : `${city.nameEn} UGC Content Creators`;
  const description =
    locale === "tr"
      ? `${city.nameTr} merkezli UGC ürün ve reklam videosu üreticileri.`
      : `UGC product and ad video creators based in ${city.nameEn}.`;
  const collectionJsonLd = buildCollectionPageJsonLd({
    title,
    description,
    path: pagePath,
    creators,
    locale,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "UGC İçerik Üreticileri" : "UGC Creators",
      path: localizedPath(locale, "ugc"),
    },
    { name: locale === "tr" ? city.nameTr : city.nameEn, path: pagePath },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question:
        locale === "tr"
          ? `${city.nameTr} UGC içerik üreticileriyle nasıl çalışılır?`
          : `How to work with ${city.nameEn} UGC creators?`,
      answer:
        locale === "tr"
          ? `${city.nameTr} içindeki onaylı UGC üreticilerinin paketlerini seçebilir ya da ücretsiz brief yayınlayarak teklif toplayabilirsiniz. Üretici paket tutarının %85'ini alır.`
          : `Select a UGC package in ${city.nameEn} or publish a free campaign brief. Creators keep 85% upon delivery acceptance.`,
    },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <Link href={localizedPath(locale, "ugc")} className="hover:text-indigo-600">
          UGC
        </Link>{" "}
        / <span className="font-semibold text-slate-800">{locale === "tr" ? city.nameTr : city.nameEn}</span>
      </nav>

      <h1 className="mt-3 text-3xl font-extrabold text-slate-900">{title}</h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-600">{description}</p>
      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {creators.map((c) => (
          <CreatorCard key={c.id} creator={c} locale={locale} />
        ))}
      </div>
    </div>
  );
}
