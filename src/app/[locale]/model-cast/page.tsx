import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Clapperboard, ShieldCheck, Sparkles } from "lucide-react";
import { CreatorCard } from "@/components/CreatorCard";
import { JsonLd } from "@/components/JsonLd";
import { SITE_CONTACT } from "@/lib/config/contact";
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  MODEL_CAST_CATEGORY_SLUGS,
} from "@/lib/data/catalog";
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

type ModelCastSlug = (typeof MODEL_CAST_CATEGORY_SLUGS)[number];

const TRACK_CARDS: Array<{
  slug: ModelCastSlug;
  Icon: typeof Camera;
  titleTr: string;
  titleEn: string;
  descTr: string;
  descEn: string;
  tagsTr: string[];
  tagsEn: string[];
}> = [
  {
    slug: "model-ve-fotomodel",
    Icon: Camera,
    titleTr: "Model & Fotomodel",
    titleEn: "Models & Photo Models",
    descTr:
      "E-ticaret ürün çekimi, lookbook, katalog ve tekstil/aksesuar kampanyaları için profesyonel fotoğraf ve video modelleri.",
    descEn:
      "Photo and video models for e-commerce product shoots, lookbooks, catalogs, and fashion/accessory campaigns.",
    tagsTr: ["Katalog", "Lookbook", "E-Ticaret"],
    tagsEn: ["Catalog", "Lookbook", "E-Commerce"],
  },
  {
    slug: "marka-yuzu",
    Icon: Sparkles,
    titleTr: "Marka Yüzü & Reklam",
    titleEn: "Brand Face & Spokesperson",
    descTr:
      "Sezonluk lansmanlar, mağaza açılışları ve uzun dönemli dijital/açıkhava kampanyalarında markanızı temsil edecek yüzler.",
    descEn:
      "Campaign faces and brand ambassadors for seasonal launches, retail openings, and long-term digital/OOH ads.",
    tagsTr: ["Lansman", "Elçilik", "Sezonluk"],
    tagsEn: ["Launch", "Ambassador", "Seasonal"],
  },
  {
    slug: "cast-ve-oyunculuk",
    Icon: Clapperboard,
    titleTr: "Cast & Oyunculuk",
    titleEn: "Cast & Acting",
    descTr:
      "Reklam filmi, senaryolu Reels/TikTok tanıtımları ve marka hikâyeleştirme prodüksiyonları için kamera önü yetenek havuzu.",
    descEn:
      "On-camera talent for commercials, scripted Reels/TikTok ads, and brand storytelling video productions.",
    tagsTr: ["Reklam Filmi", "Senaryolu Reels", "Tanıtım"],
    tagsEn: ["Commercials", "Scripted Reels", "Brand Film"],
  },
];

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
  const hasFilter = Boolean(query.tur || query.city);

  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "Model, Marka Yüzü ve Cast Havuzu"
        : "Models, Brand Faces & Cast Talent",
    description:
      locale === "tr"
        ? "Katalog çekimi, lookbook, sezonluk marka yüzü ve reklam filmi cast projeleri için doğrulanmış profilleri keşfedin. Ajans aidatı olmadan doğrudan teklif alın."
        : "Discover verified models, brand faces, and commercial cast talent for catalogs, launches, and ad films. Agree on usage rights up front with zero agency retainers.",
    trPath: "/tr/model-cast",
    enPath: "/en/models-cast",
    locale,
    indexable: !hasFilter,
  });
}

