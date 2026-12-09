import type { Metadata } from "next";
import { BrandScanTool } from "@/components/BrandScanTool";
import { JsonLd } from "@/components/JsonLd";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildWebApplicationJsonLd,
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
        ? "Ücretsiz Marka Taraması — Web Sitenizden Hazır Kampanya Brief'i"
        : "Free Brand Scan — Campaign Brief From Your Website",
    description:
      locale === "tr"
        ? "Web sitenizi ücretsiz tarayın; içerik boşluklarını, kampanya fikirlerini ve düzenlenebilir brief taslağını görün. Üyelik gerekmez."
        : "Scan your website for free to get content gaps, campaign ideas and an editable brief. No signup required.",
    trPath: "/tr/marka-tarama",
    enPath: "/en/brand-scan",
    locale,
  });
}

export default async function BrandScanPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const pagePath = locale === "tr" ? "/tr/marka-tarama" : "/en/brand-scan";
  const webAppJsonLd = buildWebApplicationJsonLd({
    name:
      locale === "tr"
        ? "InfluNex Ücretsiz Marka Taraması ve Kampanya Brief Oluşturucu"
        : "InfluNex Free Brand Scan & Campaign Brief Builder",
    description:
      locale === "tr"
        ? "Marka web sitenizi analiz edip içerik boşlukları, influencer kampanya fikirleri ve düzenlenebilir brief üreten ücretsiz araç."
        : "Free website-to-brief analyzer highlighting content gaps and influencer campaign drafts without signup.",
    path: pagePath,
    locale,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    {
      name: locale === "tr" ? "Ücretsiz Marka Taraması" : "Brand Scan",
      path: pagePath,
    },
  ]);
  const faqJsonLd = buildFaqJsonLd([
    {
      question:
        locale === "tr"
          ? "Marka taraması kullanmak için üyelik gerekiyor mu?"
          : "Do I need an account to run a brand scan?",
      answer:
        locale === "tr"
          ? "Hayır. Web sitenizi üye olmadan tarayabilir, brief ve kampanya önerilerini anında görüntüleyebilirsiniz."
          : "No. You can scan your brand website and generate a campaign brief immediately without signing up.",
    },
  ]);

  return (
    <>
      <JsonLd data={webAppJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <BrandScanTool locale={locale} />
    </>
  );
}
