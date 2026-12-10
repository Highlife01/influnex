"use client";

import { useState } from "react";
import Link from "next/link";
import type { SupportedLocale } from "@/lib/types/domain";
import type { AiRecommendationResponse } from "@/lib/ai/recommendationEngine";
import { formatMinorUnits } from "@/lib/finance/commission";
import { creatorProfilePath, localizedPath } from "@/lib/i18n/paths";

export function AiNaturalLanguageSearchBox({
  locale = "tr",
}: {
  locale?: SupportedLocale;
}) {
  const defaultQuery =
    locale === "tr"
      ? "Adana'da otomobil içerikleri paylaşan, 10.000 TL bütçeme uygun Instagram influencer'ları bul."
      : "Find beauty and UGC creators in Istanbul within a 10,000 TRY budget.";
  const [query, setQuery] = useState(defaultQuery);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiRecommendationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, locale, maxResults: 4 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            (locale === "tr"
              ? "Arama sırasında bir hata oluştu."
              : "An error occurred while searching.")
        );
      } else {
        setResult(data);
      }
    } catch {
      setError(
        locale === "tr" ? "Bağlantı hatası oluştu." : "Connection error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-sm font-bold text-slate-900">
          {locale === "tr"
            ? "Ne Tür Bir İçerik Üreticisi Arıyorsunuz?"
            : "What Kind of Creator Are You Looking For?"}
        </strong>
        <span className="text-xs text-slate-500">
          {locale === "tr"
            ? "Şehir, kategori ve bütçenizi yazarak hızlıca bulun"
            : "Search quickly by city, category, platform, and budget"}
        </span>
      </div>

      <form onSubmit={handleSearch} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="ai-nl-search" className="sr-only">
          {locale === "tr"
            ? "Aradığınız influencer özelliklerini yazın"
            : "Describe the creator criteria you are looking for"}
        </label>
        <input
          id="ai-nl-search"
          name="query"
          autoComplete="off"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            locale === "tr"
              ? "Örn: İstanbul'da moda ve kozmetik videoları çeken influencer bul..."
              : "e.g., Find fashion and beauty UGC creators in Istanbul..."
          }
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-600"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading
            ? locale === "tr"
              ? "Aranıyor…"
              : "Searching…"
            : locale === "tr"
              ? "Uygun Profilleri Bul"
              : "Find Creators"}
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() =>
            setQuery(
              locale === "tr"
                ? "Adana'da otomobil içerikleri paylaşan, 10.000 TL bütçeme uygun Instagram influencer'ları bul."
                : "Find Instagram automotive creators in Adana within 10,000 TRY budget."
            )
          }
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-600 hover:border-indigo-300"
        >
          {locale === "tr" ? "Adana Otomotiv" : "Adana Automotive"}
        </button>
        <button
          type="button"
          onClick={() =>
            setQuery(
              locale === "tr"
                ? "İstanbul'da moda ve kozmetik kategorisinde UGC reklam videosu üreten influencer'ları bul."
                : "Find fashion and beauty UGC ad creators in Istanbul."
            )
          }
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-600 hover:border-indigo-300"
        >
          {locale === "tr" ? "İstanbul Moda & UGC" : "Istanbul Fashion & UGC"}
        </button>
        <button
          type="button"
          onClick={() =>
            setQuery(
              locale === "tr"
                ? "Ankara'da teknoloji ve yazılım tanıtımı yapan YouTube içerik üreticileri bul."
                : "Find technology YouTube creators in Ankara."
            )
          }
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-600 hover:border-indigo-300"
        >
          {locale === "tr" ? "Ankara Teknoloji YouTube" : "Ankara Tech YouTube"}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}

      {result ? (
        <div
          className="mt-4 space-y-3 border-t border-slate-200 pt-4"
          aria-live="polite"
          aria-busy={loading}
        >
          {result.recommendations.length === 0 ? (
            <p className="text-xs text-slate-600">
              {locale === "tr"
                ? "Bu aramaya uygun profil bulunamadı."
                : "No profiles matched this query."}{" "}
              <Link
                href={localizedPath(locale, "creators")}
                className="font-semibold text-indigo-600 underline"
              >
                {locale === "tr"
                  ? "Tüm profilleri görüntüleyin"
                  : "Browse all profiles"}
              </Link>
              .
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {result.recommendations.map((rec) => (
                <div
                  key={rec.creator.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <Link
                      href={creatorProfilePath(locale, rec.creator.username)}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {rec.creator.displayName} (@{rec.creator.username})
                    </Link>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                      {rec.creator.cityNameTr}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {locale === "tr" ? rec.explanationTr : rec.explanationEn}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">
                      {rec.creator.startingPriceMinorUnits > 0
                        ? `${locale === "tr" ? "Başlangıç" : "Starting"}: ${formatMinorUnits(rec.creator.startingPriceMinorUnits)}`
                        : locale === "tr"
                          ? "Fiyat eklenmedi"
                          : "No rate listed"}
                    </span>
                    <Link
                      href={creatorProfilePath(locale, rec.creator.username)}
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      {locale === "tr" ? "Profili İncele →" : "View Profile →"}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
