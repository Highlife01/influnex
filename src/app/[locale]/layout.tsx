import { notFound } from "next/navigation";
import { AppShellChrome } from "@/components/AppShellChrome";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { normalizeLocale } from "@/lib/i18n/dictionary";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const resolved = await params;
  if (resolved.locale !== "tr" && resolved.locale !== "en") {
    notFound();
  }
  const locale = normalizeLocale(resolved.locale);

  return (
    <AppShellChrome
      navbar={<Navbar locale={locale} />}
      footer={<Footer locale={locale} />}
      skipLabel={locale === "tr" ? "İçeriğe geç" : "Skip to content"}
    >
      {children}
    </AppShellChrome>
  );
}
