import type { Metadata } from "next";
import Link from "next/link";
import { getLiveOpenCampaigns } from "@/lib/data/liveStore";
import {
  calculateCommissionBreakdown,
  formatMinorUnits,
} from "@/lib/finance/commission";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import { JsonLd } from "@/components/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata, SITE_BASE_URL } from "@/lib/seo/routeRegistry";
import {
  CAMPAIGN_TYPE_LABELS,
  type CampaignType,
} from "@/lib/types/domain";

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
        ? "Açık Influencer ve UGC Reklam Kampanyaları"
        : "Open Influencer & UGC Advertising Campaigns",
    description:
      locale === "tr"
        ? "Markaların yayınladığı açık reklam kampanyalarını, kapsam ve kullanım haklarını inceleyin; ücretsiz brief hazırlayın veya teklif verin."
        : "Browse open influencer and UGC campaigns, review budgets and usage rights, and apply for free. Creators keep 85% and brands pay zero listing fees.",
    trPath: "/tr/kampanyalar",
    enPath: "/en/campaigns",
    locale,
  });
}

export default async function CampaignsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const signupHref = localizedPath(locale, "signup");
  const campaigns = await getLiveOpenCampaigns();
  const pagePath = locale === "tr" ? "/tr/kampanyalar" : "/en/campaigns";
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_BASE_URL}${pagePath}#campaigns`,
    url: `${SITE_BASE_URL}${pagePath}`,
    name:
      locale === "tr"
        ? "Açık Influencer ve UGC Reklam Kampanyaları"
        : "Open Influencer & UGC Advertising Campaigns",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: campaigns.length,
      itemListElement: campaigns.slice(0, 20).map((cmp, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `${cmp.brandName} — ${cmp.title}`,
        url: `${SITE_BASE_URL}${pagePath}`,
      })),
    },
  };
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "Açık Kampanyalar" : "Campaigns",
      path: pagePath,
    },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question:
        locale === "tr"
          ? "Markalar kampanya ilanı açmak için ücret öder mi?"
          : "Do brands pay a listing fee to post campaigns?",
      answer:
        locale === "tr"
          ? "Hayır. Üyelik, brief oluşturma ve yayıncılardan teklif toplama tamamen ücretsizdir. Ön ödemeli kampanya bütçesinde tutar onaylı havuzda korunur ve yayıncı iş bitiminde %85'ini alır."
          : "No. Membership, campaign briefs, and collecting creator proposals are 100% free.",
    },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-800">
            {locale === "tr"
              ? "%0 İlan Ücreti • %85 Influencer Hakedişi"
              : "0% Listing Fee • 85% Creator Payout"}
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            {locale === "tr"
              ? "Açık Reklam Kampanyaları ve Brief Fırsatları"
              : "Open Advertising Campaigns & Brand Briefs"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {locale === "tr"
              ? "Kampanya açmak ve teklif vermek ücretsizdir. Marka bütçede gördüğü tutarı ayırır. İş tamamlanınca yayıncı bu bedelin %85'ini alır."
              : "Posting a campaign and sending a proposal are free. The brand sets aside the budget shown. The creator keeps 85% when the job is done."}
          </p>
        </div>
        <Link
          href={`${signupHref}?role=ADVERTISER`}
          className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-xs hover:bg-indigo-700"
        >
          {locale === "tr"
            ? "+ Ücretsiz Kampanya & Brief Oluştur"
            : "+ Post Free Campaign Brief"}
        </Link>
      </div>

      {campaigns.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {campaigns.map((cmp) => {
            const cmpType: CampaignType = cmp.campaignType || "PAID";
            const typeMeta = CAMPAIGN_TYPE_LABELS[cmpType] || CAMPAIGN_TYPE_LABELS.PAID;
            const isBarterType = cmpType === "PRODUCT" || cmpType === "EXPERIENCE";
            const displayBudgetMinor =
              cmp.fundingModel === "PREPAID" &&
              typeof cmp.remainingAmountMinorUnits === "number"
                ? cmp.remainingAmountMinorUnits
                : cmp.budgetMinorUnits;
            const breakdown = calculateCommissionBreakdown(
              displayBudgetMinor,
              cmp.currency
            );
            const typeBadgeClass = isBarterType
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : cmpType === "UGC" || cmpType === "HYBRID"
                ? "border-violet-200 bg-violet-50 text-violet-900"
                : cmpType === "AFFILIATE"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-slate-100 text-slate-800";

            return (
              <article
                key={cmp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-900">
                        {cmp.brandName}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-semibold ${typeBadgeClass}`}
                      >
                        {locale === "tr" ? typeMeta.tr : typeMeta.en}
                      </span>
                      {cmp.fundingModel === "PREPAID" &&
                      cmp.fundingStatus === "FUNDED" ? (
                        <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-extrabold text-emerald-900">
                          {locale === "tr"
                            ? "✓ Bütçesi Garantili"
                            : "✓ Pre-Funded Budget"}
                        </span>
                      ) : null}
                      {cmp.distributionMode === "FOLLOWER_POOL" ? (
                        <span className="rounded-md border border-sky-300 bg-sky-50 px-2 py-0.5 font-extrabold text-sky-900">
                          {locale === "tr"
                            ? "⚖️ Takipçiye Göre Dağıtım"
                            : "⚖️ Follower-Weighted Pool"}
                        </span>
                      ) : null}
                    </div>
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 font-bold text-slate-900">
                      {isBarterType
                        ? locale === "tr"
                          ? "Ürün/Deneyim Değeri:"
                          : "Gift/Exp. Value:"
                        : cmp.fundingModel === "PREPAID" &&
                            typeof cmp.remainingAmountMinorUnits === "number" &&
                            cmp.remainingAmountMinorUnits < cmp.budgetMinorUnits
                          ? locale === "tr"
                            ? `Kalan Bütçe: ${formatMinorUnits(cmp.remainingAmountMinorUnits)} /`
                            : `Remaining: ${formatMinorUnits(cmp.remainingAmountMinorUnits)} /`
                          : locale === "tr"
                            ? "Brüt Bütçe:"
                            : "Gross Budget:"}{" "}
                      {formatMinorUnits(cmp.budgetMinorUnits)}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-lg font-bold text-slate-900">
                    {cmp.title}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {cmp.description}
                  </p>

                  <dl className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                    <div>
                      <dt className="inline font-semibold">
                        {locale === "tr" ? "İstenen Format: " : "Format: "}
                      </dt>
                      <dd className="inline">{cmp.requestedContentType}</dd>
                    </div>
                    {cmp.productDetails ? (
                      <div>
                        <dt className="inline font-semibold">
                          {locale === "tr" ? "Ürün / Deneyim: " : "Product / Experience: "}
                        </dt>
                        <dd className="inline">{cmp.productDetails}</dd>
                      </div>
                    ) : null}
                    {cmp.affiliateCommissionPercent ? (
                      <div>
                        <dt className="inline font-semibold text-emerald-800">
                          {locale === "tr" ? "Satış Payı (Affiliate): " : "Affiliate Share: "}
                        </dt>
                        <dd className="inline font-bold text-emerald-800">
                          %{cmp.affiliateCommissionPercent}
                        </dd>
                      </div>
                    ) : null}
                    {cmp.targetAudience ? (
                      <div>
                        <dt className="inline font-semibold">
                          {locale === "tr" ? "Hedef Kitle: " : "Target Audience: "}
                        </dt>
                        <dd className="inline">{cmp.targetAudience}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="inline font-semibold">
                        {locale === "tr" ? "Kullanım Hakları: " : "Usage Rights: "}
                      </dt>
                      <dd className="inline">{cmp.usageRights}</dd>
                    </div>
                    {cmp.distributionMode === "FOLLOWER_POOL" ? (
                      <div className="border-t border-slate-200 pt-1.5 text-sky-900">
                        <dt className="inline font-semibold">
                          {locale === "tr"
                            ? "Havuz Dağıtım Planı: "
                            : "Pool Distribution: "}
                        </dt>
                        <dd className="inline font-bold">
                          {locale === "tr"
                            ? `%85 Yayıncı Havuzu / %15 Platform • √Takipçi ağırlıklı${
                                cmp.poolUgcAddonMinorUnits &&
                                cmp.poolUgcAddonMinorUnits > 0
                                  ? ` + ${formatMinorUnits(cmp.poolUgcAddonMinorUnits)} UGC ek ücreti`
                                  : ""
                              }`
                            : `85% Creator Pool / 15% Platform • √Follower-weighted${
                                cmp.poolUgcAddonMinorUnits &&
                                cmp.poolUgcAddonMinorUnits > 0
                                  ? ` + ${formatMinorUnits(cmp.poolUgcAddonMinorUnits)} UGC add-on`
                                  : ""
                              }`}
                        </dd>
                      </div>
                    ) : null}
                    {!isBarterType ? (
                      <div className="border-t border-slate-200 pt-1.5">
                        <dt className="inline font-semibold">
                          {locale === "tr"
                            ? cmp.fundingModel === "PREPAID"
                              ? "Havuzdan dağıtılacak net pay: "
                              : "Yayıncının kazancı: "
                            : cmp.fundingModel === "PREPAID"
                              ? "Remaining creator pool payout: "
                              : "Creator earnings: "}
                        </dt>
                        <dd className="inline font-bold text-emerald-800">
                          {formatMinorUnits(breakdown.creatorNetPayoutMinorUnits)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                  <span className="text-slate-500">
                    {locale === "tr" ? "Hedef Teslim:" : "Target Delivery:"}{" "}
                    {cmp.deliveryDeadline || "—"}
                  </span>
                  <Link
                    href={`/${locale}/yayinci/panel?tab=campaigns&campaignId=${encodeURIComponent(cmp.id)}`}
                    rel="nofollow"
                    className="rounded-xl bg-indigo-950 px-4 py-2 font-bold text-white hover:bg-indigo-700"
                  >
                    {locale === "tr" ? "Teklif Ver & Başvur" : "Apply & Propose"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
          <h2 className="text-lg font-bold text-slate-900">
            {locale === "tr"
              ? "Şu anda açık marka kampanyası bekleniyor"
              : "No active open brand campaigns right now"}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            {locale === "tr"
              ? "Ücretsiz marka hesabıyla hemen kampanya brief'i yayınlayabilir veya içerik üreticilerinin doğrulanmış paketlerini keşfedebilirsiniz."
              : "Publish a free campaign brief as a brand or explore verified creator service packages."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href={`${signupHref}?role=ADVERTISER`}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              {locale === "tr" ? "+ Kampanya İlanı Aç" : "+ Create Campaign"}
            </Link>
            <Link
              href={localizedPath(locale, "creators")}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              {locale === "tr" ? "Üreticileri Keşfet" : "Explore Creators"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
