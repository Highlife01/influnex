import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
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
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

const CATEGORY_SLUG = "marka-yuzu";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const query = await searchParams;
  const hasFilter = Boolean(query.city);

  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "Reklam Yüzü ve Marka Yüzü Adayları"
        : "Advertising Faces & Brand Spokespersons",
    description:
      locale === "tr"
        ? "Lansman, sezonluk kampanya ve uzun dönemli tanıtımlar için onaylı reklam yüzü adaylarını inceleyin. Marka gördüğü fiyatı öder, yetenek iş bitince %85 alır."
        : "Browse approved advertising faces and brand spokespersons for launches and seasonal campaigns. Brands pay the listed price and talent keeps 85%.",
    trPath: "/tr/reklam-yuzu",
    enPath: "/en/advertising-faces",
    locale,
    indexable: !hasFilter,
  });
}

export default async function AdvertisingFacePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const query = await searchParams;
  const selectedCity =
    typeof query.city === "string" && query.city.trim()
      ? query.city.trim().toLowerCase()
      : null;

  const { items } = await searchLiveCreators({
    categorySlug: CATEGORY_SLUG,
    limit: 1000,
    authenticOnly: true,
  });
  const filtered = selectedCity
    ? items.filter((creator) => creator.citySlug === selectedCity)
    : items;
  const pricedCount = items.filter(
    (creator) => creator.startingPriceMinorUnits > 0
  ).length;
  const activeCitySlugs = new Set(items.map((creator) => creator.citySlug));
  const activeCities = INITIAL_CITIES.filter((city) =>
    activeCitySlugs.has(city.slug)
  );

  const pagePath = localizedPath(locale, "advertisingFace");
  const signupHref = `${localizedPath(locale, "signup")}?role=CREATOR`;
  const brandHref = `${localizedPath(locale, "signup")}?role=ADVERTISER`;
  const categoryHref =
    locale === "tr"
      ? "/tr/influencer/marka-yuzu"
      : "/en/creators/brand-face";
  const modelCastHref = localizedPath(locale, "modelCast");

  const geoAnswer =
    locale === "tr"
      ? items.length > 0
        ? `InfluNex reklam yüzü bölümünde ${items.length} onaylı profil vardır. Paket fiyatı yayınlanmış profil: ${pricedCount}. Marka gördüğü fiyatı öder, reklam yüzü iş bitince bu bedelin %85'ini alır.`
        : "InfluNex reklam yüzü bölümü açıktır. Onaylı profil sayısı henüz sıfırdır; uydurma profil veya fiyat gösterilmez. Marka gördüğü fiyatı öder, yetenek iş bitince %85 alır."
      : items.length > 0
        ? `InfluNex lists ${items.length} approved advertising-face profiles. Profiles with a listed package price: ${pricedCount}. The brand pays the listed price and the talent keeps 85% when the job is completed.`
        : "The InfluNex advertising-face section is open. There are no approved profiles yet, and no invented profiles or prices are shown. The brand pays the listed price and talent keeps 85%.";

  const faqs = [
    {
      question:
        locale === "tr"
          ? "Reklam yüzü ile marka yüzü aynı bölümde mi?"
          : "Are advertising faces and brand faces in the same section?",
      answer:
        locale === "tr"
          ? "Evet. Lansman, sezonluk kampanya ve uzun dönemli tanıtım için reklam yüzü ve marka yüzü adayları bu bölümde listelenir."
          : "Yes. Advertising faces and brand spokespersons for launches, seasonal campaigns, and longer promotions are listed in this section.",
    },
    {
      question:
        locale === "tr"
          ? "Reklam yüzü olmak ücretli mi?"
          : "Does joining as an advertising face cost anything?",
      answer:
        locale === "tr"
          ? "Hayır. Profil ve listeleme ücretsizdir. Tamamlanan işte yetenek bedelin %85'ini alır."
          : "No. Profiles and listings are free. Talent keeps 85% of a completed job.",
    },
  ];

  const collectionJsonLd = buildCollectionPageJsonLd({
    title:
      locale === "tr"
        ? "Reklam Yüzü ve Marka Yüzü Adayları"
        : "Advertising Faces & Brand Spokespersons",
    description: geoAnswer,
    path: pagePath,
    creators: filtered,
    locale,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "Reklam Yüzü" : "Advertising Faces",
      path: pagePath,
    },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={buildFaqJsonLd(faqs)} />
      <JsonLd
        data={buildSpeakableWebPageJsonLd({
          name:
            locale === "tr"
              ? "Reklam Yüzü ve Marka Yüzü Adayları"
              : "Advertising Faces & Brand Spokespersons",
          description: geoAnswer,
          path: pagePath,
          locale,
          cssSelectors: ["h1", ".geo-summary", ".geo-answer"],
        })}
      />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {locale === "tr" ? "Reklam Yüzü" : "Advertising Faces"}
        </span>
      </nav>

      <section className="mt-4 rounded-3xl border border-indigo-200 bg-slate-950 p-7 text-white sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
          <Sparkles size={13} aria-hidden="true" />
          {locale === "tr" ? "Lansman • Sezon • Tanıtım" : "Launch • Season • Promotion"}
        </span>
        <h1 className="mt-4 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
          {locale === "tr"
            ? "Reklam Yüzü ve Marka Yüzü"
            : "Advertising Faces & Brand Spokespersons"}
        </h1>
        <p className="geo-summary mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {locale === "tr"
            ? "Markanızın lansman, sezonluk kampanya veya uzun dönemli tanıtımı için onaylı reklam yüzleriyle doğrudan çalışın. Kullanım süresi ve mecra iş başlamadan netleşir."
            : "Work directly with approved advertising faces for launches, seasonal campaigns, and longer promotions. Usage period and channels are agreed before work starts."}
        </p>
        <p className="geo-answer mt-3 max-w-2xl text-sm font-medium leading-relaxed text-emerald-100">
          {geoAnswer}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={signupHref}
            rel="nofollow"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400"
          >
            {locale === "tr" ? "Reklam Yüzü Profili Aç" : "Create an Advertising-Face Profile"}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link
            href={brandHref}
            rel="nofollow"
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
          >
            {locale === "tr" ? "Marka Olarak Talep Aç" : "Post a Brand Request"}
          </Link>
        </div>
      </section>

      {activeCities.length > 0 ? (
        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <span className="font-bold text-slate-700">
            {locale === "tr" ? "Şehir:" : "City:"}
          </span>
          <Link
            href={pagePath}
            className={`rounded-lg border px-3 py-1.5 font-semibold ${
              !selectedCity
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            {locale === "tr" ? `Tümü (${items.length})` : `All (${items.length})`}
          </Link>
          {activeCities.map((city) => (
            <Link
              key={city.id}
              href={`${pagePath}?city=${city.slug}`}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                selectedCity === city.slug
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              {locale === "tr" ? city.nameTr : city.nameEn}
            </Link>
          ))}
        </div>
      ) : null}

      {filtered.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((creator) => (
            <CreatorCard key={creator.id} creator={creator} locale={locale} />
          ))}
        </div>
      ) : (
        <section className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <h2 className="text-xl font-extrabold text-slate-900">
            {locale === "tr"
              ? "Bu bölümde ilk onaylı reklam yüzleri ekleniyor"
              : "The first approved advertising faces are joining this section"}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
            {locale === "tr"
              ? "InfluNex yalnızca gerçek ve onaylı üyeleri listeler. Reklam yüzü olarak ücretsiz profil açabilir veya marka olarak talep bırakabilirsiniz."
              : "InfluNex lists only real approved members. Join free as an advertising face, or leave a brand request."}
          </p>
        </section>
      )}

      <section className="mt-10 grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-white p-6 md:grid-cols-2">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 shrink-0 text-emerald-700" size={20} aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {locale === "tr" ? "Yazılı kullanım izni" : "Written usage rights"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {locale === "tr"
                ? "Çekim süresi, dijital veya açıkhava kullanımı ve münhasırlık iş başlamadan yazılır."
                : "Shoot length, digital or outdoor use, and exclusivity are written down before work starts."}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 shrink-0 text-indigo-700" size={20} aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {locale === "tr" ? "%85 net kazanç" : "85% net earnings"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {locale === "tr"
                ? "Üyelik ücretsizdir. Tamamlanan işte reklam yüzü bedelin %85'ini alır."
                : "Membership is free. The advertising face keeps 85% of a completed job."}
            </p>
          </div>
        </div>
      </section>

      <p className="mt-6 text-xs text-slate-500">
        <Link href={categoryHref} className="font-semibold text-indigo-700 hover:underline">
          {locale === "tr" ? "Kategori listesi" : "Category directory"}
        </Link>
        {" · "}
        <Link href={modelCastHref} className="font-semibold text-indigo-700 hover:underline">
          {locale === "tr" ? "Model ve cast" : "Models and cast"}
        </Link>
      </p>
    </div>
  );
}
