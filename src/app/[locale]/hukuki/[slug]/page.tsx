import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { LEGAL_DOCUMENTS } from "@/lib/data/blogAndLegal";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { buildBreadcrumbJsonLd } from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata, SITE_BASE_URL } from "@/lib/seo/routeRegistry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const doc = LEGAL_DOCUMENTS.find((d) => d.slug === slug);
  if (!doc) {
    return { title: "Belge Bulunamadı", robots: { index: false, follow: false } };
  }
  const isLegalApproved = process.env.LEGAL_TERMS_APPROVED === "true";
  const baseTitle = locale === "tr" ? doc.titleTr : doc.titleEn;
  return buildBilingualPageMetadata({
    title: isLegalApproved ? baseTitle : `${baseTitle} (${doc.version})`,
    description:
      locale === "tr"
        ? `InfluNex ${doc.titleTr} metni: KVKK veri güvenliği ilkeleri, şeffaf %85 yayıncı payı kuralları ve Ticaret Bakanlığı reklam mevzuatı bilgilendirmesi.`
        : `InfluNex ${doc.titleEn} covering KVKK data protection standards, transparent 85% creator payout rules, and digital advertising compliance terms.`,
    trPath: `/tr/hukuki/${doc.slug}`,
    enPath: `/en/hukuki/${doc.slug}`,
    locale,
  });
}

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const doc = LEGAL_DOCUMENTS.find((d) => d.slug === slug);
  if (!doc) notFound();

  const isLegalApproved = process.env.LEGAL_TERMS_APPROVED === "true";
  const pagePath = `/${locale}/hukuki/${doc.slug}`;
  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${SITE_BASE_URL}${pagePath}#legal`,
    url: `${SITE_BASE_URL}${pagePath}`,
    name: locale === "tr" ? doc.titleTr : doc.titleEn,
    inLanguage: locale === "tr" ? "tr-TR" : "en-US",
    dateModified: doc.lastUpdated,
    publisher: { "@id": `${SITE_BASE_URL}/#organization` },
  };
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    { name: locale === "tr" ? doc.titleTr : doc.titleEn, path: pagePath },
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={webPageJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {locale === "tr" ? doc.titleTr : doc.titleEn}
        </span>
      </nav>
      {!isLegalApproved ? (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-medium text-amber-900"
        >
          <strong>
            {locale === "tr"
              ? "HUKUKİ UYARI (TASLAK METİN):"
              : "LEGAL NOTICE (DRAFT TEXT):"}
          </strong>{" "}
          {locale === "tr" ? (
            <>
              Bu sayfadaki metin <code>{doc.version}</code> sürüm numaralı
              taslaktır ve şirket hukuk müşavirinin nihai onayı (
              <code>LEGAL_TERMS_APPROVED=true</code>) tamamlanana kadar
              bağlayıcı nihai sözleşme olarak kabul edilemez.
            </>
          ) : (
            <>
              This document (version <code>{doc.version}</code>) is pending final
              counsel sign-off.
            </>
          )}
        </div>
      ) : null}

      <h1 className="text-3xl font-extrabold text-slate-900">
        {locale === "tr" ? doc.titleTr : doc.titleEn}
      </h1>
      <p className="mt-1 text-xs text-slate-500">
        {locale === "tr"
          ? `Sürüm: ${isLegalApproved ? "v1.1" : doc.version} • Son Güncelleme: ${doc.lastUpdated}`
          : `Version: ${isLegalApproved ? "v1.1" : doc.version} • Updated: ${doc.lastUpdated} (Governing text under Turkish Law)`}
      </p>

      <div className="mt-8 space-y-6">
        {doc.sectionsTr.map((sec) => (
          <section
            key={sec.heading}
            className="rounded-2xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-base font-bold text-slate-900">
              {sec.heading}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {sec.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
