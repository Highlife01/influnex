import type { Metadata } from "next";
import { BrandScanTool } from "@/components/BrandScanTool";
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
        ? "Ücretsiz Marka Taraması — Web Sitenizden Hazır Kampanya Brief'i"
        : "Free Brand Scan — Campaign Brief From Your Website",
    description:
      locale === "tr"
        ? "Web sitenizi ücretsiz tarayın; içerik boşluklarını, kampanya fikirlerini ve düzenlenebilir brief taslağını görün. Üyelik gerekmez."
        : "Scan your website for free to get content gaps, campaign ideas and an editable brief. No signup required.",
    alternates: buildHreflangAlternates("/tr/marka-tarama", "/en/brand-scan", locale),
  };
}

export default async function BrandScanPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  return <BrandScanTool locale={normalizeLocale(rawLocale)} />;
}
