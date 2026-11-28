"use client";

import Link from "next/link";
import { Crown, Globe } from "lucide-react";
import { formatMinorUnits } from "@/lib/finance/commission";
import {
  type RealCreatorServiceItem,
  type RealLedgerOrder,
  safeCommissionBreakdown,
} from "./dashboardTypes";

interface CreatorStudioViewProps {
  locale: string;
  activeTab: string;
  ledgerOrders: RealLedgerOrder[];
  creatorServices: RealCreatorServiceItem[];
  completedCreatorPayoutMinor: number;
  paidEscrowCreatorMinor: number;
  newPkgTitle: string;
  setNewPkgTitle: (v: string) => void;
  newPkgPlatform: RealCreatorServiceItem["platform"];
  setNewPkgPlatform: (v: RealCreatorServiceItem["platform"]) => void;
  newPkgPriceTl: number;
  setNewPkgPriceTl: (v: number) => void;
  newPkgDeliveryDays: number;
  setNewPkgDeliveryDays: (v: number) => void;
  newPkgRevisions: number;
  setNewPkgRevisions: (v: number) => void;
  newPkgUsage: string;
  setNewPkgUsage: (v: string) => void;
  selectedOrderCodeForDelivery: string;
  setSelectedOrderCodeForDelivery: (v: string) => void;
  creatorPublishUrl: string;
  setCreatorPublishUrl: (v: string) => void;
  creatorDeliveryMsg: string;
  onAddPackage: (e: React.FormEvent) => void;
  onDeliverySubmit: (e: React.FormEvent) => void;
}

