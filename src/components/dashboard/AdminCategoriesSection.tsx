"use client";

import { useMemo, useState } from "react";
import { Save, Search } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { formatMinorUnits } from "@/lib/finance/commission";
import { tlAmountError } from "@/lib/finance/tlAmountInput";
import type { RealCreatorItem } from "./dashboardTypes";

interface AdminCategoriesSectionProps {
  adminCreators: RealCreatorItem[];
  categoryFloorPrices: Record<string, number>;
  onSaveFloorPrice: (
    categorySlug: string,
    minPriceMinorUnits: number
  ) => Promise<boolean>;
}

export function AdminCategoriesSection({
  adminCreators,
  categoryFloorPrices,
  onSaveFloorPrice,
}: AdminCategoriesSectionProps) {
  const [query, setQuery] = useState("");
  const [draftTl, setDraftTl] = useState<Record<string, number>>({});
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  const creatorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cr of adminCreators) {
      const slugs =
        cr.categorySlugs && cr.categorySlugs.length > 0
          ? cr.categorySlugs
          : INITIAL_CATEGORIES.filter((c) => c.nameTr === cr.category).map(
              (c) => c.slugTr
            );
      for (const s of slugs) {
        counts[s] = (counts[s] || 0) + 1;
      }
    }
    return counts;
  }, [adminCreators]);

  const configuredCount = useMemo(
    () =>
      INITIAL_CATEGORIES.filter(
        (c) => (categoryFloorPrices[c.slugTr] || 0) > 0
      ).length,
    [categoryFloorPrices]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    if (!q) return INITIAL_CATEGORIES;
    return INITIAL_CATEGORIES.filter(
      (c) =>
        c.nameTr.toLocaleLowerCase("tr-TR").includes(q) ||
        c.slugTr.toLowerCase().includes(q) ||
        c.descriptionTr.toLocaleLowerCase("tr-TR").includes(q)
    );
  }, [query]);

  async function handleSave(slugTr: string, nameTr: string) {
    const currentMinor = categoryFloorPrices[slugTr] || 0;
    const valueTl: number = draftTl[slugTr] ?? Math.round(currentMinor / 100);

    if (valueTl !== 0) {
      const err = tlAmountError(valueTl, `${nameTr} taban fiyatı`, 100);
      if (err) {
        setErrors((prev) => ({ ...prev, [slugTr]: err }));
        return;
      }
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next[slugTr];
      return next;
    });
    setSavingSlug(slugTr);
    const ok = await onSaveFloorPrice(slugTr, Math.round(valueTl * 100));
    setSavingSlug(null);
    if (ok) {
      setSavedSlug(slugTr);
      setTimeout(() => {
        setSavedSlug((cur) => (cur === slugTr ? null : cur));
      }, 2500);
    }
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            Kategori & Taban Fiyat Yönetimi
          </span>
          <h2 className="mt-0.5 text-lg font-black text-slate-950">
            Kategoriler ({INITIAL_CATEGORIES.length}) • Taban Fiyat Tanımlı:{" "}
            {configuredCount}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Bir kategoriye taban fiyat girerseniz, o tutarın altında doğrudan
            sipariş kapatılır. Markalar yine de <strong>Özel Teklif Gönder</strong>{" "}
            ile düşük fiyat (örn. 3.000 TL) teklif edebilir; teklif önce sizin
            onayınıza, ardından yayıncı onayına ve Peteks IBAN ödeme adımına geçer.
            <strong> 0 TL</strong> bırakılan kategoride taban sınırı uygulanmaz.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kategori ara (giyim, muhasebe...)"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <th className="px-3 py-2.5">Kategori</th>
              <th className="px-3 py-2.5">Slug</th>
              <th className="px-3 py-2.5">Influencer</th>
              <th className="px-3 py-2.5">Mevcut Taban</th>
              <th className="px-3 py-2.5">Yeni Taban Fiyat (TL)</th>
              <th className="px-3 py-2.5">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((cat) => {
              const currentMinor = categoryFloorPrices[cat.slugTr] || 0;
              const inputTl: number =
                draftTl[cat.slugTr] ?? Math.round(currentMinor / 100);
              const count = creatorCounts[cat.slugTr] || 0;
              return (
                <tr key={cat.slugTr} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5">
                    <strong className="text-sm font-bold text-slate-900">
                      {cat.nameTr}
                    </strong>
                    <span className="block max-w-xs truncate text-[11px] text-slate-500">
                      {cat.descriptionTr}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                    {cat.slugTr}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        count > 0
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {count} profil
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-bold text-slate-900">
                    {currentMinor > 0
                      ? formatMinorUnits(currentMinor, "TRY", "tr")
                      : "Serbest (sınır yok)"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="w-36">
                      <TlAmountInput
                        value={inputTl}
                        onChange={(v) =>
                          setDraftTl((prev) => ({ ...prev, [cat.slugTr]: v }))
                        }
                        ariaLabel={`${cat.nameTr} taban fiyatı`}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      />
                    </div>
                    {errors[cat.slugTr] ? (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {errors[cat.slugTr]}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      disabled={savingSlug === cat.slugTr}
                      onClick={() => void handleSave(cat.slugTr, cat.nameTr)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Save size={12} />
                      {savingSlug === cat.slugTr
                        ? "Kaydediliyor"
                        : savedSlug === cat.slugTr
                          ? "Kaydedildi ✓"
                          : "Kaydet"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
