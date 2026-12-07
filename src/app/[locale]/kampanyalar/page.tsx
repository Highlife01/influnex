import type { Metadata } from "next";
import Link from "next/link";
import { getLiveOpenCampaigns } from "@/lib/data/liveStore";
import {
  calculateCommissionBreakdown,
  formatMinorUnits,
} from "@/lib/finance/commission";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import { buildHreflangAlternates } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title:
      locale === "tr"
        ? "Açık Influencer ve UGC Reklam Kampanyaları"
        : "Open Influencer & UGC Advertising Campaigns",
    description:
      locale === "tr"
        ? "Markaların yayınladığı açık reklam kampanyalarını, kapsam ve kullanım haklarını inceleyin; ücretsiz brief hazırlayın veya teklif verin."
        : "Browse open brand campaigns, usage rights, and commission breakdowns, or apply for free.",
    alternates: buildHreflangAlternates(
      "/tr/kampanyalar",
      "/en/campaigns",
      locale
    ),
  };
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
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
              ? "Kampanya oluşturmak ve teklif vermek tamamen ücretsizdir. %15 platform komisyonu yalnızca tamamlanan siparişin vergi hariç brüt tutarı üzerinden hesaplanır."
              : "Creating campaigns and submitting proposals is 100% free. The 15% platform fee applies only to completed orders based on the tax-exclusive gross amount."}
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
            const breakdown = calculateCommissionBreakdown(
              cmp.budgetMinorUnits,
              cmp.currency
            );
            return (
              <article
                key={cmp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-900">
                      {cmp.brandName}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 font-bold text-slate-900">
                      {locale === "tr" ? "Brüt Bütçe:" : "Gross Budget:"}{" "}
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
                    <div>
                      <dt className="inline font-semibold">
                        {locale === "tr" ? "Hedef Kitle: " : "Target Audience: "}
                      </dt>
                      <dd className="inline">{cmp.targetAudience}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold">
                        {locale === "tr" ? "Kullanım Hakları: " : "Usage Rights: "}
                      </dt>
                      <dd className="inline">{cmp.usageRights}</dd>
                    </div>
                    <div className="border-t border-slate-200 pt-1.5">
                      <dt className="inline font-semibold">
                        {locale === "tr"
                          ? "%15 Platform Komisyonu: "
                          : "15% Platform Fee: "}
                      </dt>
                      <dd className="inline font-bold text-indigo-800">
                        {formatMinorUnits(
                          breakdown.platformCommissionMinorUnits
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold">
                        {locale === "tr"
                          ? "%85 Üretici Brüt Payı (Vergi/Stopaj Öncesi): "
                          : "85% Creator Gross Payout (Pre-Tax): "}
                      </dt>
                      <dd className="inline font-bold text-emerald-800">
                        {formatMinorUnits(breakdown.creatorNetPayoutMinorUnits)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                  <span className="text-slate-500">
                    {locale === "tr" ? "Hedef Teslim:" : "Target Delivery:"}{" "}
                    {cmp.deliveryDeadline}
                  </span>
                  <Link
                    href={`/${locale}/yayinci/panel?tab=campaigns&campaignId=${encodeURIComponent(cmp.id)}`}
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
