import Link from "next/link";
import { BookOpen, BriefcaseBusiness, LogIn, Mail, Search, Workflow } from "lucide-react";
import type { SupportedLocale } from "@/lib/types/domain";
import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { LEGAL_DOCUMENTS } from "@/lib/data/blogAndLegal";
import { DICTIONARY } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";

export function Footer({ locale }: { locale: SupportedLocale }) {
  const t = DICTIONARY[locale];
  const baseCreatorPath = localizedPath(locale, "creators");
  const campaignsPath = localizedPath(locale, "campaigns");
  const howItWorksPath = localizedPath(locale, "howItWorks");
  const blogPath = localizedPath(locale, "blog");
  const loginPath = localizedPath(locale, "login");

  return (
    <footer className="cv-auto border-t border-slate-200 bg-slate-50 pb-20 pt-14 text-slate-600 lg:pb-12 print:hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link
              href={`/${locale}`}
              aria-label="InfluNex Ana Sayfa"
              className="inline-flex items-center"
            >
              <img
                src="/logo.png?v=3"
                alt="InfluNex"
                width={160}
                height={30}
                loading="lazy"
                decoding="async"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <p className="mt-2 text-sm font-semibold text-indigo-700">
              {t.slogan}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
              {locale === "tr"
                ? "Markaları doğrulanmış Instagram, TikTok, YouTube influencer'ları ve UGC içerik üreticileriyle buluşturan yeni nesil dijital reklam pazaryeri."
                : "Next-generation digital advertising marketplace connecting brands with verified Instagram, TikTok, YouTube influencers and UGC creators."}
            </p>
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-slate-700">
              {locale === "tr" ? (
                <>
                  InfluNex,{" "}
                  <Link
                    href={localizedPath(locale, "about")}
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    {COMPANY_INFO.displayTitle}
                  </Link>{" "}
                  kuruluşudur.
                </>
              ) : (
                <>
                  InfluNex is operated by{" "}
                  <Link
                    href={localizedPath(locale, "about")}
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    {COMPANY_INFO.displayTitle}
                  </Link>
                  .
                </>
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
              <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium">
                {locale === "tr" ? "%0 Üyelik Ücreti" : "No membership fee"}
              </span>
              <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium">
                {locale === "tr" ? "Marka ek ücret ödemez" : "Brands pay no extras"}
              </span>
              <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium">
                {locale === "tr" ? "%85 Üretici Payı" : "85% creator share"}
              </span>
            </div>
            <div className="mt-4">
              <a
                href={`mailto:${SITE_CONTACT.email}`}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-indigo-600 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-950 transition hover:bg-indigo-100"
              >
                <Mail size={14} aria-hidden="true" />
                <span>{SITE_CONTACT.email}</span>
              </a>
            </div>
            <div className="mt-4">
              <a
                href="https://www.firmanex.com.tr/firma/influnex"
                target="_blank"
                rel="noopener noreferrer"
                title={
                  locale === "tr"
                    ? "InfluNex — FirmaNex Doğrulanmış Firma"
                    : "InfluNex — FirmaNex Verified Company"
                }
                className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                <img
                  src="https://www.firmanex.com.tr/api/badge/influnex"
                  alt={
                    locale === "tr"
                      ? "InfluNex — FirmaNex Doğrulanmış Firma"
                      : "InfluNex — FirmaNex Verified Company"
                  }
                  width={228}
                  height={44}
                  loading="lazy"
                  decoding="async"
                />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              {locale === "tr" ? "Popüler Kategoriler" : "Top Categories"}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {INITIAL_CATEGORIES.slice(0, 8).map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`${baseCreatorPath}/${locale === "tr" ? cat.slugTr : cat.slugEn}`}
                    className="hover:text-indigo-600"
                  >
                    {locale === "tr" ? cat.nameTr : cat.nameEn}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              {locale === "tr" ? "Şehirlere Göre Keşfet" : "Explore by City"}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {INITIAL_CITIES.slice(0, 7).map((city) => (
                <li key={city.id}>
                  <Link
                    href={`${baseCreatorPath}/${city.slug}`}
                    className="hover:text-indigo-600"
                  >
                    {locale === "tr" ? `${city.nameTr} Influencer` : `${city.nameEn} creators`}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={`${baseCreatorPath}/adana/${locale === "tr" ? "otomotiv" : "automotive"}`}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Adana Otomotiv Influencer" : "Adana automotive creators"}
                </Link>
              </li>
              <li>
                <Link
                  href={`${baseCreatorPath}/istanbul/${locale === "tr" ? "moda" : "fashion"}`}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "İstanbul Moda Influencer" : "Istanbul fashion creators"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              {locale === "tr" ? "Kurumsal & Hukuki" : "Legal & Compliance"}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href={localizedPath(locale, "about")}
                  className="font-semibold text-slate-900 hover:text-indigo-600"
                >
                  {t.nav.about}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "howItWorks")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Nasıl Çalışır?" : "How It Works"}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "modelCast")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Model, Marka Yüzü & Cast" : "Models, Brand Faces & Cast"}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "advertisingFace")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Reklam Yüzü" : "Advertising Faces"}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "pricing")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Influencer Reklam Fiyatları" : "Creator Rates & Pricing"}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "compare")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Model Karşılaştırması" : "Agency vs Marketplace"}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "glossary")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Influencer & UGC Sözlüğü" : "Creator & UGC Glossary"}
                </Link>
              </li>
              <li>
                <Link
                  href={localizedPath(locale, "brandScan")}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? "Ücretsiz Marka Tarama" : "Free Brand Scan"}
                </Link>
              </li>
              {LEGAL_DOCUMENTS.map((doc) => (
                <li key={doc.slug}>
                  <Link
                    href={`/${locale}/hukuki/${doc.slug}`}
                    className="hover:text-indigo-600"
                  >
                    {locale === "tr" ? doc.titleTr : doc.titleEn}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p>
              © 2026 InfluNex — {COMPANY_INFO.displayTitle}{" "}
              {locale === "tr" ? "kuruluşudur. Tüm hakları saklıdır." : "All rights reserved."}
            </p>
            <p className="text-[11px] text-slate-500">
              {locale === "tr" ? (
                <>
                  Web tasarım{" "}
                  <a
                    href={COMPANY_INFO.webDesignUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    {COMPANY_INFO.webDesignBy}
                  </a>{" "}
                  tarafından yapılmıştır.
                </>
              ) : (
                <>
                  Web design by{" "}
                  <a
                    href={COMPANY_INFO.webDesignUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    {COMPANY_INFO.webDesignBy}
                  </a>
                  .
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link
              href={localizedPath(locale, "about")}
              className="font-medium hover:text-indigo-600"
            >
              {t.nav.about}
            </Link>
            <a
              href={SITE_CONTACT.telHref}
              className="font-medium hover:text-indigo-600"
            >
              {SITE_CONTACT.phoneDisplay}
            </a>
            <a
              href={SITE_CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 hover:text-emerald-800"
            >
              WhatsApp
            </a>
            <a
              href={`mailto:${SITE_CONTACT.email}`}
              className="hover:text-indigo-600"
            >
              {SITE_CONTACT.email}
            </a>
            <Link
              href={localizedPath(locale, "howItWorks")}
              className="hover:text-indigo-600"
            >
              {locale === "tr" ? "Nasıl Çalışır?" : "How It Works"}
            </Link>
            <Link
              href={localizedPath(locale, "campaigns")}
              className="hover:text-indigo-600"
            >
              {locale === "tr" ? "Kampanyalar" : "Campaigns"}
            </Link>
          </div>
        </div>
      </div>

      {/* Keep the mobile bar focused on public site destinations. */}
      <nav
        aria-label={locale === "tr" ? "Mobil ana menü" : "Mobile main navigation"}
        className="fixed bottom-0 left-0 right-0 z-40 flex items-stretch justify-around border-t border-slate-200 bg-white px-1 pt-2 text-[10px] font-medium text-slate-600 shadow-[0_-4px_16px_rgb(15_23_42_/_0.08)] lg:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <Link
          href={baseCreatorPath}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg hover:text-[#5c7525] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5c7525]"
        >
          <Search size={18} aria-hidden="true" />
          <span>{t.mobileNav.explore}</span>
        </Link>
        <Link
          href={campaignsPath}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg hover:text-[#5c7525] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5c7525]"
        >
          <BriefcaseBusiness size={18} aria-hidden="true" />
          <span>{t.mobileNav.campaigns}</span>
        </Link>
        <Link
          href={howItWorksPath}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg hover:text-[#5c7525] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5c7525]"
        >
          <Workflow size={18} aria-hidden="true" />
          <span>{t.nav.howItWorks}</span>
        </Link>
        <Link
          href={blogPath}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg hover:text-[#5c7525] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5c7525]"
        >
          <BookOpen size={18} aria-hidden="true" />
          <span>{t.nav.blog}</span>
        </Link>
        <Link
          href={loginPath}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg hover:text-[#5c7525] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5c7525]"
        >
          <LogIn size={18} aria-hidden="true" />
          <span>{t.nav.login}</span>
        </Link>
      </nav>
    </footer>
  );
}
