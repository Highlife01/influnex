import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CompareHubView } from "@/components/seo/CompareHubView";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "tr" && locale !== "en") return {};
  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "InfluNex vs Ajanslar vs Bireysel DM — İş Birliği & Fiyat Karşılaştırması"
        : "InfluNex vs Agencies vs Direct DMs — Model & Rate Comparison",
    description:
      locale === "tr"
        ? "Influencer pazarlama kanallarını ve canlı Instagram, TikTok, YouTube, UGC paket fiyat aralıklarını karşılaştırın. %0 marka ek ücreti ve %85 yayıncı kazancı."
        : "Compare creator collaboration models and live Instagram, TikTok, YouTube, and UGC package rates with zero brand surcharges and 85% creator payouts.",
    trPath: "/tr/karsilastirma",
    enPath: "/en/compare",
    locale,
  });
}

export default async function KarsilastirmaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "tr" && locale !== "en") notFound();
  if (locale === "en") permanentRedirect("/en/compare");
  return <CompareHubView locale="tr" />;
}
