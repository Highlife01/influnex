import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Globe,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Video,
} from "lucide-react";
import { AiNaturalLanguageSearchBox } from "@/components/AiNaturalLanguageSearchBox";
import { BrandIntroOverlay } from "@/components/BrandIntroOverlay";
import { CommissionCalculatorWidget } from "@/components/CommissionCalculatorWidget";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { CreatorCard } from "@/components/CreatorCard";
import { JsonLd } from "@/components/JsonLd";
import {
  CAMPAIGN_PACKS,
  campaignPackHref,
  campaignPackTotalTl,
} from "@/lib/campaigns/campaignPacks";
import { SITE_CONTACT } from "@/lib/config/contact";
import {
  FEATURED_CITIES,
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  PLATFORM_LABELS,
  SERVICE_TEMPLATES,
} from "@/lib/data/catalog";
import {
  getLiveOpenCampaigns,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import {
  calculateCommissionBreakdown,
  formatMinorUnits,
} from "@/lib/finance/commission";
import { DICTIONARY, normalizeLocale } from "@/lib/i18n/dictionary";
import {
  categoryPath,
  localizedPath,
  servicePath,
} from "@/lib/i18n/paths";
import {
  buildLiveDirectoryActivity,
  getLocalizedServiceSlug,
} from "@/lib/seo/internalLinking";
import {
  buildFaqJsonLd,
  buildOrganizationAndWebsiteJsonLd,
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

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
        ? "Influencer ve UGC İçerik Üretici Pazaryeri"
        : "Global Influencer & UGC Creator Marketplace",
    description:
      locale === "tr"
        ? "Markanız için doğru Instagram, TikTok, YouTube influencer'ını ve UGC içerik üreticisini bulun. Ücretsiz katılın, kolayca iş birliği yapın."
        : "Find Instagram, TikTok, YouTube influencers and UGC creators. Creators keep 85% of each job. Brands pay the listed price, with nothing added on top.",
    trPath: "/tr",
    enPath: "/en",
    locale,
  });
}

const HOME_FAQS = {
  tr: [
    {
      question: "InfluNex nedir ve nasıl çalışır?",
      answer:
        "InfluNex, markalarla influencer ve UGC içerik üreticilerini bir araya getiren bir iş birliği platformudur. Profilleri ve paket fiyatlarını inceleyebilir, ücretsiz kampanya ilanı açabilir ve güvenli iş birliği başlatabilirsiniz.",
    },
    {
      question: "Üyelik ücretli mi? Kazanç nasıl paylaşılır?",
      answer:
        "Üyelik ve ilan açmak ücretsizdir. Yayıncı paket fiyatını kendisi belirler ve iş tamamlanınca bu bedelin %85'ini alır. Reklamveren ekranda gördüğü fiyatı öder; üzerine üyelik, ilan veya ek fatura eklenmez.",
    },
    {
      question: "Ödemeler nasıl güvenceye alınıyor?",
      answer:
        "İş birliği başladığında içerik kapsamı, teslim süresi ve ücret sabitlenir. Marka ödemeyi yaptığında tutar güvenceye alınır; içerik hazırlanıp onaylandıktan sonra üreticiye aktarılır.",
    },
    {
      question: "UGC içerik üreticisi ile influencer arasındaki fark nedir?",
      answer:
        "Influencer, hazırladığı içeriği kendi sosyal medya hesabında takipçileriyle paylaşır. UGC içerik üreticisi ise videoyu kendi hesabında paylaşmak zorunda olmadan doğrudan markanın kendi reklamlarında ve sayfasında kullanması için üretir.",
    },
    {
      question: "InfluNex hangi şirketin kuruluşudur?",
      answer:
        "InfluNex, 28 Mart 2016'da kurulan Peteks Moda Tasarım Tekstil İnşaat Sanayi ve Ticaret Ltd. Şti. (Yüreğir Vergi Dairesi, VKN: 7290579568, Adana) kuruluşudur.",
    },
  ],
  en: [
    {
      question: "What is InfluNex and how does it work?",
      answer:
        "InfluNex connects brands with verified influencers and UGC content creators. You can compare profiles and service packages, post a campaign brief for free, and collaborate securely.",
    },
    {
      question: "Is membership free? Who gets paid what?",
      answer:
        "Membership and campaign posting are free. Creators set their package price and keep 85% when the job is done. Brands pay the price they see, with no extra invoice on top.",
    },
    {
      question: "How are payments and deliverables protected?",
      answer:
        "Every order locks the agreed deliverables, timeline, and price upfront so both brands and creators collaborate with full peace of mind.",
    },
    {
      question: "What is the difference between a UGC creator and an influencer?",
      answer:
        "Influencers publish content on their own social media accounts. UGC creators produce videos for the brand to use on the brand's own channels and ads.",
    },
    {
      question: "Which company operates InfluNex?",
      answer:
        "InfluNex is operated by Peteks Moda Tasarım Tekstil İnşaat Sanayi ve Ticaret Ltd. Şti., established in March 2016 in Adana, Türkiye (Yüreğir Tax Office, VKN: 7290579568).",
    },
  ],
};

