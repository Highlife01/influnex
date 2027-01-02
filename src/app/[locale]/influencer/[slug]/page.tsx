import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { CreatorCard } from "@/components/CreatorCard";
import { CreatorMediaKitBar } from "@/components/CreatorMediaKitBar";
import { OfferRequestCard } from "@/components/OfferRequestCard";
import { PortfolioVideoCard } from "@/components/PortfolioVideoCard";
import {
  FEATURED_CITIES,
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  PLATFORM_LABELS,
  SERVICE_TEMPLATES,
  TURKIYE_REGIONS,
} from "@/lib/data/catalog";
import {
  getLiveCreatorReviews,
  getLiveCreatorServices,
  resolveLiveDiscoverySlug,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import {
  getCategoryFloorPrices,
  getEffectiveCreatorFloor,
} from "@/lib/finance/categoryPricing";
import {
  calculateCommissionBreakdown,
  formatMinorUnits,
} from "@/lib/finance/commission";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { DICTIONARY, normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildCreatorPortfolioVideoObjectsJsonLd,
  buildCreatorProfileJsonLd,
  buildFaqJsonLd,
} from "@/lib/seo/jsonLd";
import { evaluateIndexQualityGate } from "@/lib/seo/qualityGate";
import {
  buildBilingualPageMetadata,
  getCategoryNameBySlug,
  SITE_BASE_URL,
} from "@/lib/seo/routeRegistry";
import {
  buildLiveDirectoryActivity,
  getLocalizedServiceSlug,
  resolveLocalizedCategorySlug,
} from "@/lib/seo/internalLinking";
import { JsonLd } from "@/components/JsonLd";
import {
  getPlatformContentActionLabel,
  normalizeCustomLinks,
  resolveCreatorSocialLinks,
} from "@/lib/social/creatorSocialLinks";
import { isDirectPortfolioVideoUrl } from "@/lib/social/portfolioUtils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const resolved = await resolveLiveDiscoverySlug(slug, locale);
  const basePath = localizedPath(locale, "creators");

  if (resolved.kind === "CREATOR_PROFILE") {
    const p = resolved.profile;
    return buildBilingualPageMetadata({
      title:
        locale === "tr"
          ? `${p.displayName} (@${p.username}) — ${p.cityNameTr} Influencer Profili`
          : `${p.displayName} (@${p.username}) — ${p.cityNameTr} Creator Profile`,
      description:
        locale === "tr"
          ? `${p.displayName} influencer profili: ${p.headlineTr}.${p.startingPriceMinorUnits > 0 ? ` Paket başlangıcı ${formatMinorUnits(p.startingPriceMinorUnits)}.` : ""} Marka paket fiyatını öder, yayıncı iş bitince %85'ini alır.`
          : `${p.displayName} creator profile: ${p.headlineEn}.${p.startingPriceMinorUnits > 0 ? ` Packages from ${formatMinorUnits(p.startingPriceMinorUnits)}.` : ""} The brand pays the package price and the creator keeps 85%.`,
      trPath: `/tr/influencer/${p.username}`,
      enPath: `/en/creators/${p.username}`,
      locale,
      ogType: "profile",
      imageUrl: `/og/creator/${encodeURIComponent(p.username)}`,
      indexable: p.qualityScore >= 70,
    });
  }

  if (resolved.kind === "CITY") {
    const c = resolved.city;
    const { items } = await searchLiveCreators({
      citySlug: c.slug,
      authenticOnly: true,
    });
    const gate = evaluateIndexQualityGate({
      path: `${basePath}/${c.slug}`,
      approvedCreatorCount: items.length,
      activeServiceCount: items.length,
      uniqueDescriptionText: c.descriptionTr + " " + c.descriptionEn,
    });
    return buildBilingualPageMetadata({
      title:
        locale === "tr"
          ? `${c.nameTr} Influencer ve İçerik Üreticileri`
          : `${c.nameEn} Influencers & Content Creators`,
      description:
        locale === "tr"
          ? `${c.nameTr}'daki influencer ve UGC içerik üreticilerini keşfedin. Instagram, TikTok ve YouTube reklam hizmetlerini karşılaştırın ve markanıza uygun iş birlikleri oluşturun.`
          : `Discover verified influencers and UGC creators in ${c.nameEn}. Compare Instagram, TikTok, and YouTube ad packages with transparent pricing.`,
      trPath: `/tr/influencer/${c.slug}`,
      enPath: `/en/creators/${c.slug}`,
      locale,
      indexable: gate.indexable,
    });
  }

  if (resolved.kind === "CATEGORY") {
    const cat = resolved.category;
    const { items } = await searchLiveCreators({
      categorySlug: cat.slugTr,
      authenticOnly: true,
    });
    const gate = evaluateIndexQualityGate({
      path: `${basePath}/${cat.slugTr}`,
      approvedCreatorCount: items.length,
      activeServiceCount: items.length,
      uniqueDescriptionText: cat.descriptionTr + " " + cat.seoDescriptionTr,
    });
    return buildBilingualPageMetadata({
      title:
        locale === "tr"
          ? cat.seoTitleTr.replace(" | InfluNex", "")
          : cat.seoTitleEn.replace(" | InfluNex", ""),
      description:
        locale === "tr" ? cat.seoDescriptionTr : cat.seoDescriptionEn,
      trPath: `/tr/influencer/${cat.slugTr}`,
      enPath: `/en/creators/${cat.slugEn}`,
      locale,
      indexable: gate.indexable,
    });
  }

  if (resolved.kind === "PLATFORM") {
    const label = PLATFORM_LABELS[resolved.platform];
    const { items } = await searchLiveCreators({
      platform: resolved.platform,
      authenticOnly: true,
    });
    const gate = evaluateIndexQualityGate({
      path: `${basePath}/${resolved.slug}`,
      approvedCreatorCount: items.length,
      activeServiceCount: items.length,
      uniqueDescriptionText: `${label.nameTr} platformunda onaylı influencer ve UGC içerik üreticileri listesi, şeffaf reklam fiyatları, teslimat süreleri ve doğrudan marka iş birliği seçenekleri.`,
    });
    return buildBilingualPageMetadata({
      title:
        locale === "tr"
          ? `${label.nameTr} Influencer ve İçerik Üreticileri`
          : `${label.nameEn} Influencers & Creators`,
      description:
        locale === "tr"
          ? `${label.nameTr} reklam iş birlikleri için doğrulanmış influencer profillerini, takipçi ve fiyat bilgilerini inceleyin. Marka paket bedelini öder, yayıncı %85 kazanır.`
          : `Browse verified ${label.nameEn} creators, audience analytics, and transparent package pricing where brands pay listed rates and creators keep 85%.`,
      trPath: `/tr/influencer/${resolved.slug}`,
      enPath: `/en/creators/${resolved.slug}`,
      locale,
      indexable: gate.indexable,
    });
  }

  if (resolved.kind === "COUNTRY") {
    return buildBilingualPageMetadata({
      title:
        locale === "tr"
          ? "Türkiye 81 İl Influencer ve UGC İçerik Üreticileri Rehberi"
          : "Türkiye 81 Provinces Influencer & UGC Creator Directory",
      description:
        locale === "tr"
          ? "Türkiye'nin 7 coğrafi bölgesi ve 81 ilindeki doğrulanmış Instagram, TikTok, YouTube influencer'larını ve UGC içerik üreticilerini şehir ve kategoriye göre keşfedin."
          : `Explore verified Instagram, TikTok, YouTube influencers and UGC creators across all 81 Turkish provinces and ${INITIAL_CATEGORIES.length} brand categories.`,
      trPath: "/tr/influencer/turkiye",
      enPath: "/en/creators/turkiye",
      locale,
    });
  }

  return {
    title: locale === "tr" ? "Bulunamadı" : "Not Found",
    robots: { index: false, follow: false },
  };
}