export default async function ModelCastPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const query = await searchParams;

  const rawType = typeof query.tur === "string" ? query.tur.trim().toLowerCase() : "";
  const selectedSlug: ModelCastSlug | null = MODEL_CAST_CATEGORY_SLUGS.includes(
    rawType as ModelCastSlug
  )
    ? (rawType as ModelCastSlug)
    : null;
  const selectedCity =
    typeof query.city === "string" && query.city.trim()
      ? query.city.trim().toLowerCase()
      : null;

  const { items: allApproved } = await searchLiveCreators({
    limit: 1000,
    authenticOnly: true,
  });

  const targetSet = new Set<string>(
    selectedSlug ? [selectedSlug] : MODEL_CAST_CATEGORY_SLUGS
  );
  const allCastCreators = allApproved.filter((creator) =>
    creator.categorySlugs.some((slug) =>
      MODEL_CAST_CATEGORY_SLUGS.includes(slug as ModelCastSlug)
    )
  );
  const filteredCreators = allApproved.filter(
    (creator) =>
      creator.categorySlugs.some((slug) => targetSet.has(slug)) &&
      (!selectedCity || creator.citySlug === selectedCity)
  );

  const activeCitySlugs = new Set(allCastCreators.map((c) => c.citySlug));
  const activeCities = INITIAL_CITIES.filter((c) => activeCitySlugs.has(c.slug));

  const pagePath = localizedPath(locale, "modelCast");
  const signupCreatorHref = `${localizedPath(locale, "signup")}?role=CREATOR`;
  const signupBrandHref = `${localizedPath(locale, "signup")}?role=ADVERTISER`;

  const faqs = [
    {
      question:
        locale === "tr"
          ? "Model, marka yüzü veya cast çekimlerinde hak ve süreler nasıl belirlenir?"
          : "How are usage rights and shoot durations agreed for model and cast bookings?",
      answer:
        locale === "tr"
          ? "Çekim günü, dijital/açıkhava kullanım süresi, revizyon ve kategori münhasırlığı iş başlamadan yazılı paket veya özel teklif aşamasında netleşir."
          : "Shoot day, digital/OOH usage duration, revision scope, and category exclusivity are clearly documented inside the package or custom offer before production starts.",
    },
    {
      question:
        locale === "tr"
          ? "Model ve cast adayları InfluNex'e ücretsiz kayıt olabilir mi?"
          : "Can models and cast talent join InfluNex for free?",
      answer:
        locale === "tr"
          ? "Evet. Profil oluşturma ve listeleme tamamen ücretsizdir; aylık ajans aidatı alınmaz. Tamamlanan işlerde bedelin %85'i doğrudan yeteneğe ödenir."
          : "Yes. Creating a profile and listing packages is completely free with no monthly retainers. Talent keeps 85% of every completed booking.",
    },
  ];

  const collectionJsonLd = buildCollectionPageJsonLd({
    title:
      locale === "tr"
        ? "Model, Marka Yüzü ve Cast Havuzu"
        : "Models, Brand Faces & Cast Talent",
    description:
      locale === "tr"
        ? "Katalog çekimi, lookbook, sezonluk marka yüzü ve reklam filmi cast projeleri için gerçek ve doğrulanmış profiller."
        : "Verified talent profiles for catalogs, lookbooks, brand ambassadorships, and commercial casting.",
    path: pagePath,
    creators: filteredCreators,
    locale,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name:
        locale === "tr"
          ? "Model, Marka Yüzü & Cast"
          : "Models, Brand Faces & Cast",
      path: pagePath,
    },
  ]);
  const faqJsonLd = buildFaqJsonLd(faqs);
  const pricedCastCount = allCastCreators.filter(
    (creator) => creator.startingPriceMinorUnits > 0
  ).length;
  const trackCounts = TRACK_CARDS.map((card) => ({
    card,
    count: allCastCreators.filter((creator) =>
      creator.categorySlugs.includes(card.slug)
    ).length,
  }));
  const geoAnswer =
    locale === "tr"
      ? allCastCreators.length > 0
        ? `InfluNex model, marka yüzü ve cast havuzunda ${allCastCreators.length} onaylı profil vardır. ${trackCounts
            .map(({ card, count }) => `${card.titleTr}: ${count}`)
            .join(", ")}. Paket fiyatı yayınlanmış profil: ${pricedCastCount}. Yetenek iş bitince bedelin %85'ini alır, marka gördüğü fiyatı öder.`
        : "InfluNex model, marka yüzü ve cast havuzu açıktır. Onaylı profil sayısı henüz sıfırdır; uydurma profil veya fiyat gösterilmez. Yetenek iş bitince bedelin %85'ini alır, marka gördüğü fiyatı öder."
      : allCastCreators.length > 0
        ? `InfluNex lists ${allCastCreators.length} approved model, brand-face, and cast profiles. ${trackCounts
            .map(({ card, count }) => `${card.titleEn}: ${count}`)
            .join(", ")}. Profiles with a listed package price: ${pricedCastCount}. Talent keeps 85% of a completed booking and the brand pays the listed price.`
        : "The InfluNex model, brand-face, and cast directory is open. There are no approved profiles yet, and no invented profiles or prices are shown. Talent keeps 85% of a completed booking and the brand pays the listed price.";
  const speakableJsonLd = buildSpeakableWebPageJsonLd({
    name:
      locale === "tr"
        ? "Model, Marka Yüzü ve Cast Havuzu"
        : "Models, Brand Faces & Cast Talent",
    description: geoAnswer,
    path: pagePath,
    locale,
    cssSelectors: ["h1", ".geo-summary", ".geo-answer"],
  });

  function buildFilterHref(slug: ModelCastSlug | null, city: string | null) {
    const sp = new URLSearchParams();
    if (slug) sp.set("tur", slug);
    if (city) sp.set("city", city);
    const qs = sp.toString();
    return qs ? `${pagePath}?${qs}` : pagePath;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <JsonLd data={speakableJsonLd} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {locale === "tr"
            ? "Model, Marka Yüzü & Cast"
            : "Models, Brand Faces & Cast"}
        </span>
      </nav>

      {/* Hero Section */}
      <section className="mt-4 rounded-3xl border border-indigo-200 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-7 text-white shadow-sm sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
          <Sparkles size={13} aria-hidden="true" />
          {locale === "tr"
            ? "Katalog • Lansman • Reklam Filmi"
            : "Catalog • Launch • Commercial Cast"}
        </span>
        <h1 className="mt-4 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
          {locale === "tr"
            ? "Model, Marka Yüzü ve Cast Havuzu"
            : "Models, Brand Faces & Cast Talent"}
        </h1>
        <p className="geo-summary mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {locale === "tr"
            ? "Markanızın katalog, lookbook, sezonluk kampanya veya reklam filmi çekimleri için gerçek ve onaylı adaylarla doğrudan çalışın. Ajans aidatı %0, telif ve kullanım süresi önceden net."
            : "Work directly with verified talent for catalogs, lookbooks, seasonal launches, and commercial shoots. Zero monthly retainers with transparent licensing agreed before production."}
        </p>
        <p className="geo-answer mt-3 max-w-2xl text-sm font-medium leading-relaxed text-emerald-100">
          {geoAnswer}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={signupCreatorHref}
            rel="nofollow"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950 transition hover:bg-emerald-400"
          >
            {locale === "tr"
              ? "Model / Cast Profili Oluştur"
              : "Create Talent Profile"}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link
            href={signupBrandHref}
            rel="nofollow"
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
          >
            {locale === "tr"
              ? "Marka Olarak Cast Talebi Aç"
              : "Post a Casting Request"}
          </Link>
        </div>
      </section>

      {/* 3 Tracks */}
      <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {TRACK_CARDS.map((card) => {
          const isSelected = selectedSlug === card.slug;
          const count = allCastCreators.filter((c) =>
            c.categorySlugs.includes(card.slug)
          ).length;
          const Icon = card.Icon;
          const category = INITIAL_CATEGORIES.find(
            (entry) => entry.slugTr === card.slug
          );
          const categoryHref =
            card.slug === "marka-yuzu"
              ? localizedPath(locale, "advertisingFace")
              : locale === "tr"
                ? `/tr/influencer/${card.slug}`
                : `/en/creators/${category?.slugEn || card.slug}`;
          return (
            <Link
              key={card.slug}
              href={categoryHref}
              className={`group flex flex-col justify-between rounded-2xl border p-5 transition ${
                isSelected
                  ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600/20"
                  : "border-slate-200 bg-white hover:border-indigo-400 hover:shadow-xs"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                    {count} {locale === "tr" ? "Profil" : "Profiles"}
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {locale === "tr" ? card.titleTr : card.titleEn}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {locale === "tr" ? card.descTr : card.descEn}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {(locale === "tr" ? card.tagsTr : card.tagsEn).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </Link>
          );
        })}
      </section>

      {/* Filter Pills */}
      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
        <span className="font-bold text-slate-700">
          {locale === "tr" ? "Alan:" : "Track:"}
        </span>
        <Link
          href={buildFilterHref(null, selectedCity)}
          className={`rounded-lg border px-3 py-1.5 font-semibold ${
            !selectedSlug
              ? "border-indigo-600 bg-indigo-600 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-indigo-400"
          }`}
        >
          {locale === "tr"
            ? `Tümü (${allCastCreators.length})`
            : `All (${allCastCreators.length})`}
        </Link>
        {MODEL_CAST_CATEGORY_SLUGS.map((slug) => {
          const cat = INITIAL_CATEGORIES.find((c) => c.slugTr === slug);
          const active = selectedSlug === slug;
          return (
            <Link
              key={slug}
              href={buildFilterHref(slug, selectedCity)}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                active
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-400"
              }`}
            >
              {locale === "tr" ? cat?.nameTr || slug : cat?.nameEn || slug}
            </Link>
          );
        })}
        {activeCities.length > 0 ? (
          <>
            <span className="ml-2 font-bold text-slate-700">
              {locale === "tr" ? "Şehir:" : "City:"}
            </span>
            {activeCities.map((city) => {
              const active = selectedCity === city.slug;
              return (
                <Link
                  key={city.id}
                  href={buildFilterHref(selectedSlug, active ? null : city.slug)}
                  className={`rounded-lg border px-3 py-1.5 font-semibold ${
                    active
                      ? "border-emerald-700 bg-emerald-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-emerald-500"
                  }`}
                >
                  {locale === "tr" ? city.nameTr : city.nameEn}
                </Link>
              );
            })}
          </>
        ) : null}
      </div>

      {/* Live Profiles or Honest Empty State */}
      {filteredCreators.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCreators.map((creator, index) => (
            <CreatorCard
              key={creator.id}
              creator={creator}
              locale={locale}
              priority={index < 3}
            />
          ))}
        </div>
      ) : (
        <section className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <h2 className="text-xl font-extrabold text-slate-900">
            {locale === "tr"
              ? "Bu kategoride ilk doğrulanmış profiller ekleniyor"
              : "First verified profiles in this category are onboarding"}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
            {locale === "tr"
              ? "InfluNex yalnızca gerçek ve onaylı üyeleri listeler; sahte veya temsili model profili yayınlamaz. Model, marka yüzü veya oyuncu olarak ücretsiz profil açarak ilk sıralarda yer alabilir ya da marka olarak doğrudan cast talebinizi iletebilirsiniz."
              : "InfluNex only lists real approved members and never displays placeholder talent. Join for free as a model, brand face, or actor, or share your casting brief directly."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={signupCreatorHref}
              rel="nofollow"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              {locale === "tr"
                ? "Ücretsiz Aday Profili Aç"
                : "Join as Talent (Free)"}
            </Link>
            <a
              href={SITE_CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-2.5 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
            >
              {locale === "tr"
                ? "WhatsApp Cast Desteği"
                : "WhatsApp Casting Desk"}
            </a>
          </div>
        </section>
      )}

      {/* Trust & Licensing Summary */}
      <section className="mt-10 grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-white p-6 md:grid-cols-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 shrink-0 text-emerald-700" size={20} aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {locale === "tr" ? "Yazılı Telif ve Kullanım İzni" : "Clear Usage Rights"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {locale === "tr"
                ? "Çekim süresi, mecra kapsamı (dijital/açıkhava) ve münhasırlık iş başlamadan netleşir."
                : "Shoot duration, channel scope (digital/OOH), and exclusivity are agreed up front."}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 shrink-0 text-indigo-700" size={20} aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {locale === "tr" ? "%85 Net Yetenek Kazancı" : "85% Net Talent Share"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {locale === "tr"
                ? "Model ve oyuncular için üyelik ücretsizdir; tamamlanan projelerde %85 doğrudan yeteneğe kalır."
                : "Zero membership fees. Talent keeps 85% of every completed project."}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Clapperboard className="mt-0.5 shrink-0 text-slate-700" size={20} aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {locale === "tr" ? "Doğrudan Özel Teklif Akışı" : "Direct Custom Offers"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {locale === "tr"
                ? "Marka → Yönetici Onayı → Aday Onayı → Kurumsal Ödeme adımlarıyla güvenli süreç."
                : "Protected Brand → Admin Review → Talent Approval → Corporate Payment flow."}
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mt-10 rounded-3xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-lg font-extrabold text-slate-900">
          {locale === "tr" ? "Sık Sorulan Sorular" : "Frequently Asked Questions"}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {faqs.map((item) => (
            <div key={item.question} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-900">{item.question}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
