import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CreatorCard } from "@/components/CreatorCard";
import {
  FEATURED_CITIES,
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  PLATFORM_LABELS,
} from "@/lib/data/catalog";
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
import type { SupportedPlatform } from "@/lib/types/domain";
import { JsonLd } from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string; subslug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug, subslug } = await params;
  const locale = normalizeLocale(rawLocale);
  const city = INITIAL_CITIES.find((c) => c.slug === slug.toLowerCase());
  const lowerSub = subslug.toLowerCase();
  const category = INITIAL_CATEGORIES.find(
    (c) => c.slugTr === lowerSub || c.slugEn === lowerSub
  );
  let platformKey: SupportedPlatform | undefined;
  let platformSlug: string | undefined;
  for (const [k, v] of Object.entries(PLATFORM_LABELS)) {
    if (v.slug === lowerSub) {
      platformKey = k as SupportedPlatform;
      platformSlug = v.slug;
    }
  }

  if (!city || (!category && !platformKey)) {
    return {
      title: "Sayfa Bulunamadı",
      robots: { index: false, follow: false },
    };
  }

  const { items } = await searchLiveCreators({
    citySlug: city.slug,
    categorySlug: category?.slugTr,
    platform: platformKey,
    authenticOnly: true,
  });

  const subNameTr = category
    ? category.nameTr
    : PLATFORM_LABELS[platformKey!].nameTr;
  const subNameEn = category
    ? category.nameEn
    : PLATFORM_LABELS[platformKey!].nameEn;
  const descriptionText =
    locale === "tr"
      ? `${city.nameTr} bölgesindeki ${subNameTr.toLowerCase()} yayıncılarını inceleyin. Paket fiyatını marka öder, yayıncı iş tamamlanınca bu bedelin %85'ini alır.`
      : `Explore verified ${subNameEn.toLowerCase()} creators in ${city.nameEn}. Brands pay the listed price and creators keep 85%.`;

  const trSub = category ? category.slugTr : platformSlug!;
  const enSub = category ? category.slugEn : platformSlug!;

  const gate = evaluateIndexQualityGate({
    path: `/tr/influencer/${city.slug}/${trSub}`,
    approvedCreatorCount: items.length,
    activeServiceCount: items.length,
    uniqueDescriptionText: descriptionText,
  });

  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? `${city.nameTr} ${subNameTr} Influencer ve İçerik Üreticileri`
        : `${city.nameEn} ${subNameEn} Influencers & Content Creators`,
    description: descriptionText,
    trPath: `/tr/influencer/${city.slug}/${trSub}`,
    enPath: `/en/creators/${city.slug}/${enSub}`,
    locale,
    indexable: gate.indexable,
  });
}

export default async function CityAndCategoryCombinationPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string; subslug: string }>;
}) {
  const { locale: rawLocale, slug, subslug } = await params;
  const locale = normalizeLocale(rawLocale);
  const basePath = localizedPath(locale, "creators");

  const city = INITIAL_CITIES.find((c) => c.slug === slug.toLowerCase());
  const category = INITIAL_CATEGORIES.find(
    (c) =>
      c.slugTr === subslug.toLowerCase() || c.slugEn === subslug.toLowerCase()
  );

  let platformKey: SupportedPlatform | undefined;
  for (const [k, v] of Object.entries(PLATFORM_LABELS)) {
    if (v.slug === subslug.toLowerCase()) {
      platformKey = k as SupportedPlatform;
    }
  }

  if (!city || (!category && !platformKey)) {
    notFound();
  }

  const subTitle = category
    ? locale === "tr"
      ? category.nameTr
      : category.nameEn
    : PLATFORM_LABELS[platformKey!].nameTr;

  const { items: creators } = await searchLiveCreators({
    citySlug: city.slug,
    categorySlug: category?.slugTr,
    platform: platformKey,
    authenticOnly: true,
  });

  const heading = `${city.nameTr} ${subTitle} Influencer ve İçerik Üreticileri`;
  const description = `${city.nameTr} ilinde ${subTitle.toLowerCase()} alanında içerik üreten onaylı influencer ve UGC profilleri. Tüm hizmet fiyatları ve veri doğrulama kaynakları şeffafça listelenmektedir.`;

  const pagePath = `${basePath}/${city.slug}/${subslug}`;
  const gate = evaluateIndexQualityGate({
    path: pagePath,
    approvedCreatorCount: creators.length,
    activeServiceCount: creators.length,
    uniqueDescriptionText: `${heading} - ${description}`,
  });

  const collectionJsonLd = buildCollectionPageJsonLd({
    title: heading,
    description,
    path: pagePath,
    creators,
    locale,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "Influencer Keşfet" : "Explore Creators",
      path: basePath,
    },
    { name: city.nameTr, path: `${basePath}/${city.slug}` },
    { name: subTitle, path: pagePath },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
          <Link href={`/${locale}`} className="hover:text-indigo-600">
            InfluNex
          </Link>{" "}
          /{" "}
          <Link href={basePath} className="hover:text-indigo-600">
            {locale === "tr" ? "Influencer Keşfet" : "Explore Creators"}
          </Link>{" "}
          /{" "}
          <Link
            href={`${basePath}/${city.slug}`}
            className="hover:text-indigo-600"
          >
            {city.nameTr}
          </Link>{" "}
          / <span className="font-semibold text-slate-800">{subTitle}</span>
        </nav>

        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
          {creators.length} Onaylı Profil
        </span>
      </div>

      <h1 className="mt-4 text-3xl font-extrabold text-slate-900">{heading}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
        {description}
      </p>

      {creators.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((c) => (
            <CreatorCard key={c.id} creator={c} locale={locale} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <h2 className="text-base font-bold text-slate-900">
            {city.nameTr} {subTitle} kategorisinde henüz 3 onaylı profil eşiğine
            ulaşılmadı
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Kalite kontrol kurallarımız gereği bu sayfa şu anda{" "}
            <code>noindex, follow</code> olarak işaretlenmiştir ve sahte veri
            üretilmez.
          </p>
        </div>
      )}

      {/* Related Internal Links: Other Categories in This City + Same Category Across Other Cities */}
      <div className="mt-10 space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {city.nameTr} İlindeki Diğer Kategoriler
          </h2>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {INITIAL_CATEGORIES.filter((c) => c.slugTr !== subslug).map(
              (otherCat) => (
                <Link
                  key={otherCat.id}
                  href={`${basePath}/${city.slug}/${otherCat.slugTr}`}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400"
                >
                  {city.nameTr} {otherCat.nameTr}
                </Link>
              )
            )}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Türkiye Geneli Diğer İllerde {subTitle} Influencer&apos;ları
            </h2>
            <Link
              href={`${basePath}/turkiye`}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              81 İl Rehberi →
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {FEATURED_CITIES.filter((c) => c.slug !== city.slug).map(
              (other) => (
                <Link
                  key={other.id}
                  href={`${basePath}/${other.slug}/${subslug}`}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400"
                >
                  {other.nameTr} {subTitle} Influencer&apos;ları
                </Link>
              )
            )}
          </div>
        </div>
      </div>

      {/* Programmatic FAQ JSON-LD & Accordion */}
      <JsonLd
        data={buildFaqJsonLd([
              {
                question: `${city.nameTr} ${subTitle} influencer iş birliği nasıl yapılır?`,
                answer: `${city.nameTr} ilindeki onaylı ${subTitle.toLowerCase()} içerik üreticilerinin paketlerini karşılaştırıp doğrudan sipariş oluşturabilir veya ücretsiz kampanya ilanı açabilirsiniz.`,
              },
              {
                question: `${city.nameTr} ${subTitle} reklam fiyatları ne kadar?`,
                answer: `Fiyatı yayıncı belirler. Marka bu paket bedelini öder, üzerine ek fatura gelmez. İş tamamlanınca yayıncı bedelin %85'ini alır.`,
              },
            ])}
      />
    </div>
  );
}