export default async function DynamicSlugPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = DICTIONARY[locale];
  const basePath = localizedPath(locale, "creators");
  const signupHref = localizedPath(locale, "signup");
  const dashboardHref = localizedPath(locale, "dashboard");
  const ugcBase = localizedPath(locale, "ugc");
  const servicesBase = localizedPath(locale, "services");
  const resolved = await resolveLiveDiscoverySlug(slug, locale);

  if (resolved.kind === "COUNTRY" && slug.trim().toLowerCase() === "turkey") {
    permanentRedirect(
      locale === "tr" ? "/tr/influencer/turkiye" : "/en/creators/turkiye"
    );
  }

  if (resolved.kind === "CREATOR_REDIRECT_301") {
    permanentRedirect(resolved.destinationPath);
  }

  if (resolved.kind === "NOT_FOUND") {
    notFound();
  }

  // CASE A: INDIVIDUAL CREATOR PROFILE PAGE (/tr/influencer/kullanici-adi)
  if (resolved.kind === "CREATOR_PROFILE") {
    const creator = resolved.profile;
    const [floorMap, services, reviews] = await Promise.all([
      (async () => {
        try {
          const db = getInfluNexAdminServices().firestore;
          return await getCategoryFloorPrices(db);
        } catch {
          return {} as Record<string, number>;
        }
      })(),
      getLiveCreatorServices(creator.id),
      getLiveCreatorReviews(creator.id),
    ]);
    const effectiveFloor = getEffectiveCreatorFloor(
      creator.categorySlugs,
      floorMap
    );
    const effectiveReviewCount = Math.max(
      creator.verifiedReviewCount,
      reviews.length
    );
    const effectiveAvgRating =
      reviews.length > 0
        ? Math.round(
            (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) *
              10
          ) / 10
        : creator.averageRating;
    const profileJsonLd = buildCreatorProfileJsonLd(creator, services, locale);
    const portfolioVideoJsonLd = buildCreatorPortfolioVideoObjectsJsonLd(
      creator,
      locale
    );
    const breadcrumbJsonLd = buildBreadcrumbJsonLd([
      { name: "InfluNex", path: `/${locale}` },
      {
        name: t.nav.explore,
        path: basePath,
      },
      {
        name: creator.cityNameTr,
        path: `${basePath}/${creator.citySlug}`,
      },
      {
        name: creator.displayName,
        path: `${basePath}/${creator.username}`,
      },
    ]);

    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <JsonLd data={profileJsonLd} />
        {portfolioVideoJsonLd ? <JsonLd data={portfolioVideoJsonLd} /> : null}
        <JsonLd data={breadcrumbJsonLd} />

        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 print:hidden">
          <Link href={`/${locale}`} className="hover:text-indigo-600">
            InfluNex
          </Link>{" "}
          /{" "}
          <Link href={basePath} className="hover:text-indigo-600">
            {t.nav.explore}
          </Link>{" "}
          /{" "}
          <Link
            href={`${basePath}/${creator.citySlug}`}
            className="hover:text-indigo-600"
          >
            {creator.cityNameTr}
          </Link>{" "}
          /{" "}
          <span className="font-semibold text-slate-800">
            {creator.displayName}
          </span>
        </nav>

        {/* Creator Profile Header Card */}
        <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="h-40 w-full bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 sm:h-52">
            {creator.coverUrl ? (
              <img
                src={creator.coverUrl}
                alt={`${creator.displayName} ${locale === "tr" ? "kapak görseli" : "cover banner"}`}
                width={1200}
                height={208}
                decoding="async"
                fetchPriority="high"
                className="h-full w-full object-cover opacity-85"
              />
            ) : null}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex items-start gap-4">
                <CreatorAvatar
                  src={creator.avatarUrl}
                  alt={creator.displayName}
                  displayName={creator.displayName}
                  width={96}
                  height={96}
                  priority
                  className="-mt-14 h-24 w-24 rounded-2xl border-4 border-white object-cover shadow-md"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                      {creator.displayName}
                    </h1>
                    {creator.isInfluencerLeader ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400 bg-gradient-to-r from-emerald-600 to-teal-700 px-3 py-0.5 text-xs font-extrabold text-white shadow-2xs">
                        👑 {locale === "tr" ? creator.leaderTitleTr || "Influencer Lideri" : creator.leaderTitleEn || "Influencer Leader"}
                      </span>
                    ) : null}
                    <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                      {locale === "tr"
                        ? "Onaylı Influencer Profili"
                        : "Verified Creator Profile"}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">
                    @{creator.username} • {creator.cityNameTr}, Türkiye
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {locale === "tr" ? creator.headlineTr : creator.headlineEn}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 print:hidden">
                {resolveCreatorSocialLinks(creator).map((social) => (
                  <a
                    key={social.platform}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition ${social.buttonClassName}`}
                  >
                    {social.label} ↗
                  </a>
                ))}
                <Link
                  href={`/${locale}/reklamveren/panel?creator=${encodeURIComponent(creator.username)}${services[0] ? `&serviceId=${encodeURIComponent(services[0].id)}&serviceTitle=${encodeURIComponent(services[0].titleTr)}&priceTl=${Math.round(services[0].priceMinorUnits / 100)}` : ""}`}
                  rel="nofollow"
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-indigo-700"
                >
                  {locale === "tr"
                    ? "İş Birliği & Brief Talebi Başlat"
                    : "Start Brief & Collaboration"}
                </Link>
                <Link
                  href={`${dashboardHref}?action=order&creator=${creator.username}`}
                  rel="nofollow"
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {locale === "tr"
                    ? "Sipariş Akışını İncele"
                    : "Inspect Order Flow"}
                </Link>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-slate-700">
              {locale === "tr" ? creator.bioTr : creator.bioEn}
            </p>

            {/* Key Metrics */}
            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500">
                  {locale === "tr" ? "Toplam Takipçi" : "Total Followers"}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-slate-900">
                  {creator.totalFollowers.toLocaleString(
                    locale === "tr" ? "tr-TR" : "en-US"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {locale === "tr" ? "Etkileşim Oranı" : "Engagement Rate"}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-emerald-700">
                  {creator.averageEngagementRate > 0
                    ? `%${creator.averageEngagementRate}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {locale === "tr" ? "Ort. Görüntülenme" : "Average Views"}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-slate-900">
                  {creator.averageViews > 0
                    ? creator.averageViews.toLocaleString(
                        locale === "tr" ? "tr-TR" : "en-US"
                      )
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {locale === "tr" ? "Ortalama Teslim" : "Avg. Delivery"}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-slate-900">
                  {creator.averageDeliveryDays > 0
                    ? `${creator.averageDeliveryDays} ${
                        locale === "tr" ? "İş Günü" : "Business Days"
                      }`
                    : "—"}
                </dd>
              </div>
            </dl>

            {(() => {
              const customLinks = normalizeCustomLinks(creator.customLinks);
              if (customLinks.length === 0) return null;
              return (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 print:hidden">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {locale === "tr"
                      ? "Öne Çıkan Bağlantılar"
                      : "Featured Links"}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {customLinks.map((item) => (
                      <a
                        key={item.id}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-2xs transition hover:border-indigo-400 hover:bg-indigo-50"
                      >
                        {item.label} ↗
                      </a>
                    ))}
                  </div>
                </div>
              );
            })()}

            <CreatorMediaKitBar
              profileUrl={`${SITE_BASE_URL}${basePath}/${creator.username}`}
              displayName={creator.displayName}
              locale={locale}
              cardPath={`/kart/${encodeURIComponent(creator.username)}`}
            />
          </div>
        </div>

        {/* Services & Transparent Pricing List */}
        <section className="mt-10">
          <h2 className="text-xl font-bold text-slate-900">
            {locale === "tr"
              ? "Hizmet Paketleri ve Fiyatlar"
              : "Service Packages & Pricing"}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {locale === "tr"
              ? "İhtiyacınıza uygun paketi seçerek iş birliği başlatabilirsiniz."
              : "Select a package matching your campaign brief to start collaborating."}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            {services.map((srv) => {
              const breakdown = calculateCommissionBreakdown(
                srv.priceMinorUnits,
                srv.currency
              );
              const isBelowFloor =
                effectiveFloor.minPriceMinorUnits > 0 &&
                srv.priceMinorUnits < effectiveFloor.minPriceMinorUnits;
              return (
                <div
                  key={srv.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="rounded-md bg-indigo-50 px-2.5 py-1 font-bold text-indigo-800">
                        {srv.platform} •{" "}
                        {srv.isUgcService
                          ? locale === "tr"
                            ? "UGC Kreatif"
                            : "UGC Creative"
                          : locale === "tr"
                            ? "Influencer Yayını"
                            : "Influencer Post"}
                      </span>
                      <span className="font-medium text-slate-500">
                        {locale === "tr"
                          ? `Teslim: ${srv.deliveryDays} Gün • ${srv.revisionCount} Revizyon Hakkı`
                          : `Delivery: ${srv.deliveryDays} Days • ${srv.revisionCount} Revisions`}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-slate-900">
                      {locale === "tr" ? srv.titleTr : srv.titleEn}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {locale === "tr" ? srv.descriptionTr : srv.descriptionEn}
                    </p>

                    <dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex justify-between py-1.5">
                        <dt className="text-slate-600">
                          {locale === "tr" ? "Paylaşım Şekli:" : "Deliverable Format:"}
                        </dt>
                        <dd className="font-semibold text-slate-900">
                          {srv.isUgcService
                            ? locale === "tr"
                              ? "Markaya Video Teslimi (UGC)"
                              : "Direct Video Delivery (UGC)"
                            : locale === "tr"
                              ? `${srv.platform} Hesabında Paylaşım`
                              : `Published on ${srv.platform}`}
                        </dd>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <dt className="text-slate-600">
                          {locale === "tr" ? "Kullanım Süresi:" : "Usage Window:"}
                        </dt>
                        <dd className="font-semibold text-slate-900">
                          {srv.usageDurationDays} {locale === "tr" ? "Gün" : "Days"}
                        </dd>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <dt className="text-slate-600">
                          {locale === "tr" ? "Reklam İzni:" : "Paid Ad Licensing:"}
                        </dt>
                        <dd className="font-semibold text-slate-900">
                          {srv.paidAdsReuseAllowed
                            ? locale === "tr"
                              ? "Sponsorlu Reklam İzni Dahil"
                              : "Paid Ads Usage Included"
                            : locale === "tr"
                              ? "Organik Paylaşım"
                              : "Organic Usage"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div>
                      <span className="block text-xs text-slate-500">
                        {locale === "tr" ? "Paket Fiyatı" : "Package Price"}
                      </span>
                      <strong className="text-lg font-extrabold text-slate-900">
                        {formatMinorUnits(breakdown.grossAmountMinorUnits)}
                      </strong>
                      {isBelowFloor ? (
                        <span className="mt-0.5 block text-[11px] font-semibold text-amber-700">
                          {locale === "tr"
                            ? `${effectiveFloor.categoryNameTr || "Kategori"} tabanı ${formatMinorUnits(effectiveFloor.minPriceMinorUnits)} • Özel teklifle değerlendirilir`
                            : `Category floor ${formatMinorUnits(effectiveFloor.minPriceMinorUnits)} • Reviewed via custom offer`}
                        </span>
                      ) : null}
                    </div>
                    {isBelowFloor ? (
                      <a
                        href="#ozel-teklif"
                        className="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        {locale === "tr"
                          ? "Özel Teklifle Başlat"
                          : "Send Custom Offer"}
                      </a>
                    ) : (
                      <Link
                        href={`/${locale}/reklamveren/panel?serviceId=${encodeURIComponent(srv.id)}&creator=${encodeURIComponent(creator.username)}&serviceTitle=${encodeURIComponent(srv.titleTr)}&priceTl=${Math.round(srv.priceMinorUnits / 100)}`}
                        rel="nofollow"
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        {locale === "tr" ? "İş Birliği Başlat" : "Start Order"}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <OfferRequestCard
          locale={locale}
          creatorId={creator.id}
          creatorDisplayName={creator.displayName}
          categoryOptions={INITIAL_CATEGORIES.map((c) => ({
            slugTr: c.slugTr,
            nameTr: c.nameTr,
          }))}
          defaultCategorySlug={
            creator.categorySlugs[0] || INITIAL_CATEGORIES[0]!.slugTr
          }
          platforms={
            creator.platforms.length > 0 ? creator.platforms : ["INSTAGRAM"]
          }
        />

        {/* Creator Portfolio & Recent Reels Showcase */}
        {creator.portfolio.length > 0 ? (
          <section className="mt-10">
            <h2 className="text-xl font-bold text-slate-900">
              {locale === "tr"
                ? "Portfolyo ve Öne Çıkan İçerik Örnekleri"
                : "Portfolio & Featured Content Samples"}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {locale === "tr"
                ? "İçerik üreticisinin yayınladığı örnek Reels ve marka iş birliği formatları."
                : "Sample Reels and brand collaboration deliverables published by this creator."}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {creator.portfolio.map((item) => {
                const isDirectVideo = isDirectPortfolioVideoUrl(item.contentUrl);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
                  >
                    {isDirectVideo && item.contentUrl ? (
                      <PortfolioVideoCard
                        src={item.contentUrl}
                        title={item.title}
                        poster={
                          item.thumbnailUrl.startsWith("https://")
                            ? item.thumbnailUrl
                            : undefined
                        }
                        locale={locale}
                      />
                    ) : (
                      <div className="h-44 w-full bg-slate-100">
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-700">
                          <span>
                            {item.platform} • {item.format}
                          </span>
                          {item.durationSeconds ? (
                            <span>
                              {item.durationSeconds}{" "}
                              {locale === "tr" ? "sn" : "sec"}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900">
                          {item.title}
                        </h3>
                      </div>
                      {item.contentUrl ? (
                        <a
                          href={item.contentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center text-xs font-bold text-indigo-600 hover:text-indigo-800"
                        >
                          {isDirectVideo
                            ? locale === "tr"
                              ? "Videoyu Yeni Sekmede Aç ↗"
                              : "Open Video in New Tab ↗"
                            : getPlatformContentActionLabel(item.platform, locale)}
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {reviews.length > 0 ? (
          <section className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-950">
                  {locale === "tr"
                    ? "Doğrulanmış Marka Değerlendirmeleri"
                    : "Verified Brand Reviews"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {locale === "tr"
                    ? "Yalnızca InfluNex üzerinden ödemesi ve teslimi tamamlanmış gerçek siparişlerden oluşur."
                    : "Submitted strictly by brands after completed escrow orders on InfluNex."}
                </p>
              </div>
              {effectiveAvgRating !== null && effectiveAvgRating > 0 ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-900">
                  <span>★ {effectiveAvgRating.toFixed(1)}</span>
                  <span className="text-amber-700">
                    ({effectiveReviewCount}{" "}
                    {locale === "tr" ? "değerlendirme" : "reviews"})
                  </span>
                </div>
              ) : null}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      {rev.brandName}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900">
                      {"★".repeat(Math.max(1, Math.min(5, Math.round(rev.rating))))}{" "}
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {rev.comment}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {locale === "tr" ? "Doğrulanmış Sipariş" : "Verified Order"} •{" "}
                      {rev.orderCode}
                    </span>
                    {rev.createdAt ? (
                      <time dateTime={rev.createdAt}>
                        {new Date(rev.createdAt).toLocaleDateString(
                          locale === "tr" ? "tr-TR" : "en-US"
                        )}
                      </time>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {/* Internal Linking: Human-Readable Category & City Names with Proper Spacing */}
        <section className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="text-sm font-bold text-slate-900">
            {locale === "tr"
              ? "İlgili Şehir ve Kategori Bağlantıları"
              : "Related City & Category Directory Links"}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Link
              href={`${basePath}/${creator.citySlug}`}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-indigo-700 hover:border-indigo-400"
            >
              {creator.cityNameTr}{" "}
              {locale === "tr" ? "Influencer'ları" : "Creators"}
            </Link>
            {creator.categorySlugs.map((catSlug) => {
              const catLabel = getCategoryNameBySlug(catSlug, locale);
              const localizedCatSlug = resolveLocalizedCategorySlug(
                catSlug,
                locale
              );
              return (
                <Link
                  key={catSlug}
                  href={`${basePath}/${localizedCatSlug}`}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400"
                >
                  {catLabel} {locale === "tr" ? "Influencer'ları" : "Creators"}
                </Link>
              );
            })}
            {creator.categorySlugs.map((catSlug) => {
              const catLabel = getCategoryNameBySlug(catSlug, locale);
              const localizedCatSlug = resolveLocalizedCategorySlug(
                catSlug,
                locale
              );
              return (
                <Link
                  key={`${creator.citySlug}-${catSlug}`}
                  href={`${basePath}/${creator.citySlug}/${localizedCatSlug}`}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400"
                >
                  {creator.cityNameTr} {catLabel}{" "}
                  {locale === "tr" ? "Influencer'ları" : "Creators"}
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // CASE B: PROGRAMMATIC LISTING PAGE (City, Category, Platform, or Country)
  let heading = "";
  let description = "";
  const initialRes = await searchLiveCreators({
    limit: 1000,
    authenticOnly: true,
  });
  const activity = buildLiveDirectoryActivity(initialRes.items);
  let creators = initialRes.items;
  let totalMatches = initialRes.total;

  if (resolved.kind === "CITY") {
    heading =
      locale === "tr"
        ? `${resolved.city.nameTr} Influencer ve UGC İçerik Üreticileri`
        : `${resolved.city.nameEn} Influencers & UGC Content Creators`;
    description =
      locale === "tr"
        ? resolved.city.descriptionTr
        : resolved.city.descriptionEn;
    const filtered = initialRes.items.filter(
      (c) => c.citySlug === resolved.city.slug
    );
    creators = filtered.slice(0, 24);
    totalMatches = filtered.length;
  } else if (resolved.kind === "CATEGORY") {
    const catName =
      locale === "tr" ? resolved.category.nameTr : resolved.category.nameEn;
    heading =
      locale === "tr"
        ? `${catName} Influencer ve İçerik Üreticileri`
        : `${catName} Influencers & Content Creators`;
    description =
      locale === "tr"
        ? resolved.category.descriptionTr
        : resolved.category.descriptionEn;
    const filtered = initialRes.items.filter((c) =>
      c.categorySlugs.includes(resolved.category.slugTr)
    );
    creators = filtered.slice(0, 24);
    totalMatches = filtered.length;
  } else if (resolved.kind === "PLATFORM") {
    const label = PLATFORM_LABELS[resolved.platform];
    const pName = locale === "tr" ? label.nameTr : label.nameEn;
    heading =
      locale === "tr"
        ? `${pName} Influencer ve İçerik Üreticileri`
        : `${pName} Influencers & Content Creators`;
    description =
      locale === "tr"
        ? `${pName} üzerinde markanız için gerçek etkileşimli sponsorlu içerik ve reklam iş birlikleri oluşturun.`
        : `Collaborate with verified ${pName} creators for authentic sponsored campaigns and high-converting video deliverables.`;
    const filtered = initialRes.items.filter(
      (c) =>
        c.primaryPlatform === resolved.platform ||
        c.platforms.includes(resolved.platform)
    );
    creators = filtered.slice(0, 24);
    totalMatches = filtered.length;
  } else if (resolved.kind === "COUNTRY") {
    heading =
      locale === "tr"
        ? "Türkiye 81 İl Influencer ve UGC İçerik Üreticileri Rehberi"
        : "Türkiye 81 Provinces Influencer & UGC Creator Directory";
    description =
      locale === "tr"
        ? `Türkiye'nin 7 coğrafi bölgesindeki 81 il ve ${INITIAL_CATEGORIES.length} uzmanlık kategorisinde doğrulanmış Instagram, TikTok, YouTube influencer'ları ve UGC içerik üreticileri.`
        : `Verified Instagram, TikTok, YouTube influencers and UGC creators across 81 Turkish provinces and ${INITIAL_CATEGORIES.length} industry categories.`;
    creators = initialRes.items.slice(0, 12);
    totalMatches = initialRes.total;
  }

  const pagePath = `${basePath}/${slug}`;

  const collectionJsonLd = buildCollectionPageJsonLd({
    title: heading,
    description,
    path: pagePath,
    creators,
    locale,
  });

  const programmaticFaqs =
    resolved.kind === "CITY"
      ? [
          {
            question:
              locale === "tr"
                ? `${resolved.city.nameTr} influencer ve UGC içerik üreticileriyle nasıl iş birliği yapılır?`
                : `How can brands collaborate with ${resolved.city.nameEn} creators?`,
            answer:
              locale === "tr"
                ? `${resolved.city.nameTr} (${resolved.city.regionTr} Bölgesi) sayfasındaki onaylı profilleri inceleyerek doğrudan hizmet paketi seçebilir veya ücretsiz kampanya ilanı açarak ${resolved.city.nameTr} merkezli içerik üreticilerinden teklif toplayabilirsiniz.`
                : `Browse verified creator profiles in ${resolved.city.nameEn}, order a service package directly, or publish a free campaign brief to collect proposals.`,
          },
          {
            question:
              locale === "tr"
                ? `${resolved.city.nameTr} influencer reklam fiyatları nasıl belirlenir?`
                : `How is creator pricing calculated in ${resolved.city.nameEn}?`,
            answer:
              locale === "tr"
                ? `${resolved.city.nameTr} ilindeki yayıncılar Reels, Story, TikTok, YouTube ve UGC paket fiyatını kendileri belirler. Marka bu fiyatı öder. İş tamamlanınca yayıncı bedelin %85'ini alır.`
                : `Creators in ${resolved.city.nameEn} set their own Reels, Story, TikTok, YouTube, and UGC prices. The brand pays that price. The creator keeps 85% when the job is done.`,
          },
        ]
      : resolved.kind === "CATEGORY"
        ? [
            {
              question:
                locale === "tr"
                  ? `Türkiye'de ${resolved.category.nameTr.toLowerCase()} kategorisinde hangi şehirlerde influencer bulunuyor?`
                  : `Which cities feature verified ${resolved.category.nameEn.toLowerCase()} creators?`,
              answer:
                locale === "tr"
                  ? `İstanbul, Adana, Ankara, İzmir, Antalya, Bursa, Mersin ve Gaziantep başta olmak üzere Türkiye'nin 81 ilinde ${resolved.category.nameTr.toLowerCase()} alanında içerik üreten doğrulanmış profiller yer almaktadır.`
                  : `Verified ${resolved.category.nameEn.toLowerCase()} creators operate across Istanbul, Ankara, Izmir, Adana, Antalya, Bursa, and all 81 provinces of Türkiye.`,
            },
            {
              question:
                locale === "tr"
                  ? `${resolved.category.nameTr} kampanyalarında sponsorlu reklam etiketi zorunlu mu?`
                  : `Are sponsorship disclosures required for ${resolved.category.nameEn} campaigns?`,
              answer:
                locale === "tr"
                  ? "Evet. InfluNex üzerindeki tüm sponsorlu iş birliklerinde Ticaret Bakanlığı Reklam Kurulu düzenlemelerine uygun #reklam veya #işbirliği bildirimi zorunludur."
                  : "Yes. All sponsored collaborations on InfluNex require transparent advertising disclosure compliance.",
            },
          ]
        : [
            {
              question:
                locale === "tr"
                  ? "InfluNex üyelik veya listeleme ücreti alıyor mu?"
                  : "Does InfluNex charge membership or listing fees?",
              answer:
                locale === "tr"
                  ? "Hayır. Yayıncı ve reklamveren ücretsiz katılır. Yayıncı belirlediği paket bedelinin %85'ini alır. Reklamveren gördüğü fiyatın üstüne ek ücret ödemez."
                  : "No. Creators and brands join for free. Creators keep 85% of the package they set. Brands pay the listed price with nothing added on top.",
            },
          ];

  const faqJsonLd = buildFaqJsonLd(programmaticFaqs);

  const activePlatformsForCity =
    resolved.kind === "CITY"
      ? Object.entries(PLATFORM_LABELS).filter(([k, v]) =>
          v.slug === "ugc"
            ? (activity.cityUgcCounts.get(resolved.city.slug) ?? 0) > 0
            : (activity.cityPlatformCounts.get(
                `${resolved.city.slug}::${k}`
              ) ?? 0) > 0
        )
      : [];
  const activeCategoriesForCity =
    resolved.kind === "CITY"
      ? INITIAL_CATEGORIES.filter(
          (cat) =>
            (activity.cityCategoryCounts.get(
              `${resolved.city.slug}::${cat.slugTr}`
            ) ?? 0) > 0
        )
      : [];
  const activeSiblingCities =
    resolved.kind === "CITY"
      ? INITIAL_CITIES.filter(
          (c) =>
            c.slug !== resolved.city.slug &&
            (activity.cityCounts.get(c.slug) ?? 0) > 0 &&
            (c.regionTr === resolved.city.regionTr ||
              FEATURED_CITIES.some((f) => f.slug === c.slug))
        ).slice(0, 24)
      : [];
  const activeCitiesForCategory =
    resolved.kind === "CATEGORY"
      ? INITIAL_CITIES.filter(
          (city) =>
            (activity.cityCategoryCounts.get(
              `${city.slug}::${resolved.category.slugTr}`
            ) ?? 0) > 0
        )
      : [];
  const activeCategoriesWorldwide =
    activity.totalApprovedCreators > 0
      ? INITIAL_CATEGORIES.filter(
          (cat) => (activity.categoryCounts.get(cat.slugTr) ?? 0) > 0
        )
      : INITIAL_CATEGORIES;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={faqJsonLd} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 print:hidden">
          <Link href={`/${locale}`} className="hover:text-indigo-600">
            InfluNex
          </Link>{" "}
          /{" "}
          <Link href={basePath} className="hover:text-indigo-600">
            {t.nav.explore}
          </Link>{" "}
          /{" "}
          {resolved.kind === "CITY" ? (
            <>
              <Link
                href={`${basePath}/turkiye`}
                className="hover:text-indigo-600"
              >
                {locale === "tr" ? "Türkiye (81 İl)" : "Türkiye (81 Provinces)"}
              </Link>{" "}
              /{" "}
            </>
          ) : null}
          <span className="font-semibold text-slate-800">{heading}</span>
        </nav>

        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
          {totalMatches.toLocaleString(locale === "tr" ? "tr-TR" : "en-US")}{" "}
          {locale === "tr" ? "Onaylı Profil" : "Verified Profiles"}
        </span>
      </div>

      <h1 className="mt-4 text-3xl font-extrabold text-slate-900">{heading}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
        {description}
      </p>

      {/* CITY QUICK FILTER PILLS: Platforms & Active Categories in This City */}
      {resolved.kind === "CITY" &&
      (activePlatformsForCity.length > 0 ||
        activeCategoriesForCity.length > 0) ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          {activePlatformsForCity.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-800">
                {locale === "tr" ? resolved.city.nameTr : resolved.city.nameEn}{" "}
                {locale === "tr" ? "Platformlar:" : "Platforms:"}
              </span>
              {activePlatformsForCity.map(([k, v]) => (
                <Link
                  key={k}
                  href={
                    v.slug === "ugc"
                      ? `${ugcBase}/${resolved.city.slug}`
                      : `${basePath}/${resolved.city.slug}/${v.slug}`
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-indigo-700 hover:border-indigo-400"
                >
                  {locale === "tr" ? resolved.city.nameTr : resolved.city.nameEn}{" "}
                  {locale === "tr" ? v.nameTr : v.nameEn}
                </Link>
              ))}
            </div>
          ) : null}
          {activeCategoriesForCity.length > 0 ? (
            <div
              className={`${activePlatformsForCity.length > 0 ? "mt-3" : ""} flex flex-wrap items-center gap-2 text-xs`}
            >
              <span className="font-bold text-slate-800">
                {locale === "tr" ? resolved.city.nameTr : resolved.city.nameEn}{" "}
                {locale === "tr" ? "Sektörler:" : "Categories:"}
              </span>
              {activeCategoriesForCity.slice(0, 12).map((cat) => (
                <Link
                  key={cat.id}
                  href={`${basePath}/${resolved.city.slug}/${locale === "tr" ? cat.slugTr : cat.slugEn}`}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                >
                  {locale === "tr" ? resolved.city.nameTr : resolved.city.nameEn}{" "}
                  {locale === "tr" ? cat.nameTr : cat.nameEn}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TURKIYE 81 PROVINCES x 7 GEOGRAPHICAL REGIONS HUB */}
      {resolved.kind === "COUNTRY" ? (
        <section className="mt-8 space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <span className="text-xs text-slate-500">
                {locale === "tr" ? "Kapsanan İl Sayısı" : "Covered Provinces"}
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {locale === "tr" ? "81 İl" : "81 Provinces"}
              </p>
              <span className="text-xs text-emerald-700">
                01 Adana – 81 Düzce
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <span className="text-xs text-slate-500">
                {locale === "tr" ? "Coğrafi Bölge" : "Regions"}
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {locale === "tr" ? "7 Bölge" : "7 Regions"}
              </p>
              <span className="text-xs text-indigo-700">
                {locale === "tr" ? "Tüm Türkiye Kapsamı" : "Nationwide Coverage"}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <span className="text-xs text-slate-500">
                {locale === "tr" ? "Sektörel Kategori" : "Categories"}
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {locale === "tr" ? "25 Kategori" : "25 Categories"}
              </p>
              <span className="text-xs text-slate-600">
                {locale === "tr"
                  ? "81 × 25 = 2.025 İl/Sektör Ağı"
                  : "81 × 25 City/Niche Matrix"}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <span className="text-xs text-slate-500">
                {locale === "tr" ? "Onaylı Üretici" : "Verified Creators"}
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {totalMatches.toLocaleString(locale === "tr" ? "tr-TR" : "en-US")}+
              </p>
              <span className="text-xs text-slate-600">
                Instagram, TikTok, YouTube & UGC
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {TURKIYE_REGIONS.map((region) => {
              const regionCities = [...INITIAL_CITIES]
                .filter((c) => c.regionTr === region)
                .sort((a, b) => a.plateCode - b.plateCode);
              return (
                <div
                  key={region}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      {region}{" "}
                      {locale === "tr"
                        ? "Bölgesi Influencer'ları"
                        : "Region Creators"}
                    </h2>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                      {regionCities.length}{" "}
                      {locale === "tr" ? "İl" : "Provinces"}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {regionCities.map((city) => {
                      const count = activity.cityCounts.get(city.slug) ?? 0;
                      const plateLabel = String(city.plateCode).padStart(2, "0");
                      if (count > 0) {
                        return (
                          <Link
                            key={city.id}
                            href={`${basePath}/${city.slug}`}
                            className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 font-semibold text-indigo-900 hover:border-indigo-400 hover:bg-indigo-100"
                          >
                            <span className="font-mono text-[11px] text-indigo-500">
                              {plateLabel}
                            </span>{" "}
                            {locale === "tr" ? city.nameTr : city.nameEn}{" "}
                            <span className="text-[11px] font-bold text-indigo-700">
                              ({count})
                            </span>
                          </Link>
                        );
                      }
                      return (
                        <span
                          key={city.id}
                          className="rounded-lg border border-slate-200/70 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-500"
                        >
                          <span className="font-mono text-[11px] text-slate-400">
                            {plateLabel}
                          </span>{" "}
                          {locale === "tr" ? city.nameTr : city.nameEn}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {creators.length > 0 ? (
        <div className="mt-8">
          {resolved.kind === "COUNTRY" ? (
            <h2 className="mb-4 text-xl font-bold text-slate-900">
              {locale === "tr"
                ? "Türkiye Geneli Öne Çıkan İçerik Üreticileri"
                : "Featured Creators Across Türkiye"}
            </h2>
          ) : null}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {creators.map((creator, index) => (
              <CreatorCard
                key={creator.id}
                creator={creator}
                locale={locale}
                priority={index < 3}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <h2 className="text-lg font-bold text-slate-900">
            {locale === "tr"
              ? "Bu kategoride/şehirde henüz yeterli onaylı profil bulunmuyor"
              : "No verified creator profiles in this filter yet"}
          </h2>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              href={localizedPath(locale, "campaigns")}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
            >
              {locale === "tr" ? "Kampanyaları İncele" : "Browse Campaigns"}
            </Link>
            <Link
              href={`${signupHref}?role=CREATOR`}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800"
            >
              {locale === "tr" ? "Ücretsiz Üretici Kaydı" : "Join Free as Creator"}
            </Link>
          </div>
        </div>
      )}

      {/* Programmatic Internal Linking Matrix: All 25 Categories, Neighboring Cities & All 81 Provinces */}
      <section className="mt-12 space-y-6 rounded-2xl border border-slate-200 bg-slate-50 p-6">
        {resolved.kind === "CITY" ? (
          <>
            {activeCategoriesForCity.length > 0 ? (
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {locale === "tr"
                    ? `${resolved.city.nameTr} İlinde Aktif Sektör Sayfaları`
                    : `Active Industry Categories in ${resolved.city.nameEn}`}
                </h2>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {activeCategoriesForCity.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`${basePath}/${resolved.city.slug}/${locale === "tr" ? cat.slugTr : cat.slugEn}`}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                    >
                      {locale === "tr"
                        ? resolved.city.nameTr
                        : resolved.city.nameEn}{" "}
                      {locale === "tr" ? cat.nameTr : cat.nameEn}{" "}
                      {locale === "tr" ? "Influencer'ları" : "Creators"}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <div
              className={
                activeCategoriesForCity.length > 0
                  ? "border-t border-slate-200 pt-5"
                  : ""
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {locale === "tr"
                    ? `${resolved.city.regionTr} Bölgesi ve Türkiye Geneli Aktif İller`
                    : `${resolved.city.regionTr} Region & Active Cities`}
                </h3>
                <Link
                  href={`${basePath}/turkiye`}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  {locale === "tr"
                    ? "Tüm 81 İli Görüntüle →"
                    : "View All 81 Provinces →"}
                </Link>
              </div>
              {activeSiblingCities.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {activeSiblingCities.map((city) => (
                    <Link
                      key={city.id}
                      href={`${basePath}/${city.slug}`}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400"
                    >
                      {locale === "tr" ? city.nameTr : city.nameEn}{" "}
                      {locale === "tr" ? "Influencer'ları" : "Creators"}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </>
        ) : resolved.kind === "CATEGORY" ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {locale === "tr"
                  ? `${resolved.category.nameTr} Influencer'ı Bulunan İller`
                  : `Cities with Verified ${resolved.category.nameEn} Creators`}
              </h2>
              <Link
                href={`${basePath}/turkiye`}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                {locale === "tr"
                  ? "Türkiye 81 İl Rehberi →"
                  : "Türkiye 81 Provinces Directory →"}
              </Link>
            </div>
            {activeCitiesForCategory.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {activeCitiesForCategory.map((city) => (
                  <Link
                    key={city.id}
                    href={`${basePath}/${city.slug}/${locale === "tr" ? resolved.category.slugTr : resolved.category.slugEn}`}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                  >
                    {locale === "tr" ? city.nameTr : city.nameEn}{" "}
                    {locale === "tr"
                      ? resolved.category.nameTr
                      : resolved.category.nameEn}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-600">
                {locale === "tr"
                  ? "Bu kategoride illere göre içerik üreticisi kayıt oldukça şehir sayfaları otomatik listelenir."
                  : "City pages appear automatically as creators register in this niche."}
              </p>
            )}
          </>
        ) : (
          <>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {locale === "tr"
                  ? "Aktif Kategoriler ve 12 Hizmet Formatı"
                  : "Active Categories & 12 Service Formats"}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {activeCategoriesWorldwide.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`${basePath}/${locale === "tr" ? cat.slugTr : cat.slugEn}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-400"
                  >
                    {locale === "tr" ? cat.nameTr : cat.nameEn}{" "}
                    {locale === "tr" ? "Influencer'ları" : "Creators"}
                  </Link>
                ))}
                {SERVICE_TEMPLATES.map((srv) => (
                  <Link
                    key={srv.slug}
                    href={`${servicesBase}/${getLocalizedServiceSlug(srv, locale)}`}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-900 hover:border-indigo-400"
                  >
                    {locale === "tr" ? srv.nameTr : srv.nameEn}
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Localized Programmatic FAQ Accordion */}
      <section className="mt-10">
        <h2 className="text-lg font-bold text-slate-900">
          {locale === "tr" ? "Sık Sorulan Sorular" : "Frequently Asked Questions"}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {programmaticFaqs.map((faq) => (
            <div
              key={faq.question}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="text-sm font-bold text-slate-900">
                {faq.question}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
