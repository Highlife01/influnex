"use client";

import Link from "next/link";
import { BriefcaseBusiness, Compass } from "lucide-react";
import { formatMinorUnits } from "@/lib/finance/commission";
import type { RealCampaignItem, RealLedgerOrder } from "./dashboardTypes";

interface AdvertiserCockpitViewProps {
  locale: string;
  adminCampaigns: RealCampaignItem[];
  ledgerOrders: RealLedgerOrder[];
  paidEscrowGrossMinor: number;
  advBrandName: string;
  setAdvBrandName: (v: string) => void;
  advWebsite: string;
  setAdvWebsite: (v: string) => void;
  advBriefDesc: string;
  setAdvBriefDesc: (v: string) => void;
  advBudgetTl: number;
  setAdvBudgetTl: (v: number) => void;
  advAiResult: Record<string, unknown> | null;
  onGenerateAiBrief: (e: React.FormEvent) => void;
}

export function AdvertiserCockpitView(props: AdvertiserCockpitViewProps) {
  return (
    <>
      <div className="rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-950 via-violet-950 to-slate-950 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-400/20 px-3 py-1 text-xs font-bold text-indigo-200">
              <BriefcaseBusiness size={14} />
              Marka & Ajans Paneli • Gerçek Kampanya & Sipariş Yönetimi
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
              Reklamveren Kampanya ve Sipariş Merkezi
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-indigo-100">
              Gerçek kampanya ilanlarınızı oluşturun, doğrulanmış influencer
              profilleriyle güvenli ödeme blokesi altında çalışın.
            </p>
          </div>
          <Link
            href={`/${props.locale}/influencer`}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 shadow-sm hover:bg-indigo-50"
          >
            <Compass size={15} />
            Influencer & UGC Keşfet →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-indigo-200">
              Aktif Kampanyalarım
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {props.adminCampaigns.filter((c) => c.status === "OPEN").length}{" "}
              İlan
            </p>
            <span className="text-[11px] text-emerald-300">
              {props.adminCampaigns.reduce(
                (acc, c) => acc + c.proposalCount,
                0
              )}{" "}
              Gerçek Başvuru
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-cyan-200">
              Bloke Güvencedeki Sipariş
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {formatMinorUnits(props.paidEscrowGrossMinor)}
            </p>
            <span className="text-[11px] text-cyan-300">
              {props.ledgerOrders.filter((o) => o.state === "PAID").length} Aktif
              Sipariş
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-emerald-200">
              Üyelik & İlan Ücreti
            </span>
            <p className="mt-1 text-2xl font-black text-emerald-300">0 TL</p>
            <span className="text-[11px] text-slate-300">
              Aidat veya abonelik yok
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-amber-200">
              Toplam Sipariş Sayısı
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {props.ledgerOrders.length}
            </p>
            <span className="text-[11px] text-amber-300">
              Gerçek Kayıtlı İşlem
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <span className="text-xs font-bold uppercase tracking-wider text-violet-700">
          Kampanya İlan Asistanı
        </span>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          Yeni Kampanya İlanı ve Çekim Senaryosu Oluşturucu
        </h2>
        <form
          onSubmit={props.onGenerateAiBrief}
          className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3"
        >
          <div>
            <label
              htmlFor="adv-brand"
              className="block font-bold text-slate-700"
            >
              Marka Adınız
            </label>
            <input
              id="adv-brand"
              type="text"
              required
              value={props.advBrandName}
              onChange={(e) => props.setAdvBrandName(e.target.value)}
              placeholder="Marka adını girin..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="adv-url" className="block font-bold text-slate-700">
              Web Siteniz (HTTPS)
            </label>
            <input
              id="adv-url"
              type="url"
              required
              value={props.advWebsite}
              onChange={(e) => props.setAdvWebsite(e.target.value)}
              placeholder="https://markaniz.com.tr"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label
              htmlFor="adv-budget"
              className="block font-bold text-slate-700"
            >
              Kampanya Bütçesi (TL)
            </label>
            <input
              id="adv-budget"
              type="number"
              min={1000}
              required
              value={props.advBudgetTl}
              onChange={(e) => props.setAdvBudgetTl(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="adv-desc"
              className="block font-bold text-slate-700"
            >
              Tanıtılacak Ürün ve Kampanya Hedefi
            </label>
            <input
              id="adv-desc"
              type="text"
              required
              value={props.advBriefDesc}
              onChange={(e) => props.setAdvBriefDesc(e.target.value)}
              placeholder="Ürün veya hizmetinizi kısaca açıklayın..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 font-bold text-white hover:bg-indigo-700"
            >
              Kampanya Taslağı Hazırla
            </button>
          </div>
        </form>

        {props.advAiResult ? (
          <div className="mt-4 space-y-2 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs text-slate-800">
            <strong className="block text-sm font-black text-indigo-950">
              {String(props.advAiResult.campaignTitle)}
            </strong>
            <p>{String(props.advAiResult.campaignDescription)}</p>
            <p>
              <strong>Önerilen Çekim Senaryosu:</strong>{" "}
              {String(props.advAiResult.adScriptDraft)}
            </p>
            <p>
              <strong>Yasal Etiket:</strong>{" "}
              <code>{String(props.advAiResult.disclosureDraft)}</code>
            </p>
          </div>
        ) : null}
      </div>
    </>
  );
}
