import type { Metadata } from "next";
import Link from "next/link";
import { CommissionCalculatorWidget } from "@/components/CommissionCalculatorWidget";
import { JsonLd } from "@/components/JsonLd";
import { formatMinorUnits } from "@/lib/finance/commission";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildDatasetJsonLd,
  buildFaqJsonLd,
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { getLiveMarketplaceGeoStats } from "@/lib/seo/marketplaceStats";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const isTr = locale === "tr";
  return buildBilingualPageMetadata({
    title: isTr
      ? "Influencer Reklam Fiyatları ve Şeffaf Kazanç Modeli"
      : "Influencer Rates: Creator Payout & Brand Pricing",
    description: isTr
      ? "Yayıncı paket fiyatını kendisi belirler, iş bitince %85'ini alır. Marka ekrandaki fiyatı öder; canlı Instagram, TikTok, YouTube ve UGC paket aralıkları."
      : "Creators set their package price and keep 85% upon completion. Brands pay the listed price with zero extras across Instagram, TikTok, YouTube, and UGC.",
    trPath: "/tr/influencer-reklam-fiyatlari",
    enPath: "/en/influencer-reklam-fiyatlari",
    locale,
  });
}

export default async function InfluencerAdPricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const isTr = locale === "tr";
  const pagePath = isTr
    ? "/tr/influencer-reklam-fiyatlari"
    : "/en/influencer-reklam-fiyatlari";
  const stats = await getLiveMarketplaceGeoStats();

  const webPageJsonLd = buildSpeakableWebPageJsonLd({
    name: isTr
      ? "Influencer Reklam Fiyatları ve Şeffaf Kazanç Modeli"
      : "Influencer Rates & Transparent Payout Model",
    description: isTr
      ? "Yayıncı paket fiyatını kendisi belirler ve iş bitince %85'ini alır. Canlı Instagram, TikTok, YouTube ve UGC paket fiyat aralıkları."
      : "Creators set their package price and keep 85% upon job completion. Live Instagram, TikTok, YouTube, and UGC package price benchmarks.",
    path: pagePath,
    locale,
    cssSelectors: ["h1", ".geo-summary", ".geo-answer"],
  });
  const datasetJsonLd = buildDatasetJsonLd({
    name: isTr
      ? "Türkiye Influencer & UGC Reklam Fiyatları Veri Seti (InfluNex Canlı Verisi)"
      : "Türkiye Influencer & UGC Advertising Rates Dataset (InfluNex Live Data)",
    description: isTr
      ? "InfluNex üzerindeki aktif influencer ve UGC hizmet paketlerinden hesaplanan minimum, medyan, maksimum tutar ve ortalama teslim süresi verileri."
      : "Minimum, median, maximum rates and average delivery times calculated strictly from active creator packages on InfluNex.",
    path: pagePath,
    locale,
    dateModified: stats.latestUpdatedAt,
    variablesMeasured: [
      "Platform active creators",
      "Active priced packages",
      "Minimum rate (TRY)",
      "Median rate (TRY)",
      "Maximum rate (TRY)",
    ],
    distributionJsonPath: "/geo-facts.json",
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: isTr ? "Influencer Reklam Fiyatları" : "Influencer Rates",
      path: pagePath,
    },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question: isTr
        ? "Influencer reklam paketinde marka ekstra hizmet bedeli öder mi?"
        : "Does the brand pay any extra fee on top of the package price?",
      answer: isTr
        ? "Hayır. Yayıncı 10.000 TL paket fiyatı koyduğunda marka toplam 10.000 TL öder; iş tamamlandığında yayıncıya 8.500 TL (%85) aktarılır."
        : "No. On a TRY 10,000 package, the brand pays TRY 10,000 in total and the creator earns TRY 8,500 (85%).",
    },
    {
      question: isTr
        ? "Minimum paket ve kampanya bütçesi alt sınırı nedir?"
        : "What are the minimum package and campaign budget thresholds?",
      answer: isTr
        ? "Bireysel yayıncı hizmet paketleri en az 100 TL, reklamveren kampanya ilanları en az 500 TL olarak belirlenebilir."
        : "Creator service packages start from TRY 100 and advertiser campaign budgets start from TRY 500.",
    },
  ]);
  const tiers = [
    {
      order: isTr ? "1.000 TL" : "TRY 1,000",
      payout: isTr ? "850 TL" : "TRY 850",
    },
    {
      order: isTr ? "5.000 TL" : "TRY 5,000",
      payout: isTr ? "4.250 TL" : "TRY 4,250",
    },
    {
      order: isTr ? "10.000 TL" : "TRY 10,000",
      payout: isTr ? "8.500 TL" : "TRY 8,500",
    },
    {
      order: isTr ? "25.000 TL" : "TRY 25,000",
      payout: isTr ? "21.250 TL" : "TRY 21,250",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={webPageJsonLd} />
      <JsonLd data={datasetJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <h1 className="text-3xl font-extrabold text-slate-900">
        {isTr
          ? "Influencer Reklam Fiyatları: Yayıncı Ne Kazanır, Marka Ne Öder?"
          : "Influencer Rates: What the Creator Earns and What the Brand Pays"}
      </h1>
      <p className="geo-summary mt-3 text-sm leading-relaxed text-slate-600">
        {isTr
          ? "Üyelik ve ilan ücretsizdir. Yayıncı paket fiyatını kendisi belirler ve iş tamamlanınca bu bedelin %85'ini alır. Reklamveren ekranda gördüğü fiyatı öder; üzerine ek fatura eklenmez."
          : "Membership and campaign posting are free. Creators set the package price and keep 85% when the job is done. Brands pay the price on screen, with no extra invoice."}
      </p>

      <div className="mt-8">
        <CommissionCalculatorWidget locale={locale} />
      </div>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isTr
              ? "Canlı Pazar Verileri (Platform Bazlı Fiyat Özeti)"
              : "Live Marketplace Benchmarks (Active Packages by Platform)"}
          </h2>
          <Link
            href={localizedPath(locale, "compare")}
            className="text-xs font-bold text-indigo-600 hover:underline"
          >
            {isTr ? "Ajanslarla Karşılaştır →" : "Compare with Agencies →"}
          </Link>
        </div>
        <p className="geo-answer mt-1.5 text-xs text-slate-500">
          {isTr
            ? `Şu anda ${stats.approvedCreatorCount} onaylı yayıncı ve ${stats.activePackageCount} aktif fiyatlı hizmet paketinden gerçek veriler listelenmektedir (gösterilmeyen/eklenmeyen tutarlarda tahmin yazılmaz).`
            : `Live statistics computed strictly from ${stats.approvedCreatorCount} approved creators and ${stats.activePackageCount} active priced packages (no synthetic numbers are shown when packages are absent).`}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5">Platform</th>
                <th className="py-2.5">{isTr ? "Üretici" : "Creators"}</th>
                <th className="py-2.5">{isTr ? "Aktif Paket" : "Packages"}</th>
                <th className="py-2.5">{isTr ? "Min Fiyat" : "Min Price"}</th>
                <th className="py-2.5">{isTr ? "Medyan" : "Median"}</th>
                <th className="py-2.5">{isTr ? "Ort. Teslim" : "Avg Delivery"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {stats.platformBenchmarks.map((row) => (
                <tr key={row.platform}>
                  <td className="py-3 font-bold text-slate-900">
                    <Link
                      href={`${localizedPath(locale, "creators")}/${row.slug}`}
                      className="text-indigo-700 hover:underline"
                    >
                      {isTr ? row.labelTr : row.labelEn}
                    </Link>
                  </td>
                  <td className="py-3 text-slate-700">{row.creatorCount}</td>
                  <td className="py-3 text-slate-700">{row.packageCount}</td>
                  <td className="py-3 font-semibold text-emerald-700">
                    {row.minPriceMinorUnits !== null
                      ? formatMinorUnits(row.minPriceMinorUnits)
                      : "—"}
                  </td>
                  <td className="py-3 text-slate-700">
                    {row.medianPriceMinorUnits !== null
                      ? formatMinorUnits(row.medianPriceMinorUnits)
                      : "—"}
                  </td>
                  <td className="py-3 text-slate-600">
                    {row.avgDeliveryDays !== null
                      ? `${row.avgDeliveryDays} ${isTr ? "gün" : "days"}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">
          {isTr
            ? "Markanın Ödediği ve Yayıncının Kazandığı"
            : "What the Brand Pays and What the Creator Keeps"}
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5">
                  {isTr ? "Markanın ödediği paket" : "Brand pays"}
                </th>
                <th className="py-2.5">
                  {isTr ? "Yayıncıya kalan (%85)" : "Creator keeps (85%)"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {tiers.map((row) => (
                <tr key={row.order}>
                  <td className="py-3 font-bold text-slate-900">{row.order}</td>
                  <td className="py-3 font-bold text-emerald-700">
                    {row.payout}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
