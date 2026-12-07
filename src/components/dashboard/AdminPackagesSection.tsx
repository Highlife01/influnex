"use client";

import { Trash2 } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { formatMinorUnits } from "@/lib/finance/commission";
import {
  type RealCreatorServiceItem,
  safeCommissionBreakdown,
} from "./dashboardTypes";

interface AdminPackagesSectionProps {
  creatorServices: RealCreatorServiceItem[];
  newPkgCreator: string;
  setNewPkgCreator: (v: string) => void;
  newPkgHandle: string;
  setNewPkgHandle: (v: string) => void;
  newPkgTitle: string;
  setNewPkgTitle: (v: string) => void;
  newPkgPlatform: RealCreatorServiceItem["platform"];
  setNewPkgPlatform: (v: RealCreatorServiceItem["platform"]) => void;
  newPkgPriceTl: number;
  setNewPkgPriceTl: (v: number) => void;
  packageError: string;
  onAddPackage: (e: React.FormEvent) => void;
  onDeletePackage: (id: string) => void;
}

export function AdminPackagesSection(props: AdminPackagesSectionProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Gerçek Vitrin Hizmet Paketleri
        </span>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          Yayındaki Hizmet Paketleri ({props.creatorServices.length})
        </h2>
        <div className="mt-4 space-y-3">
          {props.creatorServices.map((srv) => {
            const b = safeCommissionBreakdown(srv.priceTl * 100);
            return (
              <div
                key={srv.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-900">
                        {srv.platform}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        {srv.creatorName} ({srv.creatorHandle})
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-black text-slate-950">
                      {srv.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Teslim: {srv.deliveryDays} Gün • {srv.revisions} Revizyon •{" "}
                      {srv.usageScope}
                    </p>
                  </div>
                  <div className="flex items-start gap-2 text-right">
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        Marka Ödemesi
                      </span>
                      <strong className="text-base font-black text-slate-950">
                        {formatMinorUnits(b.grossAmountMinorUnits)}
                      </strong>
                      <span className="mt-0.5 block text-xs font-extrabold text-emerald-700">
                        %85 Üretici Payı:{" "}
                        {formatMinorUnits(b.creatorNetPayoutMinorUnits)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => props.onDeletePackage(srv.id)}
                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                      title="Paketi Sil"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xs lg:col-span-5">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Gerçek Paket Ekleme
        </span>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          Yeni Hizmet Paketi Oluştur
        </h2>
        <form onSubmit={props.onAddPackage} className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700">
                Influencer Adı
              </label>
              <input
                type="text"
                required
                value={props.newPkgCreator}
                onChange={(e) => props.setNewPkgCreator(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700">
                Kullanıcı Adı
              </label>
              <input
                type="text"
                required
                value={props.newPkgHandle}
                onChange={(e) => props.setNewPkgHandle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700">
              Paket Başlığı
            </label>
            <input
              type="text"
              required
              value={props.newPkgTitle}
              onChange={(e) => props.setNewPkgTitle(e.target.value)}
              placeholder="Örn: 1 Adet 60 sn Instagram Reels + 2 Story"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700">Kanal</label>
              <select
                value={props.newPkgPlatform}
                onChange={(e) =>
                  props.setNewPkgPlatform(
                    e.target.value as RealCreatorServiceItem["platform"]
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="INSTAGRAM">Instagram</option>
                <option value="TIKTOK">TikTok</option>
                <option value="YOUTUBE">YouTube</option>
                <option value="UGC">UGC Video</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="admin-pkg-price"
                className="block font-bold text-slate-700"
              >
                Paket Fiyatı (TL)
              </label>
              <TlAmountInput
                id="admin-pkg-price"
                name="pkgPrice"
                required
                placeholder="Örn: 2500 veya 2.500"
                value={props.newPkgPriceTl}
                onChange={props.setNewPkgPriceTl}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-950">
            <div className="flex justify-between">
              <span>Markanın ödeyeceği paket:</span>
              <strong>
                {props.newPkgPriceTl.toLocaleString("tr-TR")} TL
              </strong>
            </div>
            <div className="mt-1 flex justify-between text-sm font-black text-emerald-800">
              <span>Yayıncıya kalacak:</span>
              <span>
                {(props.newPkgPriceTl * 0.85).toLocaleString("tr-TR")} TL
              </span>
            </div>
          </div>
          {props.packageError ? (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-2.5 font-semibold text-red-700"
            >
              {props.packageError}
            </p>
          ) : null}
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-700"
          >
            + Hizmet Paketini Kaydet
          </button>
        </form>
      </div>
    </div>
  );
}
