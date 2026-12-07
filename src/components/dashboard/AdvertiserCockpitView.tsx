"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  CreditCard,
  Megaphone,
  Send,
  Sparkles,
} from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { formatMinorUnits } from "@/lib/finance/commission";
import type {
  RealCampaignItem,
  RealLedgerOrder,
  RealProposalItem,
} from "./dashboardTypes";

export interface SelectedServiceOrderDraft {
  serviceId: string;
  creatorUsername: string;
  serviceTitle: string;
  priceTl: number;
}

interface AdvertiserCockpitViewProps {
  locale: string;
  activeTab: string;
  adminCampaigns: RealCampaignItem[];
  ledgerOrders: RealLedgerOrder[];
  proposals: RealProposalItem[];
  paidEscrowGrossMinor: number;
  advBrandName: string;
  setAdvBrandName: (v: string) => void;
  advWebsite: string;
  setAdvWebsite: (v: string) => void;
  advBriefDesc: string;
  setAdvBriefDesc: (v: string) => void;
  advBudgetTl: number;
  setAdvBudgetTl: (v: number) => void;
  advPlatform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  setAdvPlatform: (v: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC") => void;
  advCategorySlug: string;
  setAdvCategorySlug: (v: string) => void;
  advAiResult: Record<string, unknown> | null;
  advPublishing: boolean;
  advStatusNotice: string;
  advStatusError: string;
  onGenerateAiBrief: (e: React.FormEvent) => void;
  onPublishCampaign: () => void;
  selectedServiceDraft: SelectedServiceOrderDraft | null;
  onClearSelectedService: () => void;
  onCreateDirectServiceOrder: (brandName: string) => Promise<void>;
  onAcceptProposalOrder: (proposal: RealProposalItem) => Promise<void>;
  onSubmitOrderBankRef: (orderCode: string, bankRef: string) => Promise<void>;
}

export function AdvertiserCockpitView(props: AdvertiserCockpitViewProps) {
  const [orderBrandInput, setOrderBrandInput] = useState(props.advBrandName);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [bankRefInputs, setBankRefInputs] = useState<Record<string, string>>({});
  const [bankRefBusyCode, setBankRefBusyCode] = useState("");

  async function handleDirectOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanBrand = (orderBrandInput || props.advBrandName).trim();
    if (!cleanBrand || !props.selectedServiceDraft) return;
    setOrderSubmitting(true);
    try {
      await props.onCreateDirectServiceOrder(cleanBrand);
    } finally {
      setOrderSubmitting(false);
    }
  }

  async function handleBankRefForm(e: React.FormEvent, orderCode: string) {
    e.preventDefault();
    const refVal = (bankRefInputs[orderCode] || "").trim();
    if (refVal.length < 4) return;
    setBankRefBusyCode(orderCode);
    try {
      await props.onSubmitOrderBankRef(orderCode, refVal);
      setBankRefInputs((prev) => ({ ...prev, [orderCode]: "" }));
    } finally {
      setBankRefBusyCode("");
    }
  }

  return (
    <>
      <div className="rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-950 via-violet-950 to-slate-950 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-400/20 px-3 py-1 text-xs font-bold text-indigo-200">
              <BriefcaseBusiness size={14} />
              Marka &amp; Reklamveren Paneli • %0 Üyelik ve %0 Ek Komisyon
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
              Reklamveren Kampanya ve Sipariş Merkezi
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-indigo-100">
              Ücretsiz kampanya ilanı yayınlayın, içerik üreticilerinden gelen
              teklifleri onaylayın veya vitrindeki hazır paketlerle hemen iş
              birliği başlatın.
            </p>
          </div>
          <Link
            href={`/${props.locale}/influencer`}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 shadow-sm hover:bg-indigo-50"
          >
            <Compass size={15} />
            Influencer &amp; UGC Keşfet →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-indigo-200">
              Açık Kampanyalar
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {props.adminCampaigns.filter((c) => c.status === "OPEN").length}{" "}
              İlan
            </p>
            <span className="text-[11px] text-emerald-300">
              {props.proposals.length} Gelen Teklif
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
              Reklamveren Ek Ücreti
            </span>
            <p className="mt-1 text-2xl font-black text-emerald-300">0 TL</p>
            <span className="text-[11px] text-slate-300">
              Aidat veya ek fatura yok
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-amber-200">
              Siparişlerim
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {props.ledgerOrders.length}
            </p>
            <span className="text-[11px] text-amber-300">
              Kayıtlı İş Birliği
            </span>
          </div>
        </div>
      </div>

      {props.advStatusNotice ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-950"
        >
          ✓ {props.advStatusNotice}
        </div>
      ) : null}

