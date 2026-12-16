import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { INFLUENCER_GLOSSARY_TERMS } from "@/lib/data/glossary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildDefinedTermSetJsonLd,
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import type { SupportedLocale } from "@/lib/types/domain";

export function buildGlossaryPageMetadata(locale: SupportedLocale) {
  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "Influencer Pazarlama ve UGC Terimler Sözlüğü"
        : "Influencer Marketing & UGC Glossary",
    description:
      locale === "tr"
        ? "UGC, barter, Paid Ads izni, #reklam mevzuatı, emanet ödeme ve %85 yayıncı payı dahil 14 temel influencer pazarlama kavramının kısa yanıtları."
        : "Clear definitions of UGC, product barter, paid ads licensing, ad disclosure rules, bank escrow, and 85% creator payout splits.",
    trPath: "/tr/sozluk",
    enPath: "/en/glossary",
    locale,
  });
}

export function GlossaryHubView({ locale }: { locale: SupportedLocale }) {
  const isTr = locale === "tr";
  const pagePath = localizedPath(locale, "glossary");

  const definedTermSetJsonLd = buildDefinedTermSetJsonLd({
    name: isTr
      ? "InfluNex Influencer Pazarlama & UGC Terimler Sözlüğü"
      : "InfluNex Influencer Marketing & UGC Glossary",
    description: isTr
      ? "UGC, barter, #reklam mevzuatı, emanet ödeme, %85 üretici payı ve takipçi bazlı bütçe dağıtımı dahil temel kavramların net tanımları."
      : "Clear definitions of UGC, product barter, ad disclosure, escrow protection, 85% creator payout, and follower-weighted pool budgets.",
    path: pagePath,
    locale,
    terms: INFLUENCER_GLOSSARY_TERMS.map((item) => ({
      slug: item.slug,
      term: isTr ? item.termTr : item.termEn,
      definition: isTr ? item.shortAnswerTr : item.shortAnswerEn,
    })),
  });

  const speakableJsonLd = buildSpeakableWebPageJsonLd({
    name: isTr
      ? "Influencer Pazarlama & UGC Sözlüğü"
      : "Influencer Marketing & UGC Glossary",
    description: isTr
      ? "Türkiye ve global influencer ekonomisinde kullanılan tüm kavramlar, mevzuat ve şeffaf ödeme kuralları."
      : "Essential definitions for creator collaborations, licensing, compliance, and transparent pricing.",
    path: pagePath,
    locale,
    cssSelectors: ["h1", ".geo-summary", ".geo-answer"],
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: isTr ? "Sözlük" : "Glossary",
      path: pagePath,
    },
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={definedTermSetJsonLd} />
      <JsonLd data={speakableJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {isTr ? "Influencer & UGC Sözlüğü" : "Creator & UGC Glossary"}
        </span>
      </nav>

      <div className="mt-5 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-8 text-white">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-200">
          <BookOpen size={14} aria-hidden="true" />
          {isTr ? "Bilgi & Tanım Merkezi" : "Knowledge & Definition Hub"}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {isTr
            ? "Influencer Pazarlama ve UGC Terimler Sözlüğü"
            : "Influencer Marketing & UGC Glossary"}
        </h1>
        <p className="geo-summary mt-3 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {isTr
            ? "Markalar ve içerik üreticileri için UGC, barter, Paid Ads lisansı, Ticaret Bakanlığı #reklam etiketi, emanet ödeme ve %85 yayıncı payı dahil 14 temel kavramın doğrudan yanıtları."
            : "Concise definitions for 14 key creator-economy concepts including UGC, product barter, paid ads licensing, ad disclosure compliance, bank escrow, and 85% creator payout splits."}
        </p>
      </div>

      {/* Quick Anchor Index */}
      <nav
        aria-label={isTr ? "Terim dizini" : "Term index"}
        className="mt-6 flex flex-wrap gap-2"
      >
        {INFLUENCER_GLOSSARY_TERMS.map((item) => (
          <a
            key={item.slug}
            href={`#${item.slug}`}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
          >
            {isTr ? item.termTr.split(" (")[0] : item.termEn.split(" (")[0]}
          </a>
        ))}
      </nav>

      <div className="mt-8 space-y-5">
        {INFLUENCER_GLOSSARY_TERMS.map((item) => {
          const relatedHref = isTr ? item.relatedPathTr : item.relatedPathEn;
          const relatedLabel = isTr
            ? item.relatedLabelTr
            : item.relatedLabelEn;
          return (
            <section
              key={item.slug}
              id={item.slug}
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                  {isTr ? item.categoryTr : item.categoryEn}
                </span>
                <a
                  href={`#${item.slug}`}
                  className="text-xs font-medium text-slate-400 hover:text-indigo-600"
                >
                  #{item.slug}
                </a>
              </div>
              <h2 className="mt-2 text-lg font-extrabold text-slate-900">
                {isTr ? item.termTr : item.termEn}
              </h2>
              <p className="geo-answer mt-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5 text-sm font-medium leading-relaxed text-slate-900">
                <dfn className="not-italic font-semibold">
                  {isTr ? item.shortAnswerTr : item.shortAnswerEn}
                </dfn>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {isTr ? item.detailTr : item.detailEn}
              </p>
              {relatedHref && relatedLabel ? (
                <div className="mt-4">
                  <Link
                    href={relatedHref}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    <span>{relatedLabel}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <section className="mt-10 rounded-2xl border border-indigo-100 bg-indigo-50 p-6">
        <h2 className="text-base font-extrabold text-indigo-950">
          {isTr
            ? "Kampanyaya Hazır mısınız?"
            : "Ready to Launch a Collaboration?"}
        </h2>
        <p className="mt-1 text-sm text-indigo-900/80">
          {isTr
            ? "Modelleri karşılaştırın veya web sitenizi ücretsiz tarayarak hazır kampanya brief'i alın."
            : "Compare collaboration models or scan your website for a ready brief."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-bold">
          <Link
            href={localizedPath(locale, "compare")}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
          >
            {isTr ? "Platform & Model Karşılaştırması" : "Compare Models"}
          </Link>
          <Link
            href={localizedPath(locale, "brandScan")}
            className="rounded-xl border border-indigo-300 bg-white px-4 py-2 text-indigo-900 hover:bg-indigo-100/50"
          >
            {isTr ? "Ücretsiz Marka Tarama" : "Free Brand Scan"}
          </Link>
        </div>
      </section>
    </div>
  );
}
