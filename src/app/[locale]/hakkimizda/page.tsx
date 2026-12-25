import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CheckCircle2, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { LEGAL_DOCUMENTS } from "@/lib/data/blogAndLegal";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import { buildBreadcrumbJsonLd } from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata, SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const isTurkish = locale === "tr";

  return buildBilingualPageMetadata({
    title: isTurkish
      ? `Hakkımızda — ${COMPANY_INFO.shortName} Kuruluşu`
      : `About Us — Operated by ${COMPANY_INFO.shortName}`,
    description: isTurkish
      ? `InfluNex, ${COMPANY_INFO.displayTitle} kuruluşudur. Türkiye'nin 81 ilinde markaları influencer ve UGC üreticileriyle buluşturur.`
      : `InfluNex is operated by ${COMPANY_INFO.displayTitle} (Adana), connecting brands with Instagram, TikTok, YouTube & UGC creators.`,
    trPath: "/tr/hakkimizda",
    enPath: "/en/about",
    locale,
  });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const isTurkish = locale === "tr";
  const pagePath = localizedPath(locale, "about");

  const aboutPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${SITE_BASE_URL}${pagePath}#aboutpage`,
    url: `${SITE_BASE_URL}${pagePath}`,
    name: isTurkish
      ? `InfluNex Hakkımızda — ${COMPANY_INFO.displayTitle}`
      : `About InfluNex — ${COMPANY_INFO.displayTitle}`,
    description: isTurkish
      ? `InfluNex, ${COMPANY_INFO.displayTitle} kuruluşudur.`
      : `InfluNex is operated by ${COMPANY_INFO.displayTitle}.`,
    mainEntity: { "@id": `${SITE_BASE_URL}/#organization` },
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    { name: isTurkish ? "Hakkımızda" : "About Us", path: pagePath },
  ]);

  const principles = isTurkish
    ? [
        {
          title: "Şeffaf ve Adil Kazanç Modeli",
          body: "Yayıncılar paket fiyatlarını kendileri belirler ve tamamlanan işin %85'ini alır. Reklamveren yalnızca ekranda gördüğü tutarı öder; abonelik veya gizli komisyon yoktur.",
        },
        {
          title: "Gerçek Profiller & Doğrulanabilir Veriler",
          body: "Vitrinde yalnızca gerçek üreticiler listelenir. Takipçi ve performans alanlarında API, yönetici ve beyan kaynağı açıkça gösterilir; yapay şişirme yapılmaz.",
        },
        {
          title: "Güvenli Süreç & Mevzuat Uyumu",
          body: "Ödeme ve içerik onayları denetim iziyle korunur. Tüm yayınlar Ticaret Bakanlığı #reklam / #işbirliği ilkelerine uygun şekilde yürütülür.",
        },
      ]
    : [
        {
          title: "Transparent Marketplace Economics",
          body: "Creators set their own package prices and keep 85% upon job completion. Brands pay only the listed amount with zero subscriptions or hidden fees.",
        },
        {
          title: "Authentic Profiles & Clear Attribution",
          body: "Only real creators appear in the live directory. Every metric labels whether it is API-verified, admin-verified, or creator-declared.",
        },
        {
          title: "Protected Escrow & Regulatory Compliance",
          body: "Payments, approvals, and revision history are tracked with immutable audit logs and mandatory ad-disclosure verification.",
        },
      ];

  const registryRows = isTurkish
    ? [
        { label: "Platform Adı", value: COMPANY_INFO.brandName },
        { label: "Ticaret Unvanı", value: COMPANY_INFO.legalTitle },
        { label: "İşe Başlama / Kuruluş Tarihi", value: COMPANY_INFO.foundedDateTr },
        { label: "Vergi Dairesi", value: `${COMPANY_INFO.taxOffice} Vergi Dairesi` },
        { label: "Vergi Kimlik No (VKN)", value: COMPANY_INFO.taxNumber },
        { label: "Vergi Türü", value: COMPANY_INFO.taxType },
        { label: "Merkez Adresi", value: COMPANY_INFO.addressTr },
      ]
    : [
        { label: "Brand / Platform", value: COMPANY_INFO.brandName },
        { label: "Legal Entity", value: COMPANY_INFO.legalTitle },
        { label: "Established", value: COMPANY_INFO.foundedDateTr },
        { label: "Tax Office", value: `${COMPANY_INFO.taxOffice} Tax Office (Adana)` },
        { label: "Tax ID (VKN)", value: COMPANY_INFO.taxNumber },
        { label: "Tax Regime", value: "Corporate Tax (Kurumlar Vergisi)" },
        { label: "Headquarters", value: `${COMPANY_INFO.addressTr}, Türkiye` },
      ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={aboutPageJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {isTurkish ? "Hakkımızda" : "About Us"}
        </span>
      </nav>

      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-8 text-white shadow-sm sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
          <Building2 size={14} aria-hidden="true" />
          <span>
            {isTurkish
              ? `${COMPANY_INFO.shortName} Kuruluşudur`
              : `A ${COMPANY_INFO.shortName} Enterprise`}
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {isTurkish ? "InfluNex Hakkımızda" : "About InfluNex"}
        </h1>

        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-200 sm:text-lg">
          {isTurkish ? (
            <>
              <strong>InfluNex</strong>,{" "}
              <strong>{COMPANY_INFO.displayTitle}</strong> kuruluşudur. 28 Mart
              2016&apos;dan bu yana ticari faaliyetini sürdüren şirketimizin
              dijital reklam ve içerik pazarlaması alanındaki pazaryeri
              platformu olarak; Türkiye&apos;deki ve dünyadaki markaları
              doğrulanmış Instagram, TikTok, YouTube influencer&apos;ları ve UGC
              içerik üreticileriyle şeffaf koşullarda buluşturur.
            </>
          ) : (
            <>
              <strong>InfluNex</strong> is operated by{" "}
              <strong>{COMPANY_INFO.displayTitle}</strong>, an established
              Turkish limited company active since March 28, 2016 in Adana. As
              our creator economy marketplace, InfluNex connects brands directly
              with verified Instagram, TikTok, YouTube influencers and UGC
              creators under transparent pricing and payout rules.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={localizedPath(locale, "creators")}
            className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
          >
            {isTurkish ? "Influencer Vitrini" : "Explore Creators"}
          </Link>
          <Link
            href={localizedPath(locale, "howItWorks")}
            className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
          >
            {isTurkish ? "Nasıl Çalışır?" : "How It Works"}
          </Link>
        </div>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
        {principles.map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center gap-2 text-indigo-700">
              <CheckCircle2 size={18} aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              {item.body}
            </p>
          </div>
        ))}
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={20} className="text-indigo-700" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900">
            {isTurkish
              ? "Resmi Şirket ve Ticari Künye Bilgileri"
              : "Official Corporate & Tax Registry"}
          </h2>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          {isTurkish
            ? `InfluNex platformunun tüm ticari faaliyetleri, sözleşme süreçleri ve mali yükümlülükleri ${COMPANY_INFO.displayTitle} bünyesinde yürütülmektedir.`
            : `All commercial operations, invoicing, and contractual obligations of InfluNex are managed by ${COMPANY_INFO.displayTitle}.`}
        </p>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {registryRows.map((row) => (
            <div
              key={row.label}
              className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3.5"
            >
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {row.label}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-5 text-sm text-slate-700">
          <a
            href={`mailto:${SITE_CONTACT.email}`}
            className="inline-flex items-center gap-1.5 font-medium hover:text-indigo-600"
          >
            <Mail size={15} aria-hidden="true" />
            <span>{SITE_CONTACT.email}</span>
          </a>
          <a
            href={SITE_CONTACT.telHref}
            className="inline-flex items-center gap-1.5 font-medium hover:text-indigo-600"
          >
            <Phone size={15} aria-hidden="true" />
            <span>{SITE_CONTACT.phoneDisplay}</span>
          </a>
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <MapPin size={15} aria-hidden="true" />
            <span>
              {COMPANY_INFO.district} / {COMPANY_INFO.city}
            </span>
          </span>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          {isTurkish ? (
            <>
              Web tasarım{" "}
              <a
                href={COMPANY_INFO.webDesignUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-indigo-700 hover:underline"
              >
                {COMPANY_INFO.webDesignBy}
              </a>{" "}
              tarafından yapılmıştır.
            </>
          ) : (
            <>
              Web design by{" "}
              <a
                href={COMPANY_INFO.webDesignUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-indigo-700 hover:underline"
              >
                {COMPANY_INFO.webDesignBy}
              </a>
              .
            </>
          )}
        </p>
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
          {isTurkish ? "Kurumsal ve Hukuki Belgeler" : "Corporate & Legal Policies"}
        </h2>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          {LEGAL_DOCUMENTS.map((doc) => (
            <Link
              key={doc.slug}
              href={`/${locale}/hukuki/${doc.slug}`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
            >
              {isTurkish ? doc.titleTr : doc.titleEn}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
