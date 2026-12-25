"use client";

import Link from "next/link";
import {
  INITIAL_CITY_OPTIONS as INITIAL_CITIES,
  TURKIYE_REGIONS,
} from "@/lib/data/catalogOptions";

interface AdminSeoSectionProps {
  locale: string;
  seoRegionFilter: string;
  setSeoRegionFilter: (v: string) => void;
}

export function AdminSeoSection({
  locale,
  seoRegionFilter,
  setSeoRegionFilter,
}: AdminSeoSectionProps) {
  const filteredSeoCities =
    seoRegionFilter === "ALL"
      ? INITIAL_CITIES
      : INITIAL_CITIES.filter((c) => c.regionTr === seoRegionFilter);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Türkiye 81 İl × 7 Bölge × 25 Kategori SEO Yönetimi
          </span>
          <h2 className="mt-0.5 text-lg font-black text-slate-950">
            Türkiye Geneli Programatik SEO Sayfaları ve Site Haritaları
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/${locale}/influencer/turkiye`}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            81 İl SEO Rehberini Aç →
          </Link>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            /sitemap.xml ↗
          </a>
          <a
            href="/sitemaps/profiles-1.xml"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            /sitemaps/profiles-1.xml ↗
          </a>
          <a
            href="/sitemaps/cities.xml"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            /sitemaps/cities.xml ↗
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            /robots.txt ↗
          </a>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
          >
            /llms.txt ↗
          </a>
          <a
            href="/llms-full.txt"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
          >
            /llms-full.txt ↗
          </a>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => setSeoRegionFilter("ALL")}
          className={`rounded-lg px-2.5 py-1 font-bold ${
            seoRegionFilter === "ALL"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Tüm Türkiye (81 İl)
        </button>
        {TURKIYE_REGIONS.map((reg) => (
          <button
            key={reg}
            type="button"
            onClick={() => setSeoRegionFilter(reg)}
            className={`rounded-lg px-2.5 py-1 font-bold ${
              seoRegionFilter === reg
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {reg}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9">
        {filteredSeoCities.map((city) => (
          <Link
            key={city.slug}
            href={`/${locale}/influencer/${city.slug}`}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-950"
          >
            <span className="truncate">
              {city.plateCode} {city.nameTr}
            </span>
            <span className="text-[10px] text-indigo-600">→</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