export function CreatorStudioView(props: CreatorStudioViewProps) {
  return (
    <>
      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-950 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-300">
              <Crown size={14} />
              👑 Influencer Lideri: Gül Koç (@guldkoc) • %85 Net Üretici Payı
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
              Influencer & UGC Üretici Paneli (Gerçek Veriler)
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-emerald-100">
              Hizmet paketlerinizi yönetin ve gerçek siparişlerinizin teslim
              süreçlerini takip edin.
            </p>
          </div>
          <Link
            href={`/${props.locale}/influencer/guldkoc`}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 shadow-sm hover:bg-emerald-50"
          >
            <Globe size={15} />
            Canlı Profilimi Gör (@guldkoc) ↗
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-emerald-200">
              Tamamlanan İş Kazancı (%85)
            </span>
            <p className="mt-1 text-2xl font-black text-emerald-300">
              {formatMinorUnits(props.completedCreatorPayoutMinor)}
            </p>
            <span className="text-[11px] text-slate-300">
              {
                props.ledgerOrders.filter(
                  (o) =>
                    o.state === "COMPLETED" || o.state === "PAYOUT_COMPLETED"
                ).length
              }{" "}
              Tamamlanan Sipariş
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-cyan-200">
              Bloke Güvencedeki Hakediş
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {formatMinorUnits(props.paidEscrowCreatorMinor)}
            </p>
            <span className="text-[11px] text-cyan-300">
              {props.ledgerOrders.filter((o) => o.state === "PAID").length} Aktif
              Sipariş
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-amber-200">
              Aktif Hizmet Paketim
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {props.creatorServices.length} Paket
            </p>
            <span className="text-[11px] text-slate-300">
              Canlı Vitrinde Yayında
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-indigo-200">
              Doğrulanmış Takipçi
            </span>
            <p className="mt-1 text-2xl font-black text-white">10.398</p>
            <span className="text-[11px] text-emerald-300">
              @guldkoc • %5.80 Etkileşim
            </span>
          </div>
        </div>
      </div>

      {(props.activeTab === "overview" || props.activeTab === "packages") && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Gerçek Vitrin Hizmet Paketlerim
            </span>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Aktif Influencer & UGC Paketlerim ({props.creatorServices.length})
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
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-900">
                          {srv.platform}
                        </span>
                        <h3 className="mt-1.5 text-sm font-black text-slate-950">
                          {srv.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Teslim: {srv.deliveryDays} Gün • {srv.revisions}{" "}
                          Revizyon • {srv.usageScope}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] text-slate-500">
                          Marka Ödemesi
                        </span>
                        <strong className="text-base font-black text-slate-950">
                          {formatMinorUnits(b.grossAmountMinorUnits)}
                        </strong>
                        <span className="mt-0.5 block text-xs font-extrabold text-emerald-700">
                          Senin %85 Kazancın:{" "}
                          {formatMinorUnits(b.creatorNetPayoutMinorUnits)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xs lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Yeni Paket Ekle
            </span>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Hizmet Paketi & %85 Kazanç Hesaplayıcı
            </h2>
            <form
              onSubmit={props.onAddPackage}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label
                  htmlFor="pkg-title"
                  className="block font-bold text-slate-700"
                >
                  Paket Başlığı
                </label>
                <input
                  id="pkg-title"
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
                  <label
                    htmlFor="pkg-plat"
                    className="block font-bold text-slate-700"
                  >
                    Kanal
                  </label>
                  <select
                    id="pkg-plat"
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
                    htmlFor="pkg-price"
                    className="block font-bold text-slate-700"
                  >
                    Paket Fiyatı (TL)
                  </label>
                  <input
                    id="pkg-price"
                    type="number"
                    min={500}
                    step={250}
                    value={props.newPkgPriceTl}
                    onChange={(e) =>
                      props.setNewPkgPriceTl(Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pkg-days"
                    className="block font-bold text-slate-700"
                  >
                    Teslim Süresi (Gün)
                  </label>
                  <input
                    id="pkg-days"
                    type="number"
                    min={1}
                    max={30}
                    value={props.newPkgDeliveryDays}
                    onChange={(e) =>
                      props.setNewPkgDeliveryDays(Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pkg-rev"
                    className="block font-bold text-slate-700"
                  >
                    Revizyon Hakkı
                  </label>
                  <input
                    id="pkg-rev"
                    type="number"
                    min={0}
                    max={5}
                    value={props.newPkgRevisions}
                    onChange={(e) =>
                      props.setNewPkgRevisions(Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="pkg-usage"
                  className="block font-bold text-slate-700"
                >
                  Kullanım ve Yayın Kapsamı
                </label>
                <input
                  id="pkg-usage"
                  type="text"
                  value={props.newPkgUsage}
                  onChange={(e) => props.setNewPkgUsage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-950">
                <div className="flex justify-between">
                  <span>Platform Hizmet Bedeli (%15):</span>
                  <strong>
                    {(props.newPkgPriceTl * 0.15).toLocaleString("tr-TR")} TL
                  </strong>
                </div>
                <div className="mt-1 flex justify-between text-sm font-black text-emerald-800">
                  <span>Senin %85 Net Kazancın:</span>
                  <span>
                    {(props.newPkgPriceTl * 0.85).toLocaleString("tr-TR")} TL
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-700"
              >
                + Hizmet Paketini Vitrine Ekle
              </button>
            </form>
          </div>
        </div>
      )}

      {(props.activeTab === "overview" || props.activeTab === "delivery") && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Gerçek Sipariş Odası ({props.ledgerOrders.length} Kayıt)
          </span>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            İçerik Teslimi ve #reklam Paylaşım Linki Gönderimi
          </h2>
          {props.ledgerOrders.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-xs text-slate-600">
              Henüz adınıza açılmış aktif bir sipariş bulunmuyor. Markalar
              hizmet paketlerinizi satın aldığında gerçek siparişleriniz burada
              listelenir.
            </div>
          ) : (
            <form
              onSubmit={props.onDeliverySubmit}
              className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3"
            >
              <select
                required
                value={props.selectedOrderCodeForDelivery}
                onChange={(e) =>
                  props.setSelectedOrderCodeForDelivery(e.target.value)
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Teslim Edilecek Siparişi Seçin</option>
                {props.ledgerOrders.map((o) => (
                  <option key={o.orderCode} value={o.orderCode}>
                    {o.orderCode} — {o.brandName} ({o.grossTl} TL)
                  </option>
                ))}
              </select>
              <input
                type="url"
                required
                value={props.creatorPublishUrl}
                onChange={(e) => props.setCreatorPublishUrl(e.target.value)}
                placeholder="https://www.instagram.com/reel/... (#reklam)"
                className="rounded-xl border border-slate-300 px-3.5 py-2"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2.5 font-bold text-white hover:bg-indigo-700"
              >
                Paylaşım Linkini Gönder & Tamamla
              </button>
            </form>
          )}
          {props.creatorDeliveryMsg ? (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
              ✓ {props.creatorDeliveryMsg}
            </p>
          ) : null}
        </div>
      )}
    </>
  );
}
