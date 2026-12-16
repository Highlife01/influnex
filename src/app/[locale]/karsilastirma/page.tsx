import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import {
  buildComparePageMetadata,
  CompareHubView,
} from "@/components/seo/CompareHubView";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "tr" && locale !== "en") return {};
  return buildComparePageMetadata(locale);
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
