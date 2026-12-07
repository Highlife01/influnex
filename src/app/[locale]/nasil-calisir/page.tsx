import type { Metadata } from "next";
import { CommissionCalculatorWidget } from "@/components/CommissionCalculatorWidget";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { buildHreflangAlternates } from "@/lib/seo/routeRegistry";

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
        ? "InfluNex Nasıl Çalışır? Reklamveren ve Influencer Rehberi"
        : "How InfluNex Works — Brand & Creator Guide",
    description:
      locale === "tr"
        ? "Yayıncı paket fiyatını belirler ve işin %85'ini alır. Reklamveren gördüğü fiyatı öder, brief açmak ücretsizdir."
        : "Creators set the package price and keep 85%. Brands pay the listed price, and posting a brief is free.",
    alternates: buildHreflangAlternates(
      "/tr/nasil-calisir",
      "/en/how-it-works",
      locale
    ),
  };
}

export default async function HowItWorksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const isTurkish = locale === "tr";

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-slate-900">
        {isTurkish ? "InfluNex Nasıl Çalışır?" : "How InfluNex Works"}
      </h1>
      <p className="mt-3 text-base text-slate-600">
        {isTurkish
          ? "Yayıncı kendi fiyatını koyar ve tamamlanan işin %85'ini alır. Reklamveren bu fiyatı öder; üyelik, ilan veya ek fatura yoktur."
          : "Creators set their price and keep 85% of a completed job. Brands pay that price, with no membership, listing fee, or extra invoice."}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-indigo-950">
            {isTurkish
              ? "1. Doğrulanmış Profilleri Keşfedin"
              : "1. Discover Verified Creators"}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {isTurkish
              ? "Yayındaki profilleri ve paket fiyatlarını şehir, kategori ve bütçeye göre karşılaştırın. Listede yalnızca gerçek üyeler yer alır."
              : "Compare published profiles and package prices by city, category, and budget. The list shows real members only."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-indigo-950">
            {isTurkish
              ? "2. Hızlı Teklif & İş Birliği"
              : "2. Brief & Proposal"}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {isTurkish
              ? "Hedefinizi ve bütçenizi belirleyin; doğrudan bir içerik üreticisinin paketini seçin veya ücretsiz kampanya ilanı açarak teklif toplayın."
              : "Define your goals and budget; book a service package directly or publish a free campaign brief."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:col-span-2">
          <h2 className="text-lg font-bold text-indigo-950">
            {isTurkish
              ? "3. Güvenli Ödeme ve %85 Üretici Kazancı"
              : "3. Secure Payment & 85% Creator Payout"}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {isTurkish
              ? "İş birliği başladığında fiyat, teslim süresi ve içerik kapsamı netleşir. Ödeme güvenceye alınır; içerik hazırlanıp onaylandıktan sonra %85 kazanç içerik üreticisine aktarılır."
              : "Price, timeline, and deliverables are agreed upfront. Funds are protected until content approval, then 85% payout is released to the creator."}
          </p>
        </div>
      </div>

      <div className="mt-10">
        <CommissionCalculatorWidget locale={locale} />
      </div>
    </div>
  );
}
