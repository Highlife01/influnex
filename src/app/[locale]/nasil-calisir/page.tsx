import type { Metadata } from "next";
import { CommissionCalculatorWidget } from "@/components/CommissionCalculatorWidget";
import { JsonLd } from "@/components/JsonLd";
import { SITE_CONTACT } from "@/lib/config/contact";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildHowToJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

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
        ? "Nasıl Çalışır? Marka ve Influencer Rehberi"
        : "How InfluNex Works — Brand & Creator Guide",
    description:
      locale === "tr"
        ? "Yayıncı paket fiyatını kendisi belirler ve tamamlanan işin %85'ini alır. Reklamveren gördüğü fiyatı öder; kampanya ilanı açmak ücretsizdir."
        : "Creators set the package price and keep 85%. Brands pay the listed price, and posting a brief is free.",
    trPath: "/tr/nasil-calisir",
    enPath: "/en/how-it-works",
    locale,
  });
}

export default async function HowItWorksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const isTurkish = locale === "tr";
  const pagePath = isTurkish ? "/tr/nasil-calisir" : "/en/how-it-works";
  const howToJsonLd = buildHowToJsonLd({
    name: isTurkish
      ? "InfluNex Üzerinde Influencer İş Birliği Başlatma Adımları"
      : "How to Run a Creator Collaboration on InfluNex",
    description: isTurkish
      ? "Üç adımda doğrulanmış influencer veya UGC üreticisi seçin, güvenli ödeme ile içerik teslim alın."
      : "Pick verified creators, lock terms in escrow, and receive ad-disclosed deliverables in three steps.",
    path: pagePath,
    steps: [
      {
        name: isTurkish
          ? "1. Doğrulanmış Profilleri Keşfedin"
          : "1. Discover Verified Creators",
        text: isTurkish
          ? "Şehir, kategori, platform ve bütçeye göre gerçek profilleri karşılaştırın."
          : "Compare published creator profiles and service packages by city, category, and budget.",
      },
      {
        name: isTurkish ? "2. Hızlı Teklif & İş Birliği" : "2. Brief & Proposal",
        text: isTurkish
          ? "Doğrudan paket siparişi oluşturun veya ücretsiz kampanya ilanı açıp teklif toplayın."
          : "Order a fixed-price service package directly or publish a free campaign brief.",
      },
      {
        name: isTurkish
          ? "3. Güvenli Ödeme ve %85 Üretici Kazancı"
          : "3. Secure Payment & 85% Creator Payout",
        text: isTurkish
          ? "Marka paket fiyatını şirket hesabına havale eder, dekont ve banka referansını bildirir. Yönetici ödemeyi eşleştirince iş başlar; içerik onaylanıp yayınlanınca tutarın %85'i yayıncı IBAN'ına aktarılır. 10 kişilik, kişi başı 3.000 TL’lik paket gibi çoklu işlerde marka 30.000 TL’yi bir kez yatırır."
          : "The brand transfers the listed price to the company account and submits the receipt plus bank reference. Work starts after admin matching; after approved publication, 85% is paid to the creator IBAN. For a 10-creator pack at 3,000 TL each, the brand deposits 30,000 TL once.",
      },
    ],
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: isTurkish ? "Nasıl Çalışır?" : "How It Works",
      path: pagePath,
    },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question: isTurkish
        ? "Abonelik veya gizli ek ücret var mı?"
        : "Are there any subscriptions or hidden fees?",
      answer: isTurkish
        ? "Hayır. Yayıncı paket fiyatını kendisi yazar, iş bitince %85'ini alır. Reklamveren yalnızca gördüğü paket fiyatını öder."
        : "No. Creators set their package price and keep 85%. Brands pay only the listed price.",
    },
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={howToJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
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
              ? "Marka, yayıncının yazdığı paket fiyatını şirket hesabına havale eder; dekont dosyası ve banka referansı birlikte bildirilir. Yönetici banka hareketini eşleştirince tutar kilitlenir. İçerik onaylanıp yayınlandıktan sonra %85 yayıncının kayıtlı IBAN'ına ödenir. Çoklu paketlerde de aynı kanal kullanılır: 10 yayıncı × 3.000 TL örneğinde marka 30.000 TL’yi bir kez yatırır, her yayıncı kendi payını alır."
              : "The brand transfers the creator's listed package price to the company account and submits both the receipt file and bank reference. After the admin matches the bank movement, funds are locked. After approved publication, 85% is paid to the creator's saved IBAN. Multi-creator packs use the same rail: in a 10 × 3,000 TL example the brand deposits 30,000 TL once and each creator is paid their share."}
          </p>
        </div>
      </div>

      <div className="mt-10">
        <CommissionCalculatorWidget locale={locale} />
      </div>

      <div className="mt-8 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-6 text-sm text-slate-700">
        <p className="font-bold text-slate-900">
          {isTurkish
            ? "Destek ve Kurumsal İletişim"
            : "Support & Corporate Contact"}
        </p>
        <p className="mt-1">
          {isTurkish
            ? "Kampanya kurgusu, havale bildirimi veya yayıncı kaydı için bize yazabilirsiniz: "
            : "Reach out for campaign setup, transfer verification, or creator onboarding: "}
          <a
            href={`mailto:${SITE_CONTACT.email}`}
            className="font-bold text-indigo-700 hover:underline"
          >
            {SITE_CONTACT.email}
          </a>
          {" • "}
          <a
            href={SITE_CONTACT.telHref}
            className="font-semibold text-slate-800 hover:underline"
          >
            {SITE_CONTACT.phoneDisplay}
          </a>
        </p>
      </div>
    </div>
  );
}
