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

const VALID_PLATFORMS: readonly SupportedPlatform[] = [
  "INSTAGRAM",
  "TIKTOK",
  "YOUTUBE",
  "UGC",
];

function parsePositiveInt(raw: string | string[] | undefined): number | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) && num > 0 ? num : undefined;
}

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
      query.minFollowers ||
      query.maxPriceTl ||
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
          : "Instagram, TikTok, YouTube ve UGC Influencer Keşfet"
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

  const citySlug =
    typeof query.city === "string" && query.city.trim()
      ? query.city.trim().toLowerCase()
      : undefined;
  const categorySlug =
    typeof query.category === "string" && query.category.trim()
      ? query.category.trim().toLowerCase()
      : undefined;
  const rawPlatform =
    typeof query.platform === "string"
      ? query.platform.trim().toUpperCase()
      : "";
  const platform = VALID_PLATFORMS.includes(rawPlatform as SupportedPlatform)
    ? (rawPlatform as SupportedPlatform)
    : undefined;
  const queryText =
    typeof query.q === "string" && query.q.trim() ? query.q.trim() : undefined;
  const ugcOnly = query.ugc === "true";
  const verifiedOnly = query.verified === "true";
  const minFollowersRaw = parsePositiveInt(query.minFollowers);
  const minFollowers =
    minFollowersRaw && minFollowersRaw <= 50_000_000
      ? minFollowersRaw
      : undefined;
  const maxPriceTlRaw = parsePositiveInt(query.maxPriceTl);
  const maxPriceTl =
    maxPriceTlRaw && maxPriceTlRaw <= 5_000_000 ? maxPriceTlRaw : undefined;
  const maxPriceMinorUnits =
    maxPriceTl !== undefined ? Math.round(maxPriceTl * 100) : undefined;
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
      minFollowers,
      maxPriceMinorUnits,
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
    if (minFollowers !== undefined) sp.set("minFollowers", String(minFollowers));
    if (maxPriceTl !== undefined) sp.set("maxPriceTl", String(maxPriceTl));
    if (sortBy !== "RECOMMENDED") sp.set("sort", sortBy);
    if (targetPage > 1) sp.set("page", String(targetPage));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const hasActiveFilters = Boolean(
    citySlug ||
      categorySlug ||
      platform ||
      queryText ||
      ugcOnly ||
      verifiedOnly ||
      minFollowers !== undefined ||
      maxPriceTl !== undefined ||
      sortBy !== "RECOMMENDED"
  );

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

      {/* Fast Server-Rendered Multi-Factor Search & Filter Bar */}
      <form
        method="GET"
        action={basePath}
        className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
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
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="dir-city" className="mb-1 block text-[11px] font-bold text-slate-600">
              {locale === "tr" ? "Şehir" : "City"}
            </label>
            <select
              id="dir-city"
              name="city"
              defaultValue={citySlug || ""}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">{locale === "tr" ? "Tüm Şehirler (81 İl)" : "All Cities"}</option>
              {INITIAL_CITIES.map((city) => (
                <option key={city.id} value={city.slug}>
                  {locale === "tr" ? city.nameTr : city.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-category" className="mb-1 block text-[11px] font-bold text-slate-600">
              {locale === "tr" ? "Kategori" : "Category"}
            </label>
            <select
              id="dir-category"
              name="category"
              defaultValue={categorySlug || ""}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">
                {locale === "tr"
                  ? `Tüm Kategoriler (${INITIAL_CATEGORIES.length})`
                  : "All Categories"}
              </option>
              {INITIAL_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.slugTr}>
                  {locale === "tr" ? cat.nameTr : cat.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-platform" className="mb-1 block text-[11px] font-bold text-slate-600">
              {locale === "tr" ? "Platform" : "Platform"}
            </label>
            <select
              id="dir-platform"
              name="platform"
              defaultValue={platform || ""}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">{locale === "tr" ? "Tüm Platformlar" : "All Platforms"}</option>
              {VALID_PLATFORMS.map((key) => (
                <option key={key} value={key}>
                  {locale === "tr"
                    ? PLATFORM_LABELS[key].nameTr
                    : PLATFORM_LABELS[key].nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-followers" className="mb-1 block text-[11px] font-bold text-slate-600">
              {locale === "tr" ? "Min. Takipçi" : "Min Followers"}
            </label>
            <select
              id="dir-followers"
              name="minFollowers"
              defaultValue={minFollowers ? String(minFollowers) : ""}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">{locale === "tr" ? "Fark Etmez" : "Any"}</option>
              <option value="1000">1.000+</option>
              <option value="5000">5.000+</option>
              <option value="10000">10.000+</option>
              <option value="25000">25.000+</option>
              <option value="50000">50.000+</option>
              <option value="100000">100.000+</option>
            </select>
          </div>

          <div>
            <label htmlFor="dir-price" className="mb-1 block text-[11px] font-bold text-slate-600">
              {locale === "tr" ? "Maks. Başlangıç Fiyatı" : "Max Starting Price"}
            </label>
            <select
              id="dir-price"
              name="maxPriceTl"
              defaultValue={maxPriceTl ? String(maxPriceTl) : ""}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">{locale === "tr" ? "Bütçe Sınırı Yok" : "No Cap"}</option>
              <option value="2500">{locale === "tr" ? "2.500 TL’ye kadar" : "Up to 2,500 TL"}</option>
              <option value="5000">{locale === "tr" ? "5.000 TL’ye kadar" : "Up to 5,000 TL"}</option>
              <option value="10000">{locale === "tr" ? "10.000 TL’ye kadar" : "Up to 10,000 TL"}</option>
              <option value="25000">{locale === "tr" ? "25.000 TL’ye kadar" : "Up to 25,000 TL"}</option>
              <option value="50000">{locale === "tr" ? "50.000 TL’ye kadar" : "Up to 50,000 TL"}</option>
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                name="verified"
                value="true"
                defaultChecked={verifiedOnly}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              {locale === "tr" ? "Sadece Doğrulanmış" : "Verified Only"}
            </label>
          </div>
        </div>

        {hasActiveFilters ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
            <span>
              {locale === "tr"
                ? `${total} eşleşen profil gösteriliyor.`
                : `Showing ${total} matching profiles.`}
            </span>
            <Link
              href={basePath}
              className="font-bold text-indigo-700 hover:underline"
            >
              {locale === "tr" ? "Tüm filtreleri temizle" : "Clear all filters"}
            </Link>
          </div>
        ) : null}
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
          {creators.map((creator, index) => (
            <CreatorCard
              key={creator.id}
              creator={creator}
              locale={locale}
              priority={index < 3}
            />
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
