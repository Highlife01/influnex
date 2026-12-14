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
import type { CreatorSortOption } from "@/lib/data/marketplaceStore";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import { buildLiveDirectoryActivity } from "@/lib/seo/internalLinking";
import type { SupportedPlatform } from "@/lib/types/domain";
import { JsonLd } from "@/components/JsonLd";

const PAGE_SIZE = 24;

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
  const hasFacetOrSearch = Boolean(
    query.city ||
      query.category ||
      query.platform ||
      query.q ||
      query.ugc ||
      query.verified ||
      query.sort
  );
  const rawPage =
    typeof query.page === "string" ? parseInt(query.page, 10) : 1;
  const pageNumber =
    !hasFacetOrSearch && Number.isFinite(rawPage) && rawPage > 1
      ? rawPage
      : undefined;

  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? pageNumber
          ? `Influencer Keşfet — Sayfa ${pageNumber}`
          : "Influencer Keşfet — Instagram, TikTok, YouTube ve UGC Üreticileri"
        : pageNumber
          ? `Explore Creators — Page ${pageNumber}`
          : "Explore Influencers & UGC Content Creators",
    description:
      locale === "tr"
        ? "Kayıt olup profilini yayınlayan Instagram, TikTok, YouTube influencer'larını ve UGC içerik üreticilerini şehir, kategori ve bütçeye göre inceleyin."
        : "Browse Instagram, TikTok, YouTube influencers and UGC creators who published a real profile. Filter by city, category, and budget.",
    trPath: "/tr/influencer",
    enPath: "/en/creators",
    locale,
    pageNumber,
    indexable: !hasFacetOrSearch,
  });
}