const PRIMARY_PACK_IDS = new Set(["ugc-3", "launch-5", "pack-10"]);

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = DICTIONARY[locale];
  const isTr = locale === "tr";

  const [allLiveRes, openCampaigns] = await Promise.all([
    searchLiveCreators({
      sortBy: "RECOMMENDED",
      limit: 1000,
      authenticOnly: true,
    }),
    getLiveOpenCampaigns({
      includeSeedFallback: false,
    }),
  ]);
  const featuredCreators = allLiveRes.items.slice(0, 6);
  const totalCreatorsCount = allLiveRes.total;
  const activity = buildLiveDirectoryActivity(allLiveRes.items);
  const activeHomeCategories =
    activity.totalApprovedCreators > 0
      ? INITIAL_CATEGORIES.filter(
          (cat) => (activity.categoryCounts.get(cat.slugTr) ?? 0) > 0
        ).slice(0, 12)
      : INITIAL_CATEGORIES.slice(0, 12);
  const activeHomeCities =
    activity.totalApprovedCreators > 0
      ? INITIAL_CITIES.filter(
          (city) => (activity.cityCounts.get(city.slug) ?? 0) > 0
        ).slice(0, 12)
      : FEATURED_CITIES;
  const spotlight =
    featuredCreators.find((creator) => creator.isInfluencerLeader) ??
    featuredCreators[0];

  const primaryPacks = CAMPAIGN_PACKS.filter((p) => PRIMARY_PACK_IDS.has(p.id));
  const extraPacks = CAMPAIGN_PACKS.filter((p) => !PRIMARY_PACK_IDS.has(p.id));

  const orgJsonLd = buildOrganizationAndWebsiteJsonLd(locale);
  const faqJsonLd = buildFaqJsonLd(HOME_FAQS[locale]);
  const speakableHomeJsonLd = buildSpeakableWebPageJsonLd({
    name: isTr
      ? "InfluNex — Influencer ve UGC İçerik Üretici Pazaryeri"
      : "InfluNex — Influencer & UGC Creator Marketplace",
    description: isTr
      ? "Markanız için doğru Instagram, TikTok, YouTube influencer'ını ve UGC içerik üreticisini bulun. Yayıncı %85 kazanır, marka gördüğü fiyatı öder."
      : "Find Instagram, TikTok, YouTube influencers and UGC creators. Creators keep 85% and brands pay only the listed price.",
    path: `/${locale}`,
    locale,
    cssSelectors: ["h1", ".geo-summary", ".geo-answer"],
  });

  const exploreHref = localizedPath(locale, "creators");
  const campaignsHref = localizedPath(locale, "campaigns");
  const ugcHref = localizedPath(locale, "ugc");
  const modelCastHref = localizedPath(locale, "modelCast");
  const advertisingFaceHref = localizedPath(locale, "advertisingFace");
  const signupHref = localizedPath(locale, "signup");
  const howItWorksHref = localizedPath(locale, "howItWorks");
  const compareHref = localizedPath(locale, "compare");
  const pricingHref = localizedPath(locale, "pricing");

  return (
    <div className="bg-white text-slate-900">
      <JsonLd data={orgJsonLd} />
      <JsonLd data={faqJsonLd} />
      <JsonLd data={speakableHomeJsonLd} />

      {/* 1. CLEAN HERO */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/60 via-white to-white py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-900">
                  <Sparkles size={13} className="text-indigo-700" aria-hidden="true" />
                  {isTr
                    ? "Ücretsiz Üyelik • %85 Üretici Kazancı"
                    : "Free Membership • 85% Creator Share"}
                </span>
                <BrandIntroOverlay locale={locale} />
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.12]">
                {isTr
                  ? "Doğru içerik üreticisiyle sade ve güvenli iş birliği."
                  : t.hero.title}
              </h1>
              <p className="geo-summary mt-4 max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg">
                {isTr
                  ? "Markanız için Instagram, TikTok, YouTube influencer ve UGC üreticilerini seçin; içerik üreticisiyseniz ücretsiz profil açıp kendi fiyatınızı belirleyin."
                  : t.hero.subtitle}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={exploreHref}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <BriefcaseBusiness size={17} aria-hidden="true" />
                  {isTr ? "Influencer & UGC Bul" : "Find Creators"}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  href={`${signupHref}?role=CREATOR`}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800"
                >
                  <Video size={17} aria-hidden="true" />
                  {isTr ? "Ücretsiz Profil Aç" : "Create Free Profile"}
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-700">
                <Link
                  href={localizedPath(locale, "brandScan")}
                  className="inline-flex items-center gap-1.5 text-indigo-800 hover:underline"
                >
                  <Sparkles size={14} aria-hidden="true" />
                  {isTr
                    ? "Ücretsiz marka taraması & brief al →"
                    : "Free website scan & brief →"}
                </Link>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-700" aria-hidden="true" />
                  {isTr ? "Abonelik yok" : "No subscription"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-indigo-700" aria-hidden="true" />
                  {isTr ? "#reklam uyumlu" : "#ad ready"}
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold text-slate-950">
                  {isTr
                    ? "Hangi kanalda içerik arıyorsunuz?"
                    : "Browse by channel"}
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {Object.entries(PLATFORM_LABELS).map(([key, info]) => (
                    <Link
                      key={key}
                      href={
                        info.slug === "ugc"
                          ? ugcHref
                          : categoryPath(locale, info.slug)
                      }
                      className="group rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-indigo-500 hover:bg-indigo-50/50"
                    >
                      <strong className="block text-sm font-extrabold text-slate-950 group-hover:text-indigo-800">
                        {isTr ? info.nameTr : info.nameEn}
                      </strong>
                      <span className="mt-0.5 block text-[11px] font-medium text-slate-600 group-hover:text-indigo-700">
                        {isTr ? "Profilleri gör →" : "Explore →"}
                      </span>
                    </Link>
                  ))}
                </div>

                {spotlight ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CreatorAvatar
                        src={spotlight.avatarUrl}
                        alt={`${spotlight.displayName} (@${spotlight.username})`}
                        displayName={spotlight.displayName}
                        width={42}
                        height={42}
                        priority
                        className="h-10 w-10 shrink-0 rounded-lg object-cover ring-2 ring-emerald-600"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-950">
                          {spotlight.displayName}
                        </p>
                        <p className="truncate text-[11px] font-medium text-emerald-900">
                          {isTr ? "Öne çıkan" : "Featured"} • {spotlight.cityNameTr}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={
                        isTr
                          ? `/tr/influencer/${spotlight.username}`
                          : `/en/creators/${spotlight.username}`
                      }
                      className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      {isTr ? "İncele" : "View"}
                    </Link>
                  </div>
                ) : null}

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <Link
                    href={modelCastHref}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-950 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-950"
                  >
                    <span>{isTr ? "Model & Cast" : "Models & Cast"}</span>
                    <ArrowRight size={14} className="shrink-0 text-emerald-300" aria-hidden="true" />
                  </Link>
                  <Link
                    href={advertisingFaceHref}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:border-indigo-500 hover:bg-indigo-50/40"
                  >
                    <span>{isTr ? "Reklam Yüzü" : "Ad Faces"}</span>
                    <ArrowRight size={14} className="shrink-0 text-indigo-700" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED CREATORS & NATURAL LANGUAGE SEARCH */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
              {isTr
                ? "Öne Çıkan İçerik Üreticileri"
                : "Featured Content Creators"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isTr
                ? "Yalnızca onaylı gerçek profiller ve şeffaf paket fiyatları."
                : "Approved real profiles with transparent package pricing."}
            </p>
          </div>
          <Link
            href={exploreHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900 hover:border-indigo-500"
          >
            {isTr
              ? `Tümünü Gör (${totalCreatorsCount.toLocaleString("tr-TR")}) →`
              : `View All (${totalCreatorsCount.toLocaleString("en-US")}) →`}
          </Link>
        </div>

        {featuredCreators.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCreators.map((creator, index) => (
              <CreatorCard
                key={creator.id}
                creator={creator}
                locale={locale}
                priority={index < 3}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6">
            <h3 className="text-sm font-bold text-slate-900">
              {isTr
                ? "Henüz yayında içerik üreticisi profili yok"
                : "No published creator profiles yet"}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {isTr
                ? "Anasayfa yalnızca kayıt olup profilini yayınlayan gerçek üyeleri gösterir."
                : "The homepage lists only members who published a real profile."}
            </p>
            <Link
              href={`${signupHref}?role=CREATOR`}
              className="mt-4 inline-flex rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              {isTr ? "Ücretsiz profilini yayınla" : "Publish your free profile"}
            </Link>
          </div>
        )}

        <div className="mt-8">
          <AiNaturalLanguageSearchBox locale={locale} />
        </div>
      </section>

      {/* 3. HOW IT WORKS (SINGLE CONCISE SECTION) + SINGLE CALCULATOR */}
      <section className="cv-auto border-y border-slate-200 bg-slate-50 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-extrabold text-slate-950">
                {isTr ? "3 Adımda Nasıl Çalışır?" : "How It Works in 3 Steps"}
              </h2>
              <ol className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    1
                  </span>
                  <div>
                    <strong className="block text-slate-950">
                      {isTr
                        ? "Profil Seçin veya Ücretsiz İlan Açın"
                        : "Pick a Creator or Post a Brief"}
                    </strong>
                    {isTr
                      ? "Paketleri inceleyin ya da ihtiyacınızı anlatan ücretsiz brief yayınlayın."
                      : "Browse packages or publish a free campaign brief."}
                  </div>
                </li>
                <li className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    2
                  </span>
                  <div>
                    <strong className="block text-slate-950">
                      {isTr
                        ? "Ödeme Güvenceye Alınır"
                        : "Budget Is Protected"}
                    </strong>
                    {isTr
                      ? "Teslim tarihi, revizyon ve ücret iş başlamadan sabitlenir."
                      : "Scope, deadline, and price are locked before work starts."}
                  </div>
                </li>
                <li className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    3
                  </span>
                  <div>
                    <strong className="block text-slate-950">
                      {isTr
                        ? "Onay Sonrası %85 Yayıncıya Ödenir"
                        : "85% Paid Out on Approval"}
                    </strong>
                    {isTr
                      ? "İçerik onaylanınca tutarın %85'i yayıncı hesabına aktarılır."
                      : "Once content is approved, 85% goes directly to the creator."}
                  </div>
                </li>
              </ol>
              <div className="mt-4 flex flex-wrap gap-4 text-xs font-bold text-indigo-800">
                <Link href={howItWorksHref} className="hover:underline">
                  {isTr ? "Detaylı rehber →" : "Full guide →"}
                </Link>
                <Link href={pricingHref} className="hover:underline">
                  {isTr ? "Reklam fiyatları →" : "Rate guide →"}
                </Link>
                <Link href={compareHref} className="hover:underline">
                  {isTr ? "Ajans karşılaştırması →" : "Agency comparison →"}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CommissionCalculatorWidget locale={locale} />
            </div>
          </div>
        </div>
      </section>

      {/* 4. COMPACT CAMPAIGN PACKS (3 POPULAR + CUSTOM, REST COLLAPSIBLE) */}
      <section className="cv-auto mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-950">
              {isTr
                ? "Hazır Kampanya Paketleri"
                : "Starter Campaign Packs"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isTr
                ? "Tek havale, tek kilitli bütçe. Kullanılmayan tutar markaya iade edilir."
                : "One transfer, one locked budget. Unused funds are refunded."}
            </p>
          </div>
          <Link
            href={`/${locale}/reklamveren/panel?preset=custom&funding=PREPAID`}
            rel="nofollow"
            className="text-xs font-bold text-indigo-800 hover:underline"
          >
            {isTr ? "Kendi bütçenizi belirleyin →" : "Set custom budget →"}
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ...primaryPacks.map((pack) => ({
              title: isTr ? pack.titleTr : pack.titleEn,
              badge: isTr ? pack.badgeTr : pack.badgeEn,
              budget: formatMinorUnits(campaignPackTotalTl(pack) * 100, "TRY", locale),
              split: isTr
                ? `${pack.creatorCount} kişi × ${formatMinorUnits(pack.perCreatorTl * 100, "TRY", locale)}`
                : `${pack.creatorCount} × ${formatMinorUnits(pack.perCreatorTl * 100, "TRY", locale)}`,
              desc: isTr ? pack.descTr : pack.descEn,
              href: campaignPackHref(pack, locale),
            })),
            {
              title: isTr ? "Özel Bütçe Paketi" : "Custom Budget",
              badge: isTr ? "Esnek" : "Flexible",
              budget: "500 TL+",
              split: isTr
                ? "Kişi ve dağılım size ait"
                : "Choose your own split",
              desc: isTr
                ? "Bütçenizi yazıp gelen teklifler arasından dilediğinizi onaylayın."
                : "Set any budget and approve matching creator proposals.",
              href: `/${locale}/reklamveren/panel?preset=custom&funding=PREPAID`,
            },
          ].map((pack) => (
            <Link
              key={pack.title}
              href={pack.href}
              rel="nofollow"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-indigo-500 hover:bg-indigo-50/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-bold text-indigo-900">
                    {pack.badge}
                  </span>
                  <strong className="text-base font-black text-slate-950">
                    {pack.budget}
                  </strong>
                </div>
                <h3 className="mt-2.5 text-sm font-extrabold text-slate-950 group-hover:text-indigo-800">
                  {pack.title}
                </h3>
                <p className="mt-1 text-xs font-bold text-slate-700">
                  {pack.split}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {pack.desc}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-800">
                {isTr ? "Başlat →" : "Start →"}
              </span>
            </Link>
          ))}
        </div>

        <details className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer text-xs font-bold text-indigo-800">
            {isTr
              ? `Diğer hazır paketleri göster (${extraPacks.length} paket daha)`
              : `Show ${extraPacks.length} more campaign packs`}
          </summary>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {extraPacks.map((pack) => (
              <Link
                key={pack.id}
                href={campaignPackHref(pack, locale)}
                rel="nofollow"
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:border-indigo-500"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-indigo-900">
                      {isTr ? pack.badgeTr : pack.badgeEn}
                    </span>
                    <strong className="font-black text-slate-950">
                      {formatMinorUnits(campaignPackTotalTl(pack) * 100, "TRY", locale)}
                    </strong>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-slate-950">
                    {isTr ? pack.titleTr : pack.titleEn}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {isTr ? pack.descTr : pack.descEn}
                  </p>
                </div>
                <span className="mt-2 text-xs font-bold text-indigo-800">
                  {isTr
                    ? `${pack.creatorCount} kişi × ${formatMinorUnits(pack.perCreatorTl * 100, "TRY", locale)} →`
                    : `${pack.creatorCount} × ${formatMinorUnits(pack.perCreatorTl * 100, "TRY", locale)} →`}
                </span>
              </Link>
            ))}
          </div>
        </details>
      </section>

      {/* 5. WHY INFLUNEX (4 CONCISE TRUST CARDS) */}
      <section className="cv-auto border-t border-slate-200 bg-slate-50 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-extrabold text-slate-950">
              {isTr ? "Neden InfluNex?" : "Why InfluNex?"}
            </h2>
            <Link
              href={compareHref}
              className="text-xs font-bold text-indigo-800 hover:underline"
            >
              {isTr
                ? "Klasik ajanslarla farkımızı görün →"
                : "See agency comparison →"}
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <TrendingUp size={18} className="text-emerald-700" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-extrabold text-slate-950">
                {isTr ? "%85 Üretici Payı" : "85% Creator Share"}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isTr
                  ? "Üyelik ve ilan ücretsiz; tamamlanan işin %85'i doğrudan yayıncıya kalır."
                  : "Free to join; creators keep 85% of every completed job."}
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <Lock size={18} className="text-indigo-700" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-extrabold text-slate-950">
                {isTr ? "Markaya %0 Ek Ücret" : "Zero Brand Surcharge"}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isTr
                  ? "Ekrandaki paket fiyatı geçerlidir; ödeme onaydan sonra yayıncıya aktarılır."
                  : "Pay only the listed price; funds release upon approval."}
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <CheckCircle2 size={18} className="text-violet-700" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-extrabold text-slate-950">
                {isTr ? "Net Şartlar & #reklam" : "Clear Scope & #ad"}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isTr
                  ? "Teslim tarihi, revizyon hakkı ve yasal etiketleme iş başında kilitlenir."
                  : "Delivery timeline, revisions, and disclosure lock upfront."}
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <Globe size={18} className="text-amber-700" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-extrabold text-slate-950">
                {isTr ? "Yalnızca Gerçek Profiller" : "Verified Real Profiles"}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isTr
                  ? "Örnek veya sahte profil yoktur; her üretici kendi vitrininde yer alır."
                  : "No mock or fake listings; real approved creators only."}
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 6. OPEN CAMPAIGNS */}
      <section className="cv-auto mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <h2 className="text-2xl font-extrabold text-slate-950">
            {isTr ? "Açık Reklam Kampanyaları" : "Open Brand Campaigns"}
          </h2>
          <Link
            href={campaignsHref}
            className="text-xs font-bold text-indigo-800 hover:underline"
          >
            {isTr ? "Tüm Kampanyaları Gör →" : "View All Campaigns →"}
          </Link>
        </div>

        {openCampaigns.length > 0 ? (
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
            {openCampaigns.map((cmp) => {
              const breakdown = calculateCommissionBreakdown(
                cmp.budgetMinorUnits,
                cmp.currency
              );
              return (
                <article
                  key={cmp.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-indigo-400"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-md bg-indigo-50 px-2.5 py-1 font-bold text-indigo-900">
                        {cmp.brandName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 font-bold text-slate-950">
                        {formatMinorUnits(cmp.budgetMinorUnits)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-950">
                      {cmp.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {cmp.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs">
                    <span className="font-bold text-emerald-800">
                      {isTr ? "Pay:" : "Payout:"}{" "}
                      {formatMinorUnits(breakdown.creatorNetPayoutMinorUnits)}
                    </span>
                    <Link
                      href={campaignsHref}
                      className="font-bold text-indigo-800 hover:underline"
                    >
                      {isTr ? "İncele →" : "View →"}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-700">
              {isTr
                ? "Markalar ücretsiz kampanya ilanı yayınlayarak içerik üreticilerinden doğrudan teklif alabilir."
                : "Brands can post free campaign briefs to receive direct proposals."}
            </p>
            <Link
              href={`${signupHref}?role=ADVERTISER`}
              className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              {isTr ? "+ Ücretsiz Kampanya Aç" : "+ Create Free Campaign"}
            </Link>
          </div>
        )}
      </section>

      {/* 7. CATEGORIES, CITIES & SERVICES (SEO INTERNAL LINKS) */}
      <section className="cv-auto border-t border-slate-200 bg-slate-50 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-extrabold text-slate-950">
            {isTr
              ? "Kategori, Şehir ve İçerik Türüne Göre Keşfedin"
              : "Browse by Category, City & Format"}
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                {isTr ? "Popüler Kategoriler" : "Popular Categories"}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {activeHomeCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={categoryPath(locale, isTr ? cat.slugTr : cat.slugEn)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-900 hover:border-indigo-500 hover:text-indigo-800"
                  >
                    {isTr ? cat.nameTr : cat.nameEn}
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                  {isTr ? "Türkiye 81 İl" : "Türkiye 81 Provinces"}
                </h3>
                <Link
                  href={`${exploreHref}/turkiye`}
                  className="text-xs font-bold text-indigo-800 hover:underline"
                >
                  {isTr ? "Tümü →" : "All 81 →"}
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {activeHomeCities.map((city) => (
                  <Link
                    key={city.id}
                    href={categoryPath(locale, city.slug)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-900 hover:border-indigo-500 hover:text-indigo-800"
                  >
                    {isTr ? city.nameTr : city.nameEn}
                  </Link>
                ))}
                <Link
                  href={`${exploreHref}/turkiye`}
                  className="rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 font-bold text-indigo-900 hover:bg-indigo-100"
                >
                  {isTr
                    ? `+ ${INITIAL_CITIES.length} İl Rehberi`
                    : `+ ${INITIAL_CITIES.length} Cities`}
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                {isTr ? "İçerik Türleri" : "Service Formats"}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {SERVICE_TEMPLATES.slice(0, 8).map((srv) => (
                  <Link
                    key={srv.slug}
                    href={servicePath(locale, getLocalizedServiceSlug(srv, locale))}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-900 hover:border-indigo-500 hover:text-indigo-800"
                  >
                    {isTr ? srv.nameTr : srv.nameEn}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FAQ & DIRECT CONTACT */}
      <section className="cv-auto mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold text-slate-950">
          {isTr ? "Sık Sorulan Sorular" : "Frequently Asked Questions"}
        </h2>
        <div className="mt-6 space-y-3">
          {HOME_FAQS[locale].map((faq) => (
            <details
              key={faq.question}
              className="group rounded-2xl border border-slate-200 bg-white p-5"
            >
              <summary className="cursor-pointer text-base font-bold text-slate-950">
                {faq.question}
              </summary>
              <p className="geo-answer mt-2 text-sm leading-relaxed text-slate-700">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-extrabold text-slate-950">
              {isTr
                ? "Sorunuz veya iş birliği talebiniz mi var?"
                : "Questions or brand partnership inquiries?"}
            </h3>
            <p className="mt-1 text-sm text-slate-700">
              {isTr
                ? "E-posta, telefon veya WhatsApp üzerinden doğrudan ulaşabilirsiniz."
                : "Reach our team directly via email, phone, or WhatsApp."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`mailto:${SITE_CONTACT.email}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
            >
              <Mail size={16} aria-hidden="true" />
              <span>{SITE_CONTACT.email}</span>
            </a>
            <a
              href={SITE_CONTACT.telHref}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-slate-50"
            >
              {SITE_CONTACT.phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