      {props.advStatusError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-800"
        >
          {props.advStatusError}
        </div>
      ) : null}

      {/* Direct Package Checkout Card when arriving from a Creator Profile */}
      {props.selectedServiceDraft ? (
        <div className="rounded-3xl border-2 border-indigo-600 bg-white p-6 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-900">
                <CreditCard size={14} />
                Hızlı Paket Siparişi • @{props.selectedServiceDraft.creatorUsername}
              </span>
              <h2 className="mt-2 text-lg font-black text-slate-950">
                {props.selectedServiceDraft.serviceTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Toplam Tutar:{" "}
                <strong className="text-slate-950">
                  {props.selectedServiceDraft.priceTl.toLocaleString("tr-TR")} TL
                </strong>{" "}
                (Ek fatura yok. Yayıncı bu bedelin %85'ini alır.)
              </p>
            </div>
            <button
              type="button"
              onClick={props.onClearSelectedService}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Vazgeç ✕
            </button>
          </div>

          <form
            onSubmit={handleDirectOrderSubmit}
            className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3"
          >
            <div className="sm:col-span-2">
              <label
                htmlFor="direct-ord-brand"
                className="block font-bold text-slate-700"
              >
                Marka / Şirket Unvanınız
              </label>
              <input
                id="direct-ord-brand"
                type="text"
                required
                minLength={2}
                value={orderBrandInput || props.advBrandName}
                onChange={(e) => setOrderBrandInput(e.target.value)}
                placeholder="Örn: Sinoz Kozmetik A.Ş."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={orderSubmitting}
                className="w-full rounded-xl bg-emerald-600 px-5 py-2.5 font-black text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
              >
                {orderSubmitting
                  ? "Sipariş Açılıyor..."
                  : "Siparişi Oluştur (0 TL Ek Ücret) →"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Campaign Builder + Instant Publish */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-violet-700">
              Ücretsiz Kampanya &amp; Brief Yayınla
            </span>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Yeni Kampanya İlanı ve Çekim Senaryosu Oluşturucu
            </h2>
          </div>
          <Link
            href={`/${props.locale}/kampanyalar`}
            className="text-xs font-bold text-indigo-700 underline hover:text-indigo-900"
          >
            Canlı Kampanya Vitrinini Gör ↗
          </Link>
        </div>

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
              minLength={2}
              value={props.advBrandName}
              onChange={(e) => props.setAdvBrandName(e.target.value)}
              placeholder="Örn: Bade Natural"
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
            <TlAmountInput
              id="adv-budget"
              required
              placeholder="Örn: 5000"
              value={props.advBudgetTl}
              onChange={props.setAdvBudgetTl}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label
              htmlFor="adv-platform"
              className="block font-bold text-slate-700"
            >
              İstenen Platform / Format
            </label>
            <select
              id="adv-platform"
              value={props.advPlatform}
              onChange={(e) =>
                props.setAdvPlatform(
                  e.target.value as "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC"
                )
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="INSTAGRAM">Instagram Reels + Story</option>
              <option value="TIKTOK">TikTok Tanıtım Videosu</option>
              <option value="UGC">UGC Reklam Videosu (Markaya Teslim)</option>
              <option value="YOUTUBE">YouTube Ürün İnceleme</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="adv-category"
              className="block font-bold text-slate-700"
            >
              Ürün Kategorisi
            </label>
            <select
              id="adv-category"
              value={props.advCategorySlug}
              onChange={(e) => props.setAdvCategorySlug(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              {INITIAL_CATEGORIES.map((cat) => (
                <option key={cat.slugTr} value={cat.slugTr}>
                  {cat.nameTr}
                </option>
              ))}
            </select>
          </div>

          <div>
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
              minLength={15}
              value={props.advBriefDesc}
              onChange={(e) => props.setAdvBriefDesc(e.target.value)}
              placeholder="Örn: Yeni C vitamini serumumuz için 45 sn deneyim videosu..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 font-bold text-indigo-900 hover:bg-indigo-100"
            >
              <Sparkles size={15} />
              1. AI Çekim Senaryosu Öner
            </button>
            <button
              type="button"
              disabled={props.advPublishing}
              onClick={props.onPublishCampaign}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-black text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              <Megaphone size={15} />
              {props.advPublishing
                ? "Kampanya Yayınlanıyor..."
                : "Kampanyayı Ücretsiz Yayınla (0 TL) →"}
            </button>
          </div>
        </form>

        {props.advAiResult ? (
          <div className="mt-4 space-y-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="block text-sm font-black text-indigo-950">
                {String(props.advAiResult.campaignTitle)}
              </strong>
              <button
                type="button"
                disabled={props.advPublishing}
                onClick={props.onPublishCampaign}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 size={14} />
                {props.advPublishing
                  ? "Yayınlanıyor..."
                  : "Bu Taslağı Canlı Kampanya Olarak Yayınla"}
              </button>
            </div>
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

      {/* Incoming Creator Proposals */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Gelen Başvurular ({props.proposals.length})
        </span>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          Kampanyalarınıza Gelen Influencer &amp; UGC Teklifleri
        </h2>
        {props.proposals.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-xs text-slate-600">
            Henüz kampanyalarınıza gelen bir teklif bulunmuyor. Ücretsiz
            kampanya ilanı yayınladığınızda içerik üreticilerinin fiyat ve çekim
            teklifleri burada listelenir.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {props.proposals.map((prp) => (
              <div
                key={prp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/${props.locale}/influencer/${prp.creatorUsername}`}
                      className="font-black text-indigo-800 hover:underline"
                    >
                      {prp.creatorDisplayName} (@{prp.creatorUsername}) ↗
                    </Link>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-extrabold text-emerald-900">
                      {prp.priceTl.toLocaleString("tr-TR")} TL •{" "}
                      {prp.deliveryDays} Gün
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-slate-700">
                    {prp.pitchMessage}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="font-bold text-slate-500">
                    Durum: {prp.status}
                  </span>
                  {prp.status === "PENDING" ? (
                    <button
                      type="button"
                      onClick={() => void props.onAcceptProposalOrder(prp)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-700"
                    >
                      <Send size={13} />
                      Teklifi Onayla &amp; Sipariş Aç
                    </button>
                  ) : (
                    <span className="font-extrabold text-emerald-700">
                      ✓ Siparişe Dönüştürüldü
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Advertiser Orders & Havale/EFT/FAST Reference Submission */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          Siparişlerim &amp; Ödeme Bildirimi ({props.ledgerOrders.length})
        </span>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          Aktif İş Birlikleri ve Banka Havale / EFT / FAST Bildirimi
        </h2>
        {props.ledgerOrders.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-xs text-slate-600">
            Henüz oluşturulmuş bir siparişiniz yok. Influencer profillerindeki
            paketlerden veya gelen tekliflerden sipariş başlattığınızda ödeme ve
            teslimat adımlarını buradan yönetebilirsiniz.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {props.ledgerOrders.map((ord) => (
              <div
                key={ord.orderCode}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="font-mono text-sm text-indigo-950">
                      {ord.orderCode}
                    </strong>{" "}
                    <span className="text-slate-600">
                      • {ord.brandName} → {ord.creatorName}
                    </span>
                    <p className="mt-0.5 font-semibold text-slate-800">
                      {ord.serviceTitle} —{" "}
                      <strong>{ord.grossTl.toLocaleString("tr-TR")} TL</strong>
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-100 px-3 py-1 font-extrabold text-indigo-900">
                    {ord.state === "PAYMENT_PENDING"
                      ? "Ödeme / Dekont Bekleniyor"
                      : ord.state === "PAYMENT_REVIEW"
                        ? "Dekont İncelemede"
                        : ord.state === "PAID"
                          ? "Ödeme Bloke Güvencede"
                          : ord.state === "COMPLETED"
                            ? "Teslim Edildi / Tamamlandı"
                            : "Hakediş Ödendi"}
                  </span>
                </div>

                {ord.publishUrl ? (
                  <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-900">
                    ✓ Teslim Edilen İçerik:{" "}
                    <a
                      href={ord.publishUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {ord.publishUrl}
                    </a>
                  </p>
                ) : null}

                {!ord.bankTransactionRef ? (
                  <form
                    onSubmit={(e) => void handleBankRefForm(e, ord.orderCode)}
                    className="mt-3 flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={bankRefInputs[ord.orderCode] || ""}
                      onChange={(e) =>
                        setBankRefInputs((prev) => ({
                          ...prev,
                          [ord.orderCode]: e.target.value,
                        }))
                      }
                      placeholder="Havale / EFT / FAST Dekont veya Sorgu Numarası..."
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2"
                    />
                    <button
                      type="submit"
                      disabled={bankRefBusyCode === ord.orderCode}
                      className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {bankRefBusyCode === ord.orderCode
                        ? "Kaydediliyor..."
                        : "Ödeme Referansını Bildir"}
                    </button>
                  </form>
                ) : (
                  <p className="mt-2 text-slate-600">
                    Banka İşlem Referansı:{" "}
                    <code className="font-bold text-slate-900">
                      {ord.bankTransactionRef}
                    </code>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
