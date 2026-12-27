import Link from "next/link";
import type { SupportedLocale } from "@/lib/types/domain";
import { DICTIONARY } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import { NavbarAuthActions } from "./auth/NavbarAuthActions";

export function Navbar({ locale }: { locale: SupportedLocale }) {
  const t = DICTIONARY[locale];
  const exploreHref = locale === "tr" ? "/tr/influencer" : "/en/creators";
  const campaignsHref = locale === "tr" ? "/tr/kampanyalar" : "/en/campaigns";
  const howItWorksHref =
    locale === "tr" ? "/tr/nasil-calisir" : "/en/how-it-works";
  const ugcHref = locale === "tr" ? "/tr/ugc" : "/en/ugc-creators";
  const modelCastHref = localizedPath(locale, "modelCast");
  const advertisingFaceHref = localizedPath(locale, "advertisingFace");
  const switchLocaleHref = locale === "tr" ? "/en" : "/tr";
  const pricingHref = localizedPath(locale, "pricing");
  const brandScanHref = localizedPath(locale, "brandScan");
  const dashboardHref = localizedPath(locale, "dashboard");
  const linkClass =
    "whitespace-nowrap transition-colors hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2";
  const mobileLinkClass =
    "rounded-lg px-3 py-2 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs print:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-3.5 lg:px-8">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-8">
          <Link
            href={`/${locale}`}
            aria-label="InfluNex Ana Sayfa"
            className="flex shrink-0 items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
          >
            <img
              src="/logo.png?v=3"
              alt="InfluNex"
              width={180}
              height={34}
              fetchPriority="high"
              decoding="sync"
              className="h-6 w-auto max-w-[116px] object-contain sm:h-8 sm:max-w-none lg:h-9"
            />
          </Link>

          <nav
            aria-label="Ana Menü"
            className="hidden items-center gap-3.5 text-[13px] font-semibold text-slate-700 xl:flex 2xl:gap-5 2xl:text-sm"
          >
            <Link href={exploreHref} className={linkClass}>
              {locale === "tr" ? "Keşfet" : "Explore"}
            </Link>
            <Link href={ugcHref} className={linkClass}>
              UGC
            </Link>
            <Link href={modelCastHref} className={linkClass}>
              {locale === "tr" ? "Model & Cast" : "Models & Cast"}
            </Link>
            <Link href={advertisingFaceHref} className={linkClass}>
              {locale === "tr" ? "Reklam Yüzü" : "Ad Faces"}
            </Link>
            <Link href={campaignsHref} className={linkClass}>
              {t.nav.campaigns}
            </Link>
            <Link href={howItWorksHref} className={linkClass}>
              {t.nav.howItWorks}
            </Link>
            <Link href={brandScanHref} className={linkClass}>
              {locale === "tr" ? "Marka Taraması" : "Brand Scan"}
            </Link>
            {locale === "tr" ? (
              <Link href={pricingHref} className={linkClass}>
                Fiyatlar
              </Link>
            ) : null}
          </nav>

          <details className="relative shrink-0 xl:hidden">
            <summary className="list-none cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 sm:px-3 sm:py-2 sm:text-sm">
              {locale === "tr" ? "Menü" : "Menu"}
            </summary>
            <nav
              aria-label="Mobil Menü"
              className="absolute left-0 top-12 z-50 grid min-w-56 gap-1 rounded-2xl border border-slate-200 bg-white p-2.5 text-sm font-medium text-slate-700 shadow-xl"
            >
              <Link className={mobileLinkClass} href={exploreHref}>
                {t.nav.explore}
              </Link>
              <Link className={mobileLinkClass} href={ugcHref}>
                {locale === "tr" ? "UGC Üreticileri" : "UGC Creators"}
              </Link>
              <Link className={mobileLinkClass} href={modelCastHref}>
                {locale === "tr" ? "Model, Marka Yüzü & Cast" : "Models, Brand Faces & Cast"}
              </Link>
              <Link className={mobileLinkClass} href={advertisingFaceHref}>
                {locale === "tr" ? "Reklam Yüzü" : "Advertising Faces"}
              </Link>
              <Link className={mobileLinkClass} href={campaignsHref}>
                {t.nav.campaigns}
              </Link>
              <Link className={mobileLinkClass} href={howItWorksHref}>
                {t.nav.howItWorks}
              </Link>
              <Link className={mobileLinkClass} href={brandScanHref}>
                {locale === "tr" ? "Ücretsiz Marka Taraması" : "Free Brand Scan"}
              </Link>
              {locale === "tr" ? (
                <Link className={mobileLinkClass} href={pricingHref}>
                  {t.nav.pricing}
                </Link>
              ) : null}
              <Link
                className={mobileLinkClass}
                href={localizedPath(locale, "about")}
              >
                {t.nav.about}
              </Link>
              <Link className={mobileLinkClass} href={dashboardHref} rel="nofollow">
                {t.nav.dashboard}
              </Link>
            </nav>
          </details>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            href={switchLocaleHref}
            className="whitespace-nowrap rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 sm:px-2.5"
          >
            {locale === "tr" ? "EN" : "TR"}
          </Link>
          <NavbarAuthActions locale={locale} />
        </div>
      </div>
    </header>
  );
}
