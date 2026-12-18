import Link from "next/link";
import { CheckCircle2, Scale, XCircle } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { formatMinorUnits } from "@/lib/finance/commission";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBreadcrumbJsonLd,
  buildDatasetJsonLd,
  buildFaqJsonLd,
  buildSpeakableWebPageJsonLd,
} from "@/lib/seo/jsonLd";
import { getLiveMarketplaceGeoStats } from "@/lib/seo/marketplaceStats";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import type { SupportedLocale } from "@/lib/types/domain";

export function buildComparePageMetadata(locale: SupportedLocale) {
  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "InfluNex vs Ajanslar ve DM: Maliyet Karşılaştırması"
        : "InfluNex vs Agencies & DMs: Cost Comparison",
    description:
      locale === "tr"
        ? "Influencer pazarlama modellerini ve canlı Instagram, TikTok, YouTube, UGC paket fiyat aralıklarını karşılaştırın. %0 marka ek ücreti ve %85 yayıncı kazancı."
        : "Compare creator collaboration models and live Instagram, TikTok, YouTube, and UGC package rates with zero brand surcharges and 85% creator payouts.",
    trPath: "/tr/karsilastirma",
    enPath: "/en/compare",
    locale,
  });
}

export async function CompareHubView({ locale }: { locale: SupportedLocale }) {
  const isTr = locale === "tr";
  const pagePath = localizedPath(locale, "compare");
  const stats = await getLiveMarketplaceGeoStats();

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: isTr ? "Karşılaştırma Rehberi" : "Comparison Guide",
      path: pagePath,
    },
  ]);

  const speakableJsonLd = buildSpeakableWebPageJsonLd({
    name: isTr
      ? "InfluNex vs Ajanslar vs Bireysel DM — İş Birliği ve Format Karşılaştırması"
      : "InfluNex vs Agencies vs Direct DM — Model & Format Comparison",
    description: isTr
      ? "Şeffaf %85 yayıncı payı, sıfır ekstra marka faturası, emanet ödeme ve canlı Instagram, TikTok, YouTube ve UGC format kıyaslaması."
      : "Side-by-side comparison of marketplace escrow, traditional agencies, direct DMs, and live Instagram, TikTok, YouTube, and UGC deliverables.",
    path: pagePath,
    locale,
    cssSelectors: ["h1", ".geo-summary", ".geo-answer"],
  });

  const datasetJsonLd = buildDatasetJsonLd({
    name: isTr
      ? "InfluNex Canlı Platform Fiyat & Teslimat Karşılaştırma Veri Seti"
      : "InfluNex Live Platform Rate & Delivery Comparison Dataset",
    description: isTr
      ? "Instagram, TikTok, YouTube ve UGC içerik türleri için gerçek aktif paketlerden hesaplanan minimum, medyan, maksimum tutar ve ortalama teslim süresi özeti."
      : "Real-time min, median, max package pricing and delivery timelines across Instagram, TikTok, YouTube, and UGC.",
    path: pagePath,
    locale,
    dateModified: stats.latestUpdatedAt,
    variablesMeasured: [
      "Platform creator count",
      "Active package count",
      "Minimum package price (TRY)",
      "Median package price (TRY)",
      "Maximum package price (TRY)",
      "Average delivery days",
    ],
    distributionJsonPath: "/geo-facts.json",
  });

  const faqs = isTr
    ? [
        {
          question:
            "InfluNex ile çalışmak klasik influencer ajansına göre ne kadar maliyet avantajı sağlar?",
          answer:
            "Klasik ajanslarda paket bütçesinin üzerine %20 ila %40 yönetim ücreti ve abonelik bedelleri eklenebilir. InfluNex'te yayıncı fiyatını belirler, marka yalnızca ekrandaki fiyatı öder (ekstra fatura veya abonelik yoktur) ve iş tamamlanınca tutarın %85'i doğrudan yayıncıya kalır.",
        },
        {
          question:
            "DM üzerinden doğrudan anlaşma yerine neden InfluNex sipariş odası kullanılmalı?",
          answer:
            "Bireysel DM anlaşmalarında ödeme sonrası içerik gecikmesi, revizyon uyuşmazlığı ve #reklam etiketi ihlali riskleri markayı ve yayıncıyı korumasız bırakır. InfluNex sipariş snapshot'ı fiyat, revizyon, kullanım izni ve banka emanetini kayıt altına alır.",
        },
        {
          question:
            "Instagram Reels mi yoksa markaya özel UGC videosu mu seçmeliyim?",
          answer:
            "Yayıncının kendi kitlesine organik erişim ve sosyal kanıt istiyorsanız Instagram Reels veya TikTok yayını; kendi Meta/TikTok reklam yöneticinizde farklı kancalarla A/B test etmek istiyorsanız markaya özel UGC videosu seçmeniz daha verimlidir.",
        },
      ]
    : [
        {
          question:
            "How does InfluNex pricing differ from traditional influencer agencies?",
          answer:
            "Agencies frequently charge monthly retainers or add 20%–40% management markups on top of creator fees. On InfluNex, brands pay the creator's listed package price with zero extra invoices, and creators keep 85% upon delivery.",
        },
        {
          question:
            "Why use InfluNex escrow instead of negotiating via direct Instagram DM?",
          answer:
            "Direct DMs lack immutable deliverable snapshots, #reklam compliance checks, and payment protection. InfluNex holds bank-verified funds safely until content is reviewed, disclosed, and published.",
        },
        {
          question:
            "Should a brand choose Instagram Reels or dedicated UGC ad videos?",
          answer:
            "Choose Instagram Reels or TikTok when you want organic creator reach on their own feed; choose UGC when you need high-converting ad creative licensed for your brand's paid ad accounts.",
        },
      ];

  const comparisonRows = [
    {
      criterion: isTr ? "Markaya Ek Komisyon / Ajans Payı" : "Brand Surcharge",
      influnex: isTr ? "0 TL (Ekstra fatura yok)" : "TRY 0 (Nothing on top)",
      agency: isTr ? "%20 – %40 yönetim ücreti" : "20% – 40% agency markup",
      dm: isTr ? "Görünürde yok, sürpriz ekler" : "Unstructured terms",
      influnexGood: true,
    },
    {
      criterion: isTr ? "Yayıncının Eline Geçen Pay" : "Creator Net Payout",
      influnex: isTr
        ? "%85 standart (yönetim indirimiyle %85–%100)"
        : "85% standard (up to 100% with custom admin rate)",
      agency: isTr ? "%50 – %70 (kesintiler sonrası)" : "50% – 70% after cuts",
      dm: isTr ? "%100 ancak tahsilat riski" : "Unprotected collection",
      influnexGood: true,
    },
    {
      criterion: isTr
        ? "Taban Fiyat & Özel Teklif Değerlendirme"
        : "Category Floor & Custom Offer Review",
      influnex: isTr
        ? `${INITIAL_CATEGORIES.length} kategoride taban fiyat + Marka → Admin → Yayıncı onayı`
        : `${INITIAL_CATEGORIES.length} categories + Brand → Admin → Creator offer flow`,
      agency: isTr ? "Kapalı pazarlık, belirsiz fiyat" : "Opaque negotiation",
      dm: isTr ? "Korunmasız pazarlık" : "Unstructured DMs",
      influnexGood: true,
    },
    {
      criterion: isTr
        ? "Sözleşme, Vergi & TR IBAN Doğrulaması"
        : "Contracts, Tax & IBAN Verification",
      influnex: isTr
        ? "Otomatik sözleşme + Mod-97 IBAN + 20/B & şirket faturası"
        : "Built-in contract + Mod-97 IBAN + tax invoice status",
      agency: isTr ? "Uzun sözleşme & 30–60 gün vade" : "Long contracts, net-30/60",
      dm: isTr ? "Sözleşme / fatura güvencesi yok" : "No legal protection",
      influnexGood: true,
    },
    {
      criterion: isTr ? "Abonelik / İlan Açma Ücreti" : "Subscription / Brief Fee",
      influnex: isTr ? "Tamamen ücretsiz" : "100% Free",
      agency: isTr ? "Aylık retainer / minimum bütçe" : "Monthly retainer required",
      dm: isTr ? "Ücretsiz ama manuel takip" : "Free, high manual effort",
      influnexGood: true,
    },
    {
      criterion: isTr ? "Emanet Ödeme & Dekont Kilidi" : "Escrow & Receipt Guard",
      influnex: isTr ? "Var (İptalde %100 iade)" : "Included (100% refund if unfulfilled)",
      agency: isTr ? "Sözleşmeye bağlı" : "Depends on contract",
      dm: isTr ? "Yok (Önden havale riski)" : "None",
      influnexGood: true,
    },
    {
      criterion: isTr ? "Resmî #reklam / #işbirliği Denetimi" : "Mandatory Ad Disclosure",
      influnex: isTr ? "Sipariş kapanışında zorunlu kontrol" : "Enforced before completion",
      agency: isTr ? "Manuel kontrol" : "Manual review",
      dm: isTr ? "Unutulma riski yüksek" : "Often missed",
      influnexGood: true,
    },
    {
      criterion: isTr ? "Veri Doğrulama Etiketi" : "Metric Attribution",
      influnex: "API_VERIFIED / ADMIN_VERIFIED / USER_DECLARED",
      agency: isTr ? "Genelde PDF ekran görüntüsü" : "Static screenshots",
      dm: isTr ? "Beyana dayalı" : "Unverified",
      influnexGood: true,
    },
    {
      criterion: isTr ? "Çoklu Üreticiye Takipçi Bazlı Havuz" : "Follower-Weighted Multi-Creator Pool",
      influnex: isTr ? "Ön ödemeli havuzda tek tık dağıtım" : "Supported in prepaid pools",
      agency: isTr ? "Manuel Excel paylaşımı" : "Manual spreadsheets",
      dm: isTr ? "Mümkün değil" : "Not available",
      influnexGood: true,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={speakableJsonLd} />
      <JsonLd data={datasetJsonLd} />
      <JsonLd data={buildFaqJsonLd(faqs)} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {isTr ? "Model & Format Karşılaştırması" : "Comparison Hub"}
        </span>
      </nav>

      <div className="mt-5 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-8 text-white">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
          <Scale size={14} aria-hidden="true" />
          {isTr ? "Şeffaf Pazar Kıyaslaması" : "Transparent Market Comparison"}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {isTr
            ? "InfluNex vs Ajanslar vs Bireysel DM: Hangisi Daha Verimli?"
            : "InfluNex vs Agencies vs Direct DMs: Model & Format Comparison"}
        </h1>
        <p className="geo-summary mt-3 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {isTr
            ? "Influencer ve UGC bütçenizi planlarken komisyon yükünü, sözleşme güvenliğini, ödeme korumasını ve canlı platform fiyat aralıklarını tek tabloda karşılaştırın."
            : "Compare fee transparency, contract safety, escrow protection, and real platform rates across Instagram, TikTok, YouTube, and UGC."}
        </p>
      </div>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-extrabold text-slate-900">
          {isTr
            ? "1. İş Birliği Kanalları Karşılaştırması"
            : "1. Collaboration Channel Comparison"}
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 pr-4">
                  {isTr ? "Kriter" : "Criterion"}
                </th>
                <th className="py-3 pr-4 text-indigo-700">InfluNex</th>
                <th className="py-3 pr-4">
                  {isTr ? "Klasik Ajans" : "Traditional Agency"}
                </th>
                <th className="py-3">
                  {isTr ? "Bireysel DM / WhatsApp" : "Direct DM"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparisonRows.map((row) => (
                <tr key={row.criterion}>
                  <td className="py-3.5 pr-4 font-semibold text-slate-900">
                    {row.criterion}
                  </td>
                  <td className="py-3.5 pr-4 font-semibold text-emerald-700">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
                      {row.influnex}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">{row.agency}</td>
                  <td className="py-3.5 text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <XCircle size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                      {row.dm}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-slate-900">
            {isTr
              ? "2. Canlı Platform & Format Fiyat Kıyaslaması (Gerçek Paketlerden)"
              : "2. Live Platform Rate Benchmarks (From Active Packages)"}
          </h2>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {isTr
              ? `${stats.activePackageCount} aktif paket analiz edildi`
              : `${stats.activePackageCount} active packages analyzed`}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {isTr
            ? "Bu tablodaki tutarlar ve teslimat süreleri doğrudan canlı Firestore paketlerinden hesaplanır; henüz paketi olmayan platformlarda tahmin yazılmaz."
            : "Figures below are calculated exclusively from real active packages in Firestore without synthetic estimates."}
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 pr-4">Platform</th>
                <th className="py-3 pr-4">
                  {isTr ? "Onaylı Üretici" : "Creators"}
                </th>
                <th className="py-3 pr-4">
                  {isTr ? "Aktif Paket" : "Packages"}
                </th>
                <th className="py-3 pr-4">
                  {isTr ? "Min / Medyan Fiyat" : "Min / Median"}
                </th>
                <th className="py-3">
                  {isTr ? "Ort. Teslim" : "Avg Delivery"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.platformBenchmarks.map((b) => (
                <tr key={b.platform}>
                  <td className="py-3.5 pr-4 font-bold text-slate-900">
                    <Link
                      href={`${localizedPath(locale, "creators")}/${b.slug}`}
                      className="text-indigo-700 hover:underline"
                    >
                      {isTr ? b.labelTr : b.labelEn}
                    </Link>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-700">{b.creatorCount}</td>
                  <td className="py-3.5 pr-4 text-slate-700">{b.packageCount}</td>
                  <td className="py-3.5 pr-4 font-semibold text-emerald-700">
                    {b.minPriceMinorUnits !== null
                      ? `${formatMinorUnits(b.minPriceMinorUnits)}${b.medianPriceMinorUnits ? ` / ${formatMinorUnits(b.medianPriceMinorUnits)}` : ""}`
                      : "—"}
                  </td>
                  <td className="py-3.5 text-slate-600">
                    {b.avgDeliveryDays !== null
                      ? `${b.avgDeliveryDays} ${isTr ? "gün" : "days"}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8 space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900">
          {isTr ? "Sık Sorulan Karşılaştırma Soruları" : "Comparison FAQ"}
        </h2>
        {faqs.map((f) => (
          <div
            key={f.question}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h3 className="text-sm font-bold text-slate-900">{f.question}</h3>
            <p className="geo-answer mt-1.5 text-sm leading-relaxed text-slate-600">
              {f.answer}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
