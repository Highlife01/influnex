import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SERVICE_TEMPLATES } from "@/lib/data/catalog";
import { getLiveServicesByTypeSlug } from "@/lib/data/liveStore";
import {
  calculateCommissionBreakdown,
  formatMinorUnits,
} from "@/lib/finance/commission";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildServicePageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import { JsonLd } from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const lowerSlug = slug.toLowerCase();
  const tpl = SERVICE_TEMPLATES.find(
    (s) => s.slug === lowerSlug || s.slugEn === lowerSlug
  );
  if (!tpl) {
    return { title: "Bulunamadı", robots: { index: false, follow: false } };
  }
  const matchingServices = await getLiveServicesByTypeSlug(tpl.slug);
  const title =
    locale === "tr"
      ? `${tpl.nameTr} Reklam Hizmeti ve Fiyatları`
      : `${tpl.nameEn} Ad Services & Rates`;
  const description =
    locale === "tr"
      ? `${tpl.nameTr}: ${tpl.descriptionTr} Paket fiyatını marka öder, yayıncı iş tamamlanınca bu bedelin %85'ini alır.`
      : `${tpl.nameEn}: ${tpl.descriptionEn} Brands pay the listed price and creators keep 85%.`;

  return buildBilingualPageMetadata({
    title,
    description,
    trPath: `/tr/hizmetler/${tpl.slug}`,
    enPath: `/en/hizmetler/${tpl.slugEn}`,
    locale,
    indexable: matchingServices.length > 0,
  });
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const creatorsBase = localizedPath(locale, "creators");
  const lowerSlug = slug.toLowerCase();
  const tpl = SERVICE_TEMPLATES.find(
    (s) => s.slug === lowerSlug || s.slugEn === lowerSlug
  );
  if (!tpl) notFound();

  const matchingServices = await getLiveServicesByTypeSlug(tpl.slug);
  const pagePath =
    locale === "tr" ? `/tr/hizmetler/${tpl.slug}` : `/en/hizmetler/${tpl.slugEn}`;
  const serviceTitle =
    locale === "tr" ? `${tpl.nameTr} Reklam Hizmeti` : `${tpl.nameEn} Ad Service`;
  const serviceDesc = locale === "tr" ? tpl.descriptionTr : tpl.descriptionEn;
  const serviceJsonLd = buildServicePageJsonLd({
    title: serviceTitle,
    description: serviceDesc,
    path: pagePath,
    services: matchingServices,
    locale,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "Hizmetler" : "Services",
      path: creatorsBase,
    },
    { name: locale === "tr" ? tpl.nameTr : tpl.nameEn, path: pagePath },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question:
        locale === "tr"
          ? `${tpl.nameTr} paketi fiyatı nasıl belirlenir?`
          : `How are ${tpl.nameEn} package prices set?`,
      answer:
        locale === "tr"
          ? `${tpl.nameTr} fiyatını her içerik üreticisi kendisi belirler. Marka ekranda gördüğü tutarı öder, iş tamamlanınca üretici %85 hakediş alır.`
          : `Each creator sets their own ${tpl.nameEn} package rate. Brands pay the listed price and creators keep 85% after approval.`,
    },
    {
      question:
        locale === "tr"
          ? `${tpl.nameTr} iş birliğinde telif ve #reklam uyumu sağlanıyor mu?`
          : `Are usage rights and ad disclosures included for ${tpl.nameEn}?`,
      answer:
        locale === "tr"
          ? "Evet. Kullanım süresi, kanal kapsamı, ücretli reklam (Paid Ads) izni ve zorunlu #reklam / #işbirliği bildirimi sipariş özetinde sabitlenir."
          : "Yes. Usage duration, channel license, paid ads rights, and mandatory ad disclosures are locked in every order snapshot.",
    },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={serviceJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />

      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
        {tpl.platform}{" "}
        {locale === "tr"
          ? "Hizmet Kategorisi • Onaylı Hizmet Paketleri"
          : "Service Category • Verified Packages"}
      </span>
      <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
        {locale === "tr"
          ? `${tpl.nameTr} Reklam Hizmetleri ve Fiyatları`
          : `${tpl.nameEn} Ad Services & Rates`}
      </h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-600">
        {locale === "tr" ? tpl.descriptionTr : tpl.descriptionEn}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        {matchingServices.map((srv) => {
          const breakdown = calculateCommissionBreakdown(
            srv.priceMinorUnits,
            srv.currency
          );
          return (
            <article
              key={srv.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
            >
              <div className="flex items-center justify-between text-xs">
                <Link
                  href={`${creatorsBase}/${srv.creatorUsername}`}
                  className="font-bold text-indigo-600 hover:underline"
                >
                  @{srv.creatorUsername}
                </Link>
                <span className="text-slate-500">
                  {locale === "tr"
                    ? `Teslim: ${srv.deliveryDays} Gün • ${srv.revisionCount} Revizyon`
                    : `Delivery: ${srv.deliveryDays} Days • ${srv.revisionCount} Revisions`}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-bold text-slate-900">
                {locale === "tr" ? srv.titleTr : srv.titleEn || srv.titleTr}
              </h2>
              <p className="mt-1.5 text-xs text-slate-600">
                {locale === "tr"
                  ? srv.descriptionTr
                  : srv.descriptionEn || srv.descriptionTr}
              </p>

              {/* Fixed Unambiguous 2-Column Financial Breakdown */}
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                <div>
                  <span className="block text-[11px] font-medium text-slate-500">
                    {locale === "tr" ? "Markanın ödediği" : "Brand Pays"}
                  </span>
                  <strong className="mt-0.5 block text-sm font-extrabold text-slate-900">
                    {formatMinorUnits(breakdown.grossAmountMinorUnits)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-emerald-700">
                    {locale === "tr"
                      ? "Yayıncının kazancı"
                      : "Creator Keeps (85%)"}
                  </span>
                  <strong className="mt-0.5 block text-sm font-extrabold text-emerald-800">
                    {formatMinorUnits(breakdown.creatorNetPayoutMinorUnits)}
                  </strong>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-[11px] text-slate-500">
                  {locale === "tr"
                    ? "Marka bu fiyatı öder, ek fatura çıkmaz"
                    : "Brands pay the listed price, zero extra fees"}
                </span>
                <Link
                  href={`${creatorsBase}/${srv.creatorUsername}`}
                  className="rounded-xl bg-indigo-950 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  {locale === "tr"
                    ? "Profili ve Kullanım Haklarını Gör →"
                    : "View Profile & Usage Rights →"}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
