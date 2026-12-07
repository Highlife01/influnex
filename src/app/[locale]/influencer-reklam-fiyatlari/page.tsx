import type { Metadata } from "next";
import { CommissionCalculatorWidget } from "@/components/CommissionCalculatorWidget";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { buildHreflangAlternates } from "@/lib/seo/routeRegistry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const isTr = locale === "tr";
  return {
    title: isTr
      ? "Influencer Reklam Fiyatları: Yayıncı Kazancı ve Marka Bedeli"
      : "Influencer Rates: Creator Earnings and Brand Price | InfluNex",
    description: isTr
      ? "Yayıncı paket fiyatını kendisi belirler ve iş bitince %85'ini alır. Reklamveren gördüğü fiyatı öder, üzerine ek fatura gelmez."
      : "Creators set the package price and keep 85% when the job is done. Brands pay the listed price with nothing added on top.",
    alternates: buildHreflangAlternates(
      "/tr/influencer-reklam-fiyatlari",
      "/en/influencer-reklam-fiyatlari",
      locale
    ),
  };
}

export default async function InfluencerAdPricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const isTr = locale === "tr";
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
      <h1 className="text-3xl font-extrabold text-slate-900">
        {isTr
          ? "Influencer Reklam Fiyatları: Yayıncı Ne Kazanır, Marka Ne Öder?"
          : "Influencer Rates: What the Creator Earns and What the Brand Pays"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        {isTr
          ? "Üyelik ve ilan ücretsizdir. Yayıncı paket fiyatını kendisi belirler ve iş tamamlanınca bu bedelin %85'ini alır. Reklamveren ekranda gördüğü fiyatı öder; üzerine ek fatura eklenmez."
          : "Membership and campaign posting are free. Creators set the package price and keep 85% when the job is done. Brands pay the price on screen, with no extra invoice."}
      </p>

      <div className="mt-8">
        <CommissionCalculatorWidget locale={locale} />
      </div>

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
