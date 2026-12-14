import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { GlossaryHubView } from "@/components/seo/GlossaryHubView";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";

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
        ? "Influencer Pazarlama & UGC Terimler Sözlüğü"
        : "Influencer Marketing & UGC Glossary",
    description:
      locale === "tr"
        ? "UGC, barter, Paid Ads izni, #reklam mevzuatı, emanet ödeme ve %85 yayıncı payı dahil 14 temel influencer pazarlama kavramının kısa yanıtları."
        : "Clear definitions of UGC, product barter, paid ads licensing, ad disclosure rules, bank escrow, and 85% creator payout splits.",
    trPath: "/tr/sozluk",
    enPath: "/en/glossary",
    locale,
  });
}

export default async function SozlukPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "tr" && locale !== "en") notFound();
  if (locale === "en") permanentRedirect("/en/glossary");
  return <GlossaryHubView locale="tr" />;
}
