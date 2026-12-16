import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import {
  buildGlossaryPageMetadata,
  GlossaryHubView,
} from "@/components/seo/GlossaryHubView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "tr" && locale !== "en") return {};
  return buildGlossaryPageMetadata(locale);
}

export default async function GlossaryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "tr" && locale !== "en") notFound();
  if (locale === "tr") permanentRedirect("/tr/sozluk");
  return <GlossaryHubView locale="en" />;
}
