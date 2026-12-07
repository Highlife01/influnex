"use client";

import { Trash2 } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import type { RealCampaignItem } from "./dashboardTypes";

interface AdminCampaignsSectionProps {
  adminCampaigns: RealCampaignItem[];
  newCmpBrand: string;
  setNewCmpBrand: (v: string) => void;
  newCmpTitle: string;
  setNewCmpTitle: (v: string) => void;
  newCmpCity: string;
  setNewCmpCity: (v: string) => void;
  newCmpCategory: string;
  setNewCmpCategory: (v: string) => void;
  newCmpPlatform: RealCampaignItem["platform"];
  setNewCmpPlatform: (v: RealCampaignItem["platform"]) => void;
  newCmpBudgetTl: number;
  setNewCmpBudgetTl: (v: number) => void;
  campaignError: string;
  onAddCampaign: (e: React.FormEvent) => void;
  onToggleCampaignStatus: (id: string) => void;
  onDeleteCampaign: (id: string) => void;
}

export function AdminCampaignsSection(props: AdminCampaignsSectionProps) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Gerçek Marka İlanları
          </span>
          <h2 className="mt-0.5 text-lg font-black text-slate-950">
            Marka Kampanyaları ({props.adminCampaigns.length})
          </h2>
        </div>
      </div>

      <form
        onSubmit={props.onAddCampaign}
        className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-xs sm:grid-cols-3 lg:grid-cols-7"
      >
        <input
          type="text"
          required
          value={props.newCmpBrand}
          onChange={(e) => props.setNewCmpBrand(e.target.value)}
          placeholder="Gerçek Marka Adı"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <input
          type="text"
          required
          value={props.newCmpTitle}
          onChange={(e) => props.setNewCmpTitle(e.target.value)}
          placeholder="Kampanya Başlığı"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <select
          value={props.newCmpCity}
          onChange={(e) => props.setNewCmpCity(e.target.value)}
          aria-label="Kampanya Şehri"
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2"
        >
          {INITIAL_CITIES.map((c) => (
            <option key={c.slug} value={c.nameTr}>
              {c.plateCode} - {c.nameTr}
            </option>
          ))}
        </select>
        <select
          value={props.newCmpCategory}
          onChange={(e) => props.setNewCmpCategory(e.target.value)}
          aria-label="Kampanya Kategorisi"
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2"
        >
          {INITIAL_CATEGORIES.map((cat) => (
            <option key={cat.slugTr} value={cat.nameTr}>
              {cat.nameTr}
            </option>
          ))}
        </select>
        <select
          value={props.newCmpPlatform}
          onChange={(e) =>
            props.setNewCmpPlatform(
              e.target.value as RealCampaignItem["platform"]
            )
          }
          aria-label="Kampanya Kanalı"
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2"
        >
          <option value="INSTAGRAM">Instagram</option>
          <option value="TIKTOK">TikTok</option>
          <option value="YOUTUBE">YouTube</option>
          <option value="UGC">UGC Video</option>
        </select>
        <TlAmountInput
          required
          ariaLabel="Bütçe (TL)"
          placeholder="Bütçe (TL)"
          value={props.newCmpBudgetTl}
          onChange={props.setNewCmpBudgetTl}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-3 py-2 font-black text-white hover:bg-indigo-700"
        >
          + Kampanyayı Yayınla
        </button>
      </form>

      {props.campaignError ? (
        <p
          role="alert"
          className="mt-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700"
        >
          {props.campaignError}
        </p>
      ) : null}

      {props.adminCampaigns.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-600">
          <strong className="block text-sm font-black text-slate-900">
            Henüz Yayınlanmış Kampanya İlanı Bulunmuyor (0 İlan)
          </strong>
          <p className="mt-1">
            Yukarıdaki formdan yeni bir marka kampanyası yayınlayabilirsiniz.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {props.adminCampaigns.map((cmp) => (
            <div
              key={cmp.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-indigo-700">
                    {cmp.brandName} • {cmp.city}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      cmp.status === "OPEN"
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {cmp.status === "OPEN" ? "Başvuruya Açık" : "Kapatıldı"}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-black text-slate-950">
                  {cmp.title}
                </h3>
                <p className="mt-1 text-slate-600">
                  Kategori: <strong>{cmp.category}</strong> • Kanal:{" "}
                  <strong>{cmp.platform}</strong>
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                <div>
                  <span className="text-slate-500">Bütçe: </span>
                  <strong className="text-sm font-black text-slate-950">
                    {cmp.budgetTl.toLocaleString("tr-TR")} TL
                  </strong>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => props.onToggleCampaignStatus(cmp.id)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {cmp.status === "OPEN" ? "İlanı Kapat" : "Yayına Aç"}
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onDeleteCampaign(cmp.id)}
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    title="Kampanyayı Sil"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