export default async function InfluencerDiscoveryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const query = await searchParams;

  const citySlug = typeof query.city === "string" ? query.city : undefined;
  const categorySlug =
    typeof query.category === "string" ? query.category : undefined;
  const platform =
    typeof query.platform === "string"
      ? (query.platform.toUpperCase() as SupportedPlatform)
      : undefined;
  const queryText = typeof query.q === "string" ? query.q : undefined;
  const ugcOnly = query.ugc === "true";
  const verifiedOnly = query.verified === "true";
  const sortBy =
    typeof query.sort === "string"
      ? (query.sort as CreatorSortOption)
      : "RECOMMENDED";
  const rawPage =
    typeof query.page === "string" ? parseInt(query.page, 10) : 1;
  const currentPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const offset = (currentPage - 1) * PAGE_SIZE;

  const [{ items: creators, total }, allLiveRes] = await Promise.all([
    searchLiveCreators({
      citySlug,
      categorySlug,
      platform,
      queryText,
      ugcOnly,
      verifiedOnly,
      authenticOnly: true,
      sortBy,
      limit: PAGE_SIZE,
      offset,
    }),
    searchLiveCreators({
      limit: 1000,
      authenticOnly: true,
    }),
  ]);
  const activity = buildLiveDirectoryActivity(allLiveRes.items);
  const activeCityPills =
    activity.totalApprovedCreators > 0
      ? INITIAL_CITIES.filter(
          (city) => (activity.cityCounts.get(city.slug) ?? 0) > 0
        ).slice(0, 16)
      : FEATURED_CITIES;
  const activeCategoryPills =
    activity.totalApprovedCreators > 0
      ? INITIAL_CATEGORIES.filter(
          (cat) => (activity.categoryCounts.get(cat.slugTr) ?? 0) > 0
        ).slice(0, 14)
      : INITIAL_CATEGORIES.slice(0, 14);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (currentPage > totalPages) {
    notFound();
  }

  const basePagePath = locale === "tr" ? "/tr/influencer" : "/en/creators";
  const pageSuffix = currentPage > 1 ? `?page=${currentPage}` : "";

  const collectionJsonLd = buildCollectionPageJsonLd({
    title:
      locale === "tr"
        ? "Influencer ve UGC İçerik Üreticileri | InfluNex"
        : "Explore Influencers & UGC Content Creators | InfluNex",
    description:
      locale === "tr"
        ? "Kayıtlı ve yayındaki influencer profillerini şehir, kategori, platform ve bütçeye göre filtreleyin."
        : "Filter verified Instagram, TikTok, YouTube influencers and UGC creators by city, category, platform, and budget.",
    path: `${basePagePath}${pageSuffix}`,
    creators,
    locale,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "Influencer Keşfet" : "Explore Creators",
      path: locale === "tr" ? "/tr/influencer" : "/en/creators",
    },
  ]);

  const basePath = locale === "tr" ? "/tr/influencer" : "/en/creators";

  function buildPageHref(targetPage: number): string {
    const sp = new URLSearchParams();
    if (citySlug) sp.set("city", citySlug);
    if (categorySlug) sp.set("category", categorySlug);
    if (platform) sp.set("platform", platform);
    if (queryText) sp.set("q", queryText);
    if (ugcOnly) sp.set("ugc", "true");
    if (verifiedOnly) sp.set("verified", "true");
    if (sortBy !== "RECOMMENDED") sp.set("sort", sortBy);
    if (targetPage > 1) sp.set("page", String(targetPage));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {locale === "tr" ? "Influencer Keşfet" : "Explore Creators"}
        </span>
      </nav>

      <div className="mt-4">
        <h1 className="text-3xl font-extrabold text-slate-900">
          {locale === "tr"
            ? "Influencer ve UGC İçerik Üreticileri"
            : "Influencers & UGC Content Creators"}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          {locale === "tr"
            ? "Markanıza uygun içerik üreticilerini şehir, kategori, platform ve bütçeye göre kolayca filtreleyin."
            : "Easily filter verified creators by city, industry niche, social platform, and budget."}
        </p>
      </div>

      {/* Fast Server-Rendered Search & Sort Bar */}
      <form
        method="GET"
        action={basePath}
        className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:grid-cols-12"
      >
        <div className="sm:col-span-6">
          <label htmlFor="dir-q" className="sr-only">
            {locale === "tr"
              ? "İsim, şehir veya uzmanlık ara"
              : "Search by name, city, or niche"}
          </label>
          <input
            id="dir-q"
            name="q"
            type="search"
            defaultValue={queryText || ""}
            placeholder={
              locale === "tr"
                ? "İsim, şehir veya uzmanlık ara (Örn: Adana otomotiv, İstanbul moda, teknoloji)..."
                : "Search by name, city, or niche (e.g., Istanbul fashion, UGC, technology)..."
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
          />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="dir-sort" className="sr-only">
            {locale === "tr" ? "Sıralama" : "Sort order"}
          </label>
          <select
            id="dir-sort"
            name="sort"
            defaultValue={sortBy}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
          >
            <option value="RECOMMENDED">
              {locale === "tr"
                ? "Önerilen Sıralama (Kalite & ER)"
                : "Recommended (Quality & ER)"}
            </option>
            <option value="FOLLOWERS_DESC">
              {locale === "tr"
                ? "Takipçi Sayısı (Yüksekten Düşüğe)"
                : "Followers (High to Low)"}
            </option>
            <option value="PRICE_ASC">
              {locale === "tr"
                ? "Başlangıç Fiyatı (Düşükten Yükseğe)"
                : "Starting Price (Low to High)"}
            </option>
            <option value="PRICE_DESC">
              {locale === "tr"
                ? "Başlangıç Fiyatı (Yüksekten Düşüğe)"
                : "Starting Price (High to Low)"}
            </option>
            <option value="RATING_DESC">
              {locale === "tr"
                ? "Değerlendirme Puanı (En Yüksek)"
                : "Top Rated"}
            </option>
          </select>
        </div>
        <div className="flex gap-2 sm:col-span-3">
          <button
            type="submit"
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            {locale === "tr" ? `Filtrele (${total})` : `Filter (${total})`}
          </button>
          <Link
            href={basePath}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            {locale === "tr" ? "Sıfırla" : "Reset"}
          </Link>
        </div>
      </form>

      {/* Programmatic SEO Quick Filter Pills (Real HTML Anchor Links) */}
      <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">
            {locale === "tr" ? "Platformlar:" : "Platforms:"}
          </span>
          <Link
            href={basePath}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-indigo-400"
          >
            {locale === "tr" ? `Tümü (${total})` : `All (${total})`}
          </Link>
          {Object.entries(PLATFORM_LABELS).map(([key, val]) => (
            <Link
              key={key}
              href={`${basePath}/${val.slug}`}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-indigo-400"
            >
              {locale === "tr" ? val.nameTr : val.nameEn}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">
            {locale === "tr" ? "Aktif Şehirler (81 İl):" : "Active Cities:"}
          </span>
          {activeCityPills.map((city) => (
            <Link
              key={city.id}
              href={`${basePath}/${city.slug}`}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-indigo-400"
            >
              {locale === "tr" ? city.nameTr : city.nameEn}
            </Link>
          ))}
          <Link
            href={`${basePath}/turkiye`}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-bold text-indigo-800 hover:bg-indigo-100"
          >
            {locale === "tr"
              ? `Tüm 81 İl Rehberi (${INITIAL_CITIES.length} İl) →`
              : `Full 81-Province Directory (${INITIAL_CITIES.length}) →`}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">
            {locale === "tr" ? "Kategoriler:" : "Categories:"}
          </span>
          {activeCategoryPills.map((cat) => (
            <Link
              key={cat.id}
              href={`${basePath}/${locale === "tr" ? cat.slugTr : cat.slugEn}`}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-indigo-400"
            >
              {locale === "tr" ? cat.nameTr : cat.nameEn}
            </Link>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {creators.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => (
            <CreatorCard key={creator.id} creator={creator} locale={locale} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
          {locale === "tr"
            ? "Bu filtrede yayında gerçek profil yok. Liste yalnızca kayıt olup profilini yayınlayan üyeleri gösterir."
            : "No published profiles match this filter. The directory lists only members who published a real profile."}
        </div>
      )}

      {/* Clean SEO-Friendly Pagination Bar across all 1,000 profiles */}
      {totalPages > 1 ? (
        <nav
          aria-label={locale === "tr" ? "Sayfalama" : "Pagination"}
          className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs"
        >
          <span className="font-semibold text-slate-600">
            {locale === "tr" ? (
              <>
                Toplam <strong>{total.toLocaleString("tr-TR")}</strong>{" "}
                profilden{" "}
                <strong>
                  {offset + 1}–{Math.min(offset + PAGE_SIZE, total)}
                </strong>{" "}
                arası gösteriliyor (Sayfa {currentPage} / {totalPages})
              </>
            ) : (
              <>
                Showing{" "}
                <strong>
                  {offset + 1}–{Math.min(offset + PAGE_SIZE, total)}
                </strong>{" "}
                of <strong>{total.toLocaleString("en-US")}</strong> profiles
                (Page {currentPage} / {totalPages})
              </>
            )}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {currentPage > 1 ? (
              <Link
                href={buildPageHref(currentPage - 1)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
              >
                {locale === "tr" ? "← Önceki" : "← Previous"}
              </Link>
            ) : null}

            {Array.from({ length: Math.min(7, totalPages) }, (_, idx) => {
              const startPage = Math.max(
                1,
                Math.min(currentPage - 3, totalPages - 6)
              );
              const pageNum = startPage + idx;
              if (pageNum < 1 || pageNum > totalPages) return null;
              return (
                <Link
                  key={pageNum}
                  href={buildPageHref(pageNum)}
                  className={`rounded-lg px-3 py-1.5 font-bold ${
                    pageNum === currentPage
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {pageNum}
                </Link>
              );
            })}

            {currentPage < totalPages ? (
              <Link
                href={buildPageHref(currentPage + 1)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
              >
                {locale === "tr" ? "Sonraki →" : "Next →"}
              </Link>
            ) : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
