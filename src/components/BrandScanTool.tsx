"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, ScanSearch, ShieldCheck } from "lucide-react";
import { formatMinorUnits } from "@/lib/finance/commission";

type Locale = "tr" | "en";

interface ScanResponse {
  scannedAt: string;
  found: {
    url: string;
    host: string;
    title: string;
    description: string;
    siteName: string;
    language: string;
    headings: string[];
    social: Record<string, string | undefined>;
    hasReviewMarkup: boolean;
    looksLikeEcommerce: boolean;
  };
  suggestions: {
    detectedCategoryName: string | null;
    contentGaps: string[];
    campaignIdeas: string[];
  };
  briefDraft: {
    campaignTitle: string;
    campaignDescription: string;
    adScriptDraft: string;
    disclosureDraft: string;
  } | null;
  marketplace: {
    matchedCreatorCount: number;
    creators: {
      username: string;
      displayName: string;
      cityNameTr: string;
      platforms: string[];
      totalFollowers: number;
      averageEngagementRate: number;
      startingPriceMinorUnits: number;
      metricVerificationSource: string;
      profilePath: string;
    }[];
    priceRangeMinorUnits: { min: number; median: number; max: number } | null;
    note: string;
  };
  disclaimer: string;
}

const VERIFICATION_LABEL: Record<string, string> = {
  API_VERIFIED: "API doğrulamalı",
  ADMIN_VERIFIED: "Yönetici doğrulamalı",
  USER_DECLARED: "Kullanıcı beyanlı",
};

