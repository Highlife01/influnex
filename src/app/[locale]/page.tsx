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
import { AgencyDifferentiatorsSection } from "@/components/AgencyDifferentiatorsSection";
import { BrandIntroOverlay } from "@/components/BrandIntroOverlay";
import { CommissionCalculatorWidget } from "@/components/CommissionCalculatorWidget";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { CreatorCard } from "@/components/CreatorCard";
import { PlatformStatisticsSection } from "@/components/PlatformStatisticsSection";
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
  buildFaqJsonLd,
  buildOrganizationAndWebsiteJsonLd,
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import {
  buildLiveDirectoryActivity,
  getLocalizedServiceSlug,
} from "@/lib/seo/internalLinking";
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

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = DICTIONARY[locale];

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

  const orgJsonLd = buildOrganizationAndWebsiteJsonLd(locale);
  const faqJsonLd = buildFaqJsonLd(HOME_FAQS[locale]);
  const speakableHomeJsonLd = buildSpeakableWebPageJsonLd({
    name:
      locale === "tr"
        ? "InfluNex — Influencer ve UGC İçerik Üretici Pazaryeri"
        : "InfluNex — Influencer & UGC Creator Marketplace",
    description:
      locale === "tr"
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

  return (
    <div className="bg-white text-slate-900">
      <JsonLd data={orgJsonLd} />
      <JsonLd data={faqJsonLd} />
      <JsonLd data={speakableHomeJsonLd} />

      {/* 1. CLEAN, WELCOMING HERO */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/50 via-white to-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-900">
                  <Sparkles size={14} className="text-indigo-600" />
                  <span>
                    {locale === "tr"
                      ? "Ücretsiz Üyelik • Şeffaf Fiyatlar • %85 Üretici Kazancı"
                      : "Free Membership • Transparent Pricing • 85% Creator Payout"}
                  </span>
                </div>
                <BrandIntroOverlay locale={locale} />
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.15]">
                {locale === "tr"
                  ? "İyi bir iş birliği, doğru buluşmayla başlar."
                  : t.hero.title}
              </h1>
              <p className="geo-summary mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {locale === "tr"
                  ? "Markanız için yaratıcı videolar ve içerikler üretecek doğru isimlerle tanışın. İçerik üreticisiyseniz ücretsiz profilinizi açın, sevdiğiniz markalarla kolayca çalışın."
                  : t.hero.subtitle}
              </p>

              {/* 2 Clear Action Cards */}
              <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Link
                  href={exploreHref}
                  className="group flex flex-col justify-between rounded-2xl bg-indigo-600 p-5 text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold">
                        <BriefcaseBusiness size={14} />
                        {locale === "tr" ? "Markalar İçin" : "For Brands"}
                      </span>
                      <ArrowRight
                        size={18}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </div>
                    <h2 className="mt-3 text-lg font-bold">
                      {locale === "tr"
                        ? "Influencer & UGC Üreticisi Bul"
                        : "Find Influencers & Creators"}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-indigo-100">
                      {locale === "tr"
                        ? "Şehir, kategori ve bütçenize uygun içerik üreticilerini inceleyin."
                        : "Browse verified creators by city, category, and budget."}
                    </p>
                  </div>
                </Link>

                <Link
                  href={`${signupHref}?role=CREATOR`}
                  className="group flex flex-col justify-between rounded-2xl border-2 border-emerald-600 bg-emerald-600 p-5 text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-semibold">
                        <Video size={14} />
                        {locale === "tr"
                          ? "İçerik Üreticileri İçin"
                          : "For Creators"}
                      </span>
                      <ArrowRight
                        size={18}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </div>
                    <h2 className="mt-3 text-lg font-bold">
                      {locale === "tr"
                        ? "Ücretsiz Profilini Oluştur"
                        : "Create Your Free Profile"}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-50">
                      {locale === "tr"
                        ? "Hizmet paketlerini ekle, tamamlanan işlerden %85 kazanç elde et."
                        : "Add your service packages and keep 85% of every collaboration."}
                    </p>
                  </div>
                </Link>
              </div>

              {/* Simple Trust Points */}
              <div className="mt-5">
                <Link
                  href={localizedPath(locale, "brandScan")}
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-white px-4 py-2.5 text-sm font-bold text-indigo-800 hover:bg-indigo-50"
                >
                  <Sparkles size={15} />
                  {locale === "tr"
                    ? "Web sitenizi ücretsiz tarayın, hazır brief alın"
                    : "Scan your website for free, get a ready brief"}
                  <ArrowRight size={15} />
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  {locale === "tr"
                    ? "Aylık Abonelik Ücreti Yok"
                    : "No Monthly Subscription"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  {locale === "tr"
                    ? "Güvenli Ödeme ve Net İş Tanımı"
                    : "Protected Payouts & Clear Scope"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-indigo-600" />
                  {locale === "tr"
                    ? "Resmî #reklam Mevzuatına Uygun"
                    : "Official #ad Disclosure Ready"}
                </span>
              </div>
            </div>

            {/* Right Column: Simple Platform Selection + Featured Creator */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  {locale === "tr"
                    ? "Hangi Kanalda İçerik Arıyorsunuz?"
                    : "Which Channel Are You Looking For?"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {locale === "tr"
                    ? "İhtiyacınız olan platformu seçerek profilleri hemen listeleyin:"
                    : "Pick a channel to explore verified creators immediately:"}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {Object.entries(PLATFORM_LABELS).map(([key, info]) => (
                    <Link
                      key={key}
                      href={
                        info.slug === "ugc"
                          ? ugcHref
                          : categoryPath(locale, info.slug)
                      }
                      className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-indigo-500 hover:bg-indigo-50/40"
                    >
                      <strong className="block text-base font-bold text-slate-900 group-hover:text-indigo-700">
                        {locale === "tr" ? info.nameTr : info.nameEn}
                      </strong>
                      <span className="mt-1 block text-xs text-slate-500 group-hover:text-indigo-600">
                        {locale === "tr" ? "Profilleri Gör →" : "View Profiles →"}
                      </span>
                    </Link>
                  ))}
                </div>

                {spotlight ? (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <div className="flex items-center gap-3">
                      <CreatorAvatar
                        src={spotlight.avatarUrl}
                        alt={`${spotlight.displayName} (@${spotlight.username})`}
                        displayName={spotlight.displayName}
                        width={48}
                        height={48}
                        priority
                        className="h-12 w-12 rounded-xl object-cover ring-2 ring-emerald-500"
                      />
                      <div>
                        <span className="text-[11px] font-bold text-emerald-800">
                          {locale === "tr"
                            ? `Öne Çıkan Üretici • ${spotlight.cityNameTr}`
                            : `Featured Creator • ${spotlight.cityNameTr}`}
                        </span>
                        <p className="text-sm font-bold text-slate-900">
                          {spotlight.displayName}{" "}
                          <span className="text-xs font-normal text-slate-500">
                            (@{spotlight.username})
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {locale === "tr"
                            ? spotlight.headlineTr
                            : spotlight.headlineEn}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={
                        locale === "tr"
                          ? `/tr/influencer/${spotlight.username}`
                          : `/en/creators/${spotlight.username}`
                      }
                      className="shrink-0 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      {locale === "tr" ? "Profili Gör" : "View Profile"}
                    </Link>
                  </div>
                ) : null}

                <Link
                  href={modelCastHref}
                  className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 p-4 text-white transition hover:border-indigo-400"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      {locale === "tr" ? "Yeni Bölüm" : "New Section"}
                    </span>
                    <strong className="mt-0.5 block text-sm font-extrabold">
                      {locale === "tr"
                        ? "Model, Marka Yüzü & Cast"
                        : "Models, Brand Faces & Cast"}
                    </strong>
                    <span className="mt-0.5 block text-[11px] text-slate-200">
                      {locale === "tr"
                        ? "Katalog, lookbook, lansman ve reklam filmi çekimleri"
                        : "Catalogs, lookbooks, launches & commercial shoots"}
                    </span>
                  </div>
                  <ArrowRight size={18} className="shrink-0 text-emerald-300" aria-hidden="true" />
                </Link>
                <Link
                  href={advertisingFaceHref}
                  className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white p-4 text-slate-900 transition hover:border-emerald-400"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      {locale === "tr" ? "Yeni Bölüm" : "New Section"}
                    </span>
                    <strong className="mt-0.5 block text-sm font-extrabold">
                      {locale === "tr" ? "Reklam Yüzü" : "Advertising Faces"}
                    </strong>
                    <span className="mt-0.5 block text-[11px] text-slate-600">
                      {locale === "tr"
                        ? "Lansman, sezonluk kampanya ve marka tanıtımı"
                        : "Launches, seasonal campaigns, and brand promotion"}
                    </span>
                  </div>
                  <ArrowRight size={18} className="shrink-0 text-emerald-700" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. CRYSTAL-CLEAR 30-SECOND DUAL-TRACK EXPLAINER */}
      <section className="border-b border-slate-200 bg-slate-50/80 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-block rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">
              {locale === "tr" ? "30 Saniyede InfluNex" : "InfluNex in 30 Seconds"}
            </span>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              {locale === "tr"
                ? "Kimin İçin Nasıl Çalışır? Çok Sade 3 Adım"
                : "How It Works for Creators & Brands"}
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col justify-between rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xs">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-900">
                  <Video size={14} />
                  {locale === "tr"
                    ? "Influencer & UGC Üreticisi İseniz"
                    : "If You Are a Creator / Influencer"}
                </span>
                <ol className="mt-4 space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">
                      1
                    </span>
                    <span>
                      <strong className="text-slate-950">
                        {locale === "tr"
                          ? "Ücretsiz Profilini Aç (1 dk):"
                          : "Create Your Free Profile:"}
                      </strong>{" "}
                      {locale === "tr"
                        ? "Abonelik veya listeleme ücreti yok; şehrini, kategorini ve sosyal medya hesabını ekle."
                        : "Zero membership fees — add your city, niche, and social channels."}
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">
                      2
                    </span>
                    <span>
                      <strong className="text-slate-950">
                        {locale === "tr"
                          ? "Kendi Paket Fiyatını Belirle:"
                          : "Set Your Own Package Rates:"}
                      </strong>{" "}
                      {locale === "tr"
                        ? "Reels, Story, YouTube, TikTok veya UGC çekim fiyatını ve teslim gününü sen seç."
                        : "Choose your price, delivery days, and revisions for each content format."}
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">
                      3
                    </span>
                    <span>
                      <strong className="text-slate-950">
                        {locale === "tr"
                          ? "Tamamlanan İşten %85 Net Kazan:"
                          : "Keep 85% Net Payout:"}
                      </strong>{" "}
                      {locale === "tr"
                        ? "Marka ödemesi çekim öncesi güvenceye alınır; onaylandığında %85 pay hesabına geçer."
                        : "Payment is secured before production starts and 85% goes to you on approval."}
                    </span>
                  </li>
                </ol>
              </div>
              <Link
                href={`${signupHref}?role=CREATOR`}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-emerald-700"
              >
                {locale === "tr"
                  ? "Ücretsiz Influencer / UGC Hesabı Aç →"
                  : "Join Free as a Creator →"}
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-indigo-200 bg-white p-6 shadow-2xs">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-900">
                  <BriefcaseBusiness size={14} />
                  {locale === "tr"
                    ? "Marka / İşletme İseniz"
                    : "If You Are a Brand / Advertiser"}
                </span>
                <ol className="mt-4 space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-black text-white">
                      1
                    </span>
                    <span>
                      <strong className="text-slate-950">
                        {locale === "tr"
                          ? "Üretici Seç veya Ücretsiz İlan Aç:"
                          : "Browse Creators or Post a Free Brief:"}
                      </strong>{" "}
                      {locale === "tr"
                        ? "Şehir, kategori ve bütçene göre gerçek profilleri karşılaştır ya da tek tıkla ilan oluştur."
                        : "Compare creators by city, niche, and budget, or publish an open campaign for free."}
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-black text-white">
                      2
                    </span>
                    <span>
                      <strong className="text-slate-950">
                        {locale === "tr"
                          ? "Net Şartlar & Ödeme Güvencesi:"
                          : "Clear Deliverables & Escrow Protection:"}
                      </strong>{" "}
                      {locale === "tr"
                        ? "Teslim tarihi, revizyon hakkı ve reklam kullanım izni iş başlamadan yazılı netleşir."
                        : "Delivery date, revisions, and usage rights are locked transparently upfront."}
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-black text-white">
                      3
                    </span>
                    <span>
                      <strong className="text-slate-950">
                        {locale === "tr"
                          ? "İçeriği Onayla, Markanı Büyüt:"
                          : "Approve Content & Scale Results:"}
                      </strong>{" "}
                      {locale === "tr"
                        ? "Hazırlanan videoyu incele, onayla ve sürpriz maliyet olmadan sonuç al."
                        : "Review drafts, request revisions if needed, and approve with zero hidden fees."}
                    </span>
                  </li>
                </ol>
              </div>
              <Link
                href={`${signupHref}?role=ADVERTISER`}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-indigo-700"
              >
                {locale === "tr"
                  ? "Ücretsiz Marka Hesabı Aç & Keşfet →"
                  : "Join Free as a Brand →"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 1B-PLUS. AGENCY DIFFERENTIATORS MATRIX */}
      <AgencyDifferentiatorsSection locale={locale} />

      {/* 1C. CURATED PREPAID CAMPAIGN PACKS */}
      <section className="cv-auto border-b border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                <Lock size={12} />
                {locale === "tr"
                  ? "Ön Ödemeli Güvenceli Paketler"
                  : "Prepaid Protected Budget Packs"}
              </span>
              <h2 className="mt-2 text-xl font-black text-slate-950 sm:text-2xl">
                {locale === "tr"
                  ? "Markanız İçin Hazır Kampanya Başlangıç Paketleri"
                  : "Ready-to-Launch Campaign Packs for Brands"}
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              {locale === "tr"
                ? "Kullanılmayan bütçe markaya iade edilir • Giriş öncesi taslak hazırlanabilir"
                : "Unused budget refunded to brand • Draft before signing in"}
            </span>
          </div>

          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
            {locale === "tr"
              ? "Tek kanal işe yarar: örneğin 10 kişilik reklam paketi, kişi başı 3.000 TL ise marka 30.000 TL’yi bir kez şirket hesabına yatırır. Onaylanan her yayıncı kendi payını alır, kullanılmayan tutar iade edilir."
              : "One payment rail is enough: for a 10-creator pack at 3,000 TL each, the brand deposits 30,000 TL once. Each approved creator is paid from that locked budget, and unused funds are refunded."}
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              ...CAMPAIGN_PACKS.map((pack) => ({
                title: locale === "tr" ? pack.titleTr : pack.titleEn,
                badge: locale === "tr" ? pack.badgeTr : pack.badgeEn,
                budget: formatMinorUnits(
                  campaignPackTotalTl(pack) * 100,
                  "TRY",
                  locale
                ),
                split:
                  locale === "tr"
                    ? `Örnek dağılım: ${pack.creatorCount} kişi × ${formatMinorUnits(pack.perCreatorTl * 100, "TRY", locale)}`
                    : `Example split: ${pack.creatorCount} creators × ${formatMinorUnits(pack.perCreatorTl * 100, "TRY", locale)}`,
                desc: locale === "tr" ? pack.descTr : pack.descEn,
                href: campaignPackHref(pack, locale),
              })),
              {
                title:
                  locale === "tr"
                    ? "Kendi Bütçeni Belirle"
                    : "Custom Campaign Budget",
                badge: locale === "tr" ? "Esnek Bütçe" : "Flexible",
                budget: "500 TL+",
                split:
                  locale === "tr"
                    ? "Kişi sayısı ve dağılım size ait"
                    : "You choose the creator count and split",
                desc:
                  locale === "tr"
                    ? "Bütçeni ve kampanya tipini kendin seç, gelen teklifler arasından özgürce onayla."
                    : "Pick your budget and campaign format, then approve matching proposals.",
                href: `/${locale}/reklamveren/panel?preset=custom&funding=PREPAID`,
              },
            ].map((pack) => (
              <Link
                key={pack.title}
                href={pack.href}
                rel="nofollow"
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-5 transition hover:border-indigo-500 hover:bg-indigo-50/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-bold text-indigo-800">
                      {pack.badge}
                    </span>
                    <strong className="text-base font-black text-slate-950">
                      {pack.budget}
                    </strong>
                  </div>
                  <h3 className="mt-2.5 text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                    {pack.title}
                  </h3>
                  <p className="mt-1 text-xs font-bold text-slate-800">
                    {pack.split}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {pack.desc}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-700">
                  {locale === "tr"
                    ? "Brief Hazırla & Başlat"
                    : "Prepare Brief & Start"}
                  <ArrowRight
                    size={14}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. FEATURED CREATOR PROFILES + SIMPLE SEARCH */}
      <section className="cv-auto mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {locale === "tr"
                ? "Öne Çıkan İçerik Üreticileri"
                : "Featured Content Creators"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {locale === "tr"
                ? "Profilleri, takipçi etkileşimlerini ve başlangıç fiyatlarını karşılaştırın."
                : "Compare creator profiles, engagement metrics, and starting package rates."}
            </p>
          </div>
          <Link
            href={exploreHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-indigo-400"
          >
            {locale === "tr"
              ? `Tüm Profilleri Gör (${totalCreatorsCount.toLocaleString("tr-TR")}) →`
              : `View All Profiles (${totalCreatorsCount.toLocaleString("en-US")}) →`}
          </Link>
        </div>

        {featuredCreators.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
              {locale === "tr"
                ? "Henüz yayında içerik üreticisi profili yok"
                : "No published creator profiles yet"}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {locale === "tr"
                ? "Anasayfa yalnızca kayıt olup profilini yayınlayan gerçek üyeleri gösterir. Örnek katalog burada listelenmez."
                : "The homepage lists only members who published a real profile. The sample catalog is not shown here."}
            </p>
            <Link
              href={`${signupHref}?role=CREATOR`}
              className="mt-4 inline-flex rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {locale === "tr"
                ? "Ücretsiz profilini yayınla"
                : "Publish your free profile"}
            </Link>
          </div>
        )}

        <div className="mt-10">
          <AiNaturalLanguageSearchBox locale={locale} />
        </div>
      </section>

      {/* 3. WHY CREATORS & BRANDS LOVE INFLUNEX (4 SIMPLE HUMAN CARDS) */}
      <section className="cv-auto border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
              {locale === "tr"
                ? "Neden InfluNex ile Çalışmalısınız?"
                : "Why Collaborate on InfluNex?"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {locale === "tr"
                ? "Karışık DM mesajlaşmaları ve belirsiz fiyatlar yerine her iki tarafı da koruyan sade ve anlaşılır bir süreç."
                : "A simple, transparent workflow that protects both creators and brands."}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <TrendingUp size={20} />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                {locale === "tr"
                  ? "Kazancın %85'i Üreticide Kalır"
                  : "Creators Keep 85% of Earnings"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {locale === "tr"
                  ? "Paket fiyatını sen belirlersin. Üyelik ve başvuru ücretsizdir. İş tamamlanınca bu bedelin %85'i sana kalır."
                  : "You set your own package rates. Membership and applications are free, and 85% of every completed job goes to you."}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <Lock size={20} />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                {locale === "tr" ? "Ödeme Güvencesi" : "Protected Payouts"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {locale === "tr"
                  ? "Marka, gördüğü paket fiyatını öder; üzerine ek fatura çıkmaz. Ödeme çekimden önce güvenceye alınır, onaydan sonra yayıncıya aktarılır."
                  : "Brands pay the exact listed package price with zero hidden fees. Funds are held securely before production and released after approval."}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                <CheckCircle2 size={20} />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                {locale === "tr"
                  ? "Net İş ve Telif Şartları"
                  : "Clear Deliverables & Rights"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {locale === "tr"
                  ? "Videonun süresi, teslim günü, revizyon sayısı ve nerede kullanılacağı işin başında netleşir; sonradan sürpriz istekler çıkmaz."
                  : "Video length, delivery timeline, revisions, and usage licensing are locked upfront so there are zero surprise requests later."}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Globe size={20} />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                {locale === "tr"
                  ? "Markaların Sizi Kolayca Bulması"
                  : "Easy Brand Discovery"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {locale === "tr"
                  ? "Kendi şehir ve uzmanlık alanınızdaki kişisel vitrin sayfanızla markalar sizi kolayca keşfeder ve doğrudan teklif gönderir."
                  : "Your city and category showcase page helps brands discover your profile organically and send direct collaboration briefs."}
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 4. SIMPLE RATES & CREATOR EARNINGS CALCULATOR */}
      <PlatformStatisticsSection
        locale={locale}
        approvedCreatorCount={totalCreatorsCount}
        openCampaignCount={openCampaigns.length}
      />

      {/* 5. HOW IT WORKS (3 SIMPLE STEPS) */}
      <section className="cv-auto border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-bold text-slate-900">
                {locale === "tr" ? "3 Adımda Nasıl Çalışır?" : "How It Works in 3 Steps"}
              </h2>
              <ol className="mt-6 space-y-4 text-sm text-slate-600">
                <li className="flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    1
                  </span>
                  <div>
                    <strong className="block text-slate-900">
                      {locale === "tr"
                        ? "Uygun Profili Seçin veya İlan Açın"
                        : "Choose a Creator or Post a Brief"}
                    </strong>
                    {locale === "tr"
                      ? "İçerik üreticilerinin paketlerini inceleyin ya da ihtiyacınızı anlatan ücretsiz bir kampanya ilanı oluşturun."
                      : "Browse creator packages or post a free campaign brief."}
                  </div>
                </li>
                <li className="flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    2
                  </span>
                  <div>
                    <strong className="block text-slate-900">
                      {locale === "tr"
                        ? "Detaylarda Anlaşın ve İş Birliğini Başlatın"
                        : "Agree on Details & Start the Order"}
                    </strong>
                    {locale === "tr"
                      ? "Teslim süresi, içerik detayı ve ücret netleşir. Ödeme güvenceye alındığında üretici çekime başlar."
                      : "Timeline, deliverables, and price are agreed upfront before production starts."}
                  </div>
                </li>
                <li className="flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    3
                  </span>
                  <div>
                    <strong className="block text-slate-900">
                      {locale === "tr"
                        ? "İçerik Onaylansın, Ödeme Aktarılsın"
                        : "Approve Content & Complete Payout"}
                    </strong>
                    {locale === "tr"
                      ? "Hazırlanan içerik onaylanıp paylaşıldığında %85 kazanç içerik üreticisine ödenir."
                      : "Once content is approved and published, the 85% payout is released to the creator."}
                  </div>
                </li>
              </ol>
              <div className="mt-4">
                <Link
                  href={howItWorksHref}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  {locale === "tr"
                    ? "Detaylı bilgi için Nasıl Çalışır sayfasını inceleyin →"
                    : "Learn more on our How It Works page →"}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CommissionCalculatorWidget locale={locale} />
            </div>
          </div>
        </div>
      </section>

      {/* 6. OPEN CAMPAIGNS */}
      <section className="cv-auto mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              {locale === "tr" ? "Açık Reklam Kampanyaları" : "Open Brand Campaigns"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {locale === "tr"
                ? "Markaların güncel iş birliği ilanlarını inceleyin ve ücretsiz başvurun."
                : "Browse active brand collaborations and apply for free."}
            </p>
          </div>
          <Link
            href={campaignsHref}
            className="text-sm font-semibold text-indigo-600 hover:underline"
          >
            {locale === "tr" ? "Tüm Kampanyaları Gör →" : "View All Campaigns →"}
          </Link>
        </div>

        {openCampaigns.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {openCampaigns.map((cmp) => {
              const breakdown = calculateCommissionBreakdown(
                cmp.budgetMinorUnits,
                cmp.currency
              );
              return (
                <article
                  key={cmp.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-indigo-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-md bg-indigo-50 px-2.5 py-1 font-bold text-indigo-900">
                        {cmp.brandName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 font-bold text-slate-900">
                        {locale === "tr" ? "Bütçe:" : "Budget:"}{" "}
                        {formatMinorUnits(cmp.budgetMinorUnits)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900">
                      {cmp.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                      {cmp.description}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>
                        {locale === "tr"
                          ? "Yayıncının kazancı:"
                          : "Creator earnings:"}
                      </span>
                      <strong className="text-emerald-700">
                        {formatMinorUnits(breakdown.creatorNetPayoutMinorUnits)}
                      </strong>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-slate-500">
                        {locale === "tr" ? "Son Teslim:" : "Deadline:"}{" "}
                        {cmp.deliveryDeadline || "—"}
                      </span>
                      <Link
                        href={campaignsHref}
                        className="font-bold text-indigo-600 hover:underline"
                      >
                        {locale === "tr" ? "İlanı İncele →" : "View Brief →"}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {locale === "tr"
                  ? "Şu anda yayında yeni marka kampanyası hazırlanıyor"
                  : "New brand campaigns are being published"}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {locale === "tr"
                  ? "Markalar tamamen ücretsiz brief ve açık ilan yayınlayarak doğrulanmış içerik üreticilerinden teklif toplayabilir."
                  : "Brands can publish campaign briefs for free and receive proposals from verified creators."}
              </p>
            </div>
            <Link
              href={`${signupHref}?role=ADVERTISER`}
              className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              {locale === "tr" ? "+ Ücretsiz Kampanya Aç" : "+ Create Free Campaign"}
            </Link>
          </div>
        )}
      </section>

      {/* 7. CATEGORIES, CITIES & SERVICES */}
      <section className="cv-auto border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-bold text-slate-900">
            Kategori, Şehir ve İçerik Türüne Göre Keşfedin
          </h2>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                {locale === "tr" ? "Popüler Kategoriler" : "Popular Categories"}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {activeHomeCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={categoryPath(
                      locale,
                      locale === "tr" ? cat.slugTr : cat.slugEn
                    )}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800 hover:border-indigo-400 hover:text-indigo-600"
                  >
                    {locale === "tr" ? cat.nameTr : cat.nameEn}
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {locale === "tr" ? "Türkiye 81 İl" : "Türkiye 81 Provinces"}
                </h3>
                <Link
                  href={`${exploreHref}/turkiye`}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  {locale === "tr" ? "Tüm 81 İli Gör →" : "All 81 Provinces →"}
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {activeHomeCities.map((city) => (
                  <Link
                    key={city.id}
                    href={categoryPath(locale, city.slug)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800 hover:border-indigo-400 hover:text-indigo-600"
                  >
                    {locale === "tr" ? city.nameTr : city.nameEn}
                  </Link>
                ))}
                <Link
                  href={`${exploreHref}/turkiye`}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  {locale === "tr"
                    ? `+ Tüm 81 İl Rehberi (${INITIAL_CITIES.length} İl)`
                    : `+ Full 81-Province Directory (${INITIAL_CITIES.length})`}
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                {locale === "tr" ? "İçerik Türleri" : "Service Formats"}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {SERVICE_TEMPLATES.slice(0, 8).map((srv) => (
                  <Link
                    key={srv.slug}
                    href={servicePath(locale, getLocalizedServiceSlug(srv, locale))}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800 hover:border-indigo-400 hover:text-indigo-600"
                  >
                    {locale === "tr" ? srv.nameTr : srv.nameEn}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FAQ SECTION */}
      <section className="cv-auto mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-bold text-slate-900">
          {locale === "tr" ? "Sık Sorulan Sorular" : "Frequently Asked Questions"}
        </h2>
        <div className="mt-8 space-y-3">
          {HOME_FAQS[locale].map((faq) => (
            <details
              key={faq.question}
              className="group rounded-2xl border border-slate-200 bg-white p-5"
            >
              <summary className="cursor-pointer text-base font-bold text-slate-900">
                {faq.question}
              </summary>
              <p className="geo-answer mt-2.5 text-sm leading-relaxed text-slate-600">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {locale === "tr"
                ? "Sorunuz veya kurumsal iş birliği talebiniz mi var?"
                : "Questions or brand partnership inquiries?"}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {locale === "tr"
                ? "Ekibimize doğrudan e-posta, telefon veya WhatsApp üzerinden ulaşabilirsiniz."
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
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
            >
              {SITE_CONTACT.phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