export function BrandScanTool({ locale }: { locale: Locale }) {
  const tr = locale === "tr";
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ScanResponse | null>(null);

  const signupHref = `/${locale}/kayit?role=ADVERTISER`;

  async function handleScan(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setReport(null);
    if (url.trim().length < 4) {
      setError(tr ? "Lütfen web sitenizin adresini girin." : "Please enter your website address.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/brand-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), locale }),
      });
      const data = (await res.json().catch(() => ({}))) as
        | ScanResponse
        | { error?: string };
      if (!res.ok) {
        setError(
          ("error" in data && data.error) ||
            (tr ? "Tarama tamamlanamadı." : "Scan could not be completed.")
        );
        return;
      }
      setReport(data as ScanResponse);
    } catch {
      setError(tr ? "Bağlantı hatası oluştu. Lütfen tekrar deneyin." : "Connection error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-800">
        <ShieldCheck size={14} />
        {tr ? "Ücretsiz • Üyelik Gerektirmez • E-posta/Telefon Toplanmaz" : "Free • No signup • No emails or phones collected"}
      </span>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
        {tr ? "Web Sitenizi Tarayın, Hazır Kampanya Brief'i Alın" : "Scan Your Website, Get a Ready Campaign Brief"}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
        {tr
          ? "Markanızın herkese açık ana sayfasını okuyup içerik boşluklarını, kampanya fikirlerini ve düzenlenebilir bir brief taslağını çıkarırız; ardından kategorinize uygun gerçek üreticileri gösteririz."
          : "We read your public homepage and produce content gaps, campaign ideas and an editable brief draft, then show real creators matching your category."}
      </p>

      <form onSubmit={handleScan} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={tr ? "markaniz.com.tr" : "yourbrand.com"}
          aria-label={tr ? "Web sitesi adresi" : "Website address"}
          className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm shadow-2xs focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-bold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? <LoaderCircle size={17} className="animate-spin" /> : <ScanSearch size={17} />}
          {busy ? (tr ? "Taranıyor…" : "Scanning…") : tr ? "Ücretsiz Tara" : "Scan for free"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
          {error}
        </p>
      ) : null}

      {report ? (
        <div className="mt-8 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {tr ? "1. Sitenizde Bulduklarımız" : "1. What we found on your site"}
            </h2>
            <p className="mt-2 text-lg font-black text-slate-950">{report.found.siteName}</p>
            <p className="text-xs text-slate-500">{report.found.host}</p>
            {report.found.description ? (
              <p className="mt-2 text-sm text-slate-700">{report.found.description}</p>
            ) : null}
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-2.5">
                <dt className="text-slate-500">{tr ? "Kategori" : "Category"}</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {report.suggestions.detectedCategoryName || (tr ? "Tespit edilemedi" : "Not detected")}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <dt className="text-slate-500">{tr ? "Sosyal Hesap" : "Social"}</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {Object.values(report.found.social).filter(Boolean).join(", ") || (tr ? "Bulunamadı" : "None found")}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <dt className="text-slate-500">{tr ? "Müşteri Yorumu" : "Reviews"}</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {report.found.hasReviewMarkup ? (tr ? "Görünüyor" : "Visible") : tr ? "Görünmüyor" : "Not visible"}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <dt className="text-slate-500">{tr ? "E-ticaret" : "E-commerce"}</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {report.found.looksLikeEcommerce ? (tr ? "Evet" : "Yes") : tr ? "Belirsiz" : "Unclear"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-800">
              {tr ? "2. Kural Tabanlı Öneriler (Otomatik, Kesin Değildir)" : "2. Rule-based suggestions (automatic, not definitive)"}
            </h2>
            <h3 className="mt-3 text-sm font-bold text-slate-900">{tr ? "İçerik boşlukları" : "Content gaps"}</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {report.suggestions.contentGaps.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-bold text-slate-900">{tr ? "Kampanya fikirleri" : "Campaign ideas"}</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {report.suggestions.campaignIdeas.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            {report.briefDraft ? (
              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="font-black text-slate-950">{report.briefDraft.campaignTitle}</p>
                <p className="mt-1.5 text-slate-700">{report.briefDraft.campaignDescription}</p>
                <pre className="mt-2 whitespace-pre-wrap text-xs text-slate-600">{report.briefDraft.adScriptDraft}</pre>
                <p className="mt-2 text-xs text-slate-600">
                  <strong>{tr ? "Yasal etiket:" : "Disclosure:"}</strong> <code>{report.briefDraft.disclosureDraft}</code>
                </p>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              {tr ? "3. Gerçek Pazaryeri Verisi" : "3. Real marketplace data"}
            </h2>
            {report.marketplace.creators.length === 0 ? (
              <p className="mt-2 text-sm text-slate-700">{report.marketplace.note}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-slate-700">
                  {tr
                    ? `${report.marketplace.matchedCreatorCount} onaylı üretici bu kategoriyle eşleşiyor.`
                    : `${report.marketplace.matchedCreatorCount} approved creators match this category.`}
                  {report.marketplace.priceRangeMinorUnits
                    ? ` ${tr ? "Başlangıç paket fiyatı aralığı" : "Starting package range"}: ${formatMinorUnits(report.marketplace.priceRangeMinorUnits.min)} – ${formatMinorUnits(report.marketplace.priceRangeMinorUnits.max)} (${tr ? "ortanca" : "median"} ${formatMinorUnits(report.marketplace.priceRangeMinorUnits.median)}).`
                    : ""}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {report.marketplace.creators.map((c) => (
                    <Link
                      key={c.username}
                      href={c.profilePath}
                      className="rounded-xl border border-slate-200 bg-white p-3 text-xs hover:border-indigo-400"
                    >
                      <p className="text-sm font-bold text-slate-900">{c.displayName}</p>
                      <p className="text-slate-500">
                        @{c.username} • {c.cityNameTr} • {c.platforms.join(", ")}
                      </p>
                      <p className="mt-1 text-slate-700">
                        {c.totalFollowers.toLocaleString("tr-TR")} {tr ? "takipçi" : "followers"}
                        {c.averageEngagementRate > 0 ? ` • %${c.averageEngagementRate} ER` : ""} •{" "}
                        {c.startingPriceMinorUnits > 0
                          ? `${tr ? "başlangıç" : "from"} ${formatMinorUnits(c.startingPriceMinorUnits)}`
                          : tr
                            ? "fiyat eklenmedi"
                            : "price not set"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {VERIFICATION_LABEL[c.metricVerificationSource] || c.metricVerificationSource}
                      </p>
                    </Link>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">{report.marketplace.note}</p>
              </>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={signupHref}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700"
            >
              {tr ? "Ücretsiz Marka Hesabı Aç ve Kampanyayı Yayınla" : "Create a free brand account and publish"}
              <ArrowRight size={16} />
            </Link>
            <span className="text-xs text-slate-500">{report.disclaimer}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
