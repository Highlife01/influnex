"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  CreditCard,
  FileText,
  Megaphone,
  Phone,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { BrandOffersPanel } from "./BrandOffersPanel";
import { OrderCommunicationBox } from "./OrderCommunicationBox";
import {
  campaignUsageRights,
  fixedProductShipping,
} from "@/lib/campaigns/campaignTerms";
import { INITIAL_CATEGORY_OPTIONS as INITIAL_CATEGORIES } from "@/lib/data/catalogOptions";
import {
  CAMPAIGN_TYPES,
  CAMPAIGN_TYPE_LABELS,
  type CampaignDistributionMode,
  type CampaignType,
  type OrderStatus,
} from "@/lib/types/domain";
import {
  allocateFollowerWeightedPool,
  summarizePoolCommissionSplit,
} from "@/lib/campaigns/poolDistribution";
import { formatMinorUnits } from "@/lib/finance/commission";
import {
  FollowerPoolDistributor,
  type DistributePoolPayload,
} from "./FollowerPoolDistributor";
import type {
  BankTransferDetailsInfo,
  RealCampaignItem,
  RealCreatorItem,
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
  isAdminPreview?: boolean;
  adminCampaigns: RealCampaignItem[];
  bankDetails: BankTransferDetailsInfo | null;
  approvedCreators: RealCreatorItem[];
  ledgerOrders: RealLedgerOrder[];
  proposals: RealProposalItem[];
  paidEscrowGrossMinor: number;
  advFundingModel: "PREPAID" | "POSTPAID_PER_ORDER";
  setAdvFundingModel: (v: "PREPAID" | "POSTPAID_PER_ORDER") => void;
  advDistributionMode: CampaignDistributionMode;
  setAdvDistributionMode: (v: CampaignDistributionMode) => void;
  advPoolUgcEnabled: boolean;
  setAdvPoolUgcEnabled: (v: boolean) => void;
  advPoolUgcAddonTl: number;
  setAdvPoolUgcAddonTl: (v: number) => void;
  advPoolMaxSharePercent: number;
  setAdvPoolMaxSharePercent: (v: number) => void;
  onDistributeCampaignPool: (
    campaignId: string,
    payload: DistributePoolPayload
  ) => Promise<boolean>;
  onCampaignFundingAction: (
    campaignId: string,
    payload: Record<string, unknown>
  ) => Promise<void>;
  advBrandName: string;
  setAdvBrandName: (v: string) => void;
  advPhone: string;
  setAdvPhone: (v: string) => void;
  advContactSaving: boolean;
  advContactNotice: string;
  advContactError: string;
  onSaveAdvertiserContact: (e: React.FormEvent) => void;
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
  advCampaignType: CampaignType;
  setAdvCampaignType: (v: CampaignType) => void;
  advProductDetails: string;
  setAdvProductDetails: (v: string) => void;
  advShipsProduct: boolean;
  setAdvShipsProduct: (v: boolean) => void;
  advAffiliatePercent: number;
  setAdvAffiliatePercent: (v: number) => void;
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
  onSubmitOrderBankRef: (
    orderCode: string,
    bankRef: string,
    receiptFile: File
  ) => Promise<void>;
  onOpenPaymentReceipt: (receiptFilePath: string) => Promise<void>;
  onOrderTransition: (
    order: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ) => Promise<void>;
  onOpenOrderContract: (order: RealLedgerOrder) => Promise<void>;
}

const ADV_ORDER_STATUS_LABELS: Record<string, string> = {
  PAYMENT_PENDING: "Ödeme / Dekont Bekleniyor",
  PAYMENT_REVIEW: "Dekont İncelemede",
  PAID: "Ödeme Güvencede — Çekim Başlatılabilir",
  IN_PROGRESS: "Üretici Çekimde",
  CONTENT_SUBMITTED: "Taslak Yüklendi — Onayınız Bekleniyor",
  REVISION_REQUESTED: "Revizyon İsteniyor",
  CONTENT_APPROVED: "Taslak Onaylandı — Canlı Yayın Bekleniyor",
  PUBLISHED: "Canlı Yayın Paylaşıldı — Son Onay Bekleniyor",
  COMPLETED: "Tamamlandı (%85 Hakediş Açıldı)",
  PAYOUT_PENDING: "Tamamlandı (%85 Ödeme Kuyruğunda)",
  PAYOUT_COMPLETED: "%85 Hakediş Ödendi",
  DISPUTED: "Uyuşmazlık İncelemesinde",
  CANCELLED: "İptal Edildi",
};

export function AdvertiserCockpitView(props: AdvertiserCockpitViewProps) {
  const [orderBrandInput, setOrderBrandInput] = useState(props.advBrandName);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [bankRefInputs, setBankRefInputs] = useState<Record<string, string>>({});
  const [bankReceiptFiles, setBankReceiptFiles] = useState<Record<string, File | null>>(
    {}
  );
  const [bankRefBusyCode, setBankRefBusyCode] = useState("");
  const [revisionInputs, setRevisionInputs] = useState<Record<string, string>>({});
  const [disputeInputs, setDisputeInputs] = useState<Record<string, string>>({});
  const [actionBusyCode, setActionBusyCode] = useState("");
  const [cmpFundingInputs, setCmpFundingInputs] = useState<
    Record<
      string,
      { ref: string; iban: string; senderName: string; file: File | null }
    >
  >({});
  const [cmpBusyId, setCmpBusyId] = useState("");
  const [copiedIban, setCopiedIban] = useState(false);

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
    const receiptFile = bankReceiptFiles[orderCode];
    if (refVal.length < 4 || !receiptFile) return;
    setBankRefBusyCode(orderCode);
    try {
      await props.onSubmitOrderBankRef(orderCode, refVal, receiptFile);
      setBankRefInputs((prev) => ({ ...prev, [orderCode]: "" }));
      setBankReceiptFiles((prev) => ({ ...prev, [orderCode]: null }));
    } finally {
      setBankRefBusyCode("");
    }
  }

  async function handleOrderAction(
    order: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ) {
    setActionBusyCode(order.orderCode);
    try {
      await props.onOrderTransition(order, targetStatus, reason, extra);
    } finally {
      setActionBusyCode("");
    }
  }

  async function runCampaignAction(
    campaignId: string,
    payload: Record<string, unknown>
  ) {
    setCmpBusyId(campaignId);
    try {
      await props.onCampaignFundingAction(campaignId, payload);
    } finally {
      setCmpBusyId("");
    }
  }

  async function runCampaignPoolDistribute(
    campaignId: string,
    payload: DistributePoolPayload
  ): Promise<boolean> {
    setCmpBusyId(campaignId);
    try {
      return await props.onDistributeCampaignPool(campaignId, payload);
    } finally {
      setCmpBusyId("");
    }
  }

  const builderPoolSplit = useMemo(
    () =>
      summarizePoolCommissionSplit(
        Math.max(0, Math.round((props.advBudgetTl || 0) * 100))
      ),
    [props.advBudgetTl]
  );

  const builderSampleSimulation = useMemo(() => {
    if (
      props.advFundingModel !== "PREPAID" ||
      props.advDistributionMode !== "FOLLOWER_POOL" ||
      props.advBudgetTl < 500
    ) {
      return null;
    }
    const sampleParticipants = [
      { id: "s1", user: "mikro_10b", name: "Mikro (10K)", f: 10_000, ugc: props.advPoolUgcEnabled },
      { id: "s2", user: "kobi_35b", name: "Mikro+ (35K)", f: 35_000, ugc: props.advPoolUgcEnabled },
      { id: "s3", user: "orta_100b", name: "Orta (100K)", f: 100_000, ugc: false },
      { id: "s4", user: "makro_250b", name: "Makro (250K)", f: 250_000, ugc: false },
      { id: "s5", user: "mega_400b", name: "Makro+ (400K)", f: 400_000, ugc: false },
    ];
    try {
      return allocateFollowerWeightedPool({
        totalPoolMinorUnits: Math.round(props.advBudgetTl * 100),
        ugcAddonMinorUnits: props.advPoolUgcEnabled
          ? Math.max(0, Math.round(props.advPoolUgcAddonTl * 100))
          : 0,
        maxCreatorSharePercent: props.advPoolMaxSharePercent,
        participants: sampleParticipants.map((s) => ({
          creatorId: s.id,
          creatorUsername: s.user,
          creatorDisplayName: s.name,
          followersCount: s.f,
          includesUgc: s.ugc,
        })),
      });
    } catch {
      return null;
    }
  }, [
    props.advFundingModel,
    props.advDistributionMode,
    props.advBudgetTl,
    props.advPoolUgcEnabled,
    props.advPoolUgcAddonTl,
    props.advPoolMaxSharePercent,
  ]);

  const fixedShipping = fixedProductShipping(props.advCampaignType);
  const isCashCampaignType =
    props.advCampaignType !== "PRODUCT" &&
    props.advCampaignType !== "EXPERIENCE";
  const hasAwaitingPayment =
    props.adminCampaigns.some(
      (c) =>
        c.fundingModel === "PREPAID" &&
        (c.fundingStatus === "PAYMENT_PENDING" ||
          c.fundingStatus === "PAYMENT_REVIEW")
    ) ||
    props.ledgerOrders.some(
      (o) =>
        o.state === "PAYMENT_PENDING" || o.state === "PAYMENT_REVIEW"
    );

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

      {/* Brand Owner Private Phone & Contact Card */}
      <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
              <ShieldCheck size={14} />
              Gizli Yetkili İletişim Bilgisi • Yalnızca Süperadmin Görür
            </span>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Marka Yetkili Telefon Numarası
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Telefon numaranız kamuya açık kampanyalarda veya içerik üreticilerine gösterilmez; yalnızca Süperadmin doğrulama ve destek amacıyla görür.
            </p>
          </div>
          {props.advPhone.trim() ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              <CheckCircle2 size={14} />
              Telefon Kayıtlı (Süperadmin Görür)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
              <Phone size={14} />
              Telefon Henüz Eklenmedi
            </span>
          )}
        </div>

        <form
          onSubmit={props.onSaveAdvertiserContact}
          className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3"
        >
          <div>
            <label
              htmlFor="adv-contact-brand"
              className="block font-bold text-slate-700"
            >
              Marka / Şirket Adı
            </label>
            <input
              id="adv-contact-brand"
              type="text"
              minLength={2}
              value={props.advBrandName}
              onChange={(e) => props.setAdvBrandName(e.target.value)}
              placeholder="Örn: Anadolu Kozmetik"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label
              htmlFor="adv-contact-phone"
              className="block font-bold text-slate-700"
            >
              Yetkili Telefon Numarası
            </label>
            <input
              id="adv-contact-phone"
              type="tel"
              required={!props.isAdminPreview}
              value={props.advPhone}
              onChange={(e) => props.setAdvPhone(e.target.value)}
              placeholder="Örn: 0551 454 94 32"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={props.advContactSaving || Boolean(props.isAdminPreview)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Phone size={14} />
              {props.advContactSaving
                ? "Kaydediliyor..."
                : "Telefonu Kaydet"}
            </button>
          </div>
        </form>

        {props.advContactNotice ? (
          <p
            role="status"
            className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900"
          >
            ✓ {props.advContactNotice}
          </p>
        ) : null}

        {props.advContactError ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800"
          >
            {props.advContactError}
          </p>
        ) : null}
      </div>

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
              {props.advCampaignType === "PRODUCT" ||
              props.advCampaignType === "EXPERIENCE"
                ? "Ürün / Deneyim Değeri (TL)"
                : "Kampanya Bütçesi (TL)"}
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
              htmlFor="adv-campaign-type"
              className="block font-bold text-slate-700"
            >
              Kampanya Modeli
            </label>
            <select
              id="adv-campaign-type"
              value={props.advCampaignType}
              onChange={(e) =>
                props.setAdvCampaignType(e.target.value as CampaignType)
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              {CAMPAIGN_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {CAMPAIGN_TYPE_LABELS[ct].tr}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              {CAMPAIGN_TYPE_LABELS[props.advCampaignType].hintTr}
            </p>
          </div>

          {(props.advCampaignType === "PRODUCT" ||
            props.advCampaignType === "HYBRID" ||
            props.advCampaignType === "EXPERIENCE") && (
            <div>
              <label
                htmlFor="adv-product-details"
                className="block font-bold text-slate-700"
              >
                {props.advCampaignType === "EXPERIENCE"
                  ? "Mekan / Etkinlik Deneyimi Detayı"
                  : "Gönderilecek PR Ürün / Set Detayı"}
              </label>
              <input
                id="adv-product-details"
                type="text"
                maxLength={500}
                value={props.advProductDetails}
                onChange={(e) => props.setAdvProductDetails(e.target.value)}
                placeholder={
                  props.advCampaignType === "EXPERIENCE"
                    ? "Örn: 2 kişilik akşam yemeği veya 1 gece konaklama..."
                    : "Örn: C Vitamini + Güneş Kremi 3'lü Hediye Seti"
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          )}

          {props.advCampaignType === "AFFILIATE" && (
            <div>
              <label
                htmlFor="adv-affiliate-percent"
                className="block font-bold text-slate-700"
              >
                Satış Komisyon Oranı (%)
              </label>
              <input
                id="adv-affiliate-percent"
                type="number"
                min={1}
                max={60}
                value={props.advAffiliatePercent}
                onChange={(e) =>
                  props.setAdvAffiliatePercent(
                    Math.max(1, Math.min(60, Number(e.target.value) || 10))
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          )}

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

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-3">
            <p className="font-bold text-slate-700">İlana yazılacak şartlar</p>
            <p id="adv-usage-rights" className="mt-1 text-slate-600">
              Kullanım hakkı:{" "}
              {campaignUsageRights(props.advCampaignType, props.advPlatform)}
            </p>
            {fixedShipping === null ? (
              <label className="mt-2 flex items-center gap-2 text-slate-700">
                <input
                  id="adv-ships-product"
                  type="checkbox"
                  checked={props.advShipsProduct}
                  onChange={(e) => props.setAdvShipsProduct(e.target.checked)}
                  className="size-4"
                />
                Yayıncılara ürün göndereceğim
              </label>
            ) : (
              <p className="mt-1 text-slate-600">
                Ürün gönderimi: {fixedShipping ? "Gerekli" : "Yok"}
              </p>
            )}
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

          {isCashCampaignType ? (
            <div className="sm:col-span-3">
              <span className="block font-bold text-slate-700">
                Ödeme ve Yayınlama Modeli
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => props.setAdvFundingModel("PREPAID")}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    props.advFundingModel === "PREPAID"
                      ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500"
                      : "border-slate-200 bg-slate-50 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs font-black text-slate-950">
                      Ön Ödemeli Garantili Bütçe
                    </strong>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
                      Tavsiye Edilen
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    Bütçeni havale ile kilitle — vitrinde &ldquo;Bütçesi Garantili&rdquo;
                    rozetiyle öne çık, birden fazla yayıncıya bölüştür, artan tutar
                    IBAN&apos;ına iade edilsin. Örneğin 10 kişilik paket, kişi başı
                    3.000 TL ise 30.000 TL tek seferde yatırılır.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => props.setAdvFundingModel("POSTPAID_PER_ORDER")}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    props.advFundingModel === "POSTPAID_PER_ORDER"
                      ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                      : "border-slate-200 bg-slate-50 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs font-black text-slate-950">
                      Önce Ücretsiz Yayınla (Teklif Gör)
                    </strong>
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-900">
                      0 TL Başlangıç
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    Önce ücretsiz ilan açıp gelen teklifleri gör; beğendiğin yayıncıyı
                    seçince öde veya sonradan ön ödemeli bütçeye geç.
                  </p>
                </button>
              </div>

              {props.advFundingModel === "PREPAID" ? (
                <div className="mt-3 rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="block font-bold text-sky-950">
                        Havuz Dağıtım Planı
                      </span>
                      <p className="text-[11px] text-sky-900">
                        Bütçeyi klasik teklif onaylarıyla mı yoksa tek tıkla{" "}
                        <strong>takipçi sayısına göre otomatik</strong> mi dağıtacaksınız?
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => props.setAdvDistributionMode("MANUAL_PROPOSALS")}
                        className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                          props.advDistributionMode === "MANUAL_PROPOSALS"
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        Teklif Bazlı Onay
                      </button>
                      <button
                        type="button"
                        onClick={() => props.setAdvDistributionMode("FOLLOWER_POOL")}
                        className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                          props.advDistributionMode === "FOLLOWER_POOL"
                            ? "border-sky-700 bg-sky-700 text-white"
                            : "border-sky-300 bg-white text-sky-900 hover:bg-sky-100"
                        }`}
                      >
                        ⚖️ Takipçiye Göre Dağıt (Hibrit Havuz)
                      </button>
                    </div>
                  </div>

                  {props.advDistributionMode === "FOLLOWER_POOL" ? (
                    <div className="mt-3 space-y-3 border-t border-sky-200 pt-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-sky-200 bg-white p-3">
                          <span className="block text-[10px] font-bold uppercase text-slate-500">
                            Otomatik Havuz Bölüşümü
                          </span>
                          <p className="mt-1 text-xs font-bold text-slate-950">
                            Toplam Brüt:{" "}
                            {Math.round(
                              builderPoolSplit.totalGrossMinorUnits / 100
                            ).toLocaleString("tr-TR")}{" "}
                            TL
                          </p>
                          <p className="mt-0.5 text-[11px] text-emerald-800">
                            Yayıncılara Net (%85):{" "}
                            <strong>
                              {Math.round(
                                builderPoolSplit.creatorPoolMinorUnits / 100
                              ).toLocaleString("tr-TR")}{" "}
                              TL
                            </strong>
                          </p>
                          <p className="text-[11px] text-indigo-800">
                            InfluNex (%15):{" "}
                            <strong>
                              {Math.round(
                                builderPoolSplit.platformCommissionMinorUnits / 100
                              ).toLocaleString("tr-TR")}{" "}
                              TL
                            </strong>
                          </p>
                        </div>

                        <div className="rounded-xl border border-sky-200 bg-white p-3">
                          <label className="flex items-center gap-1.5 font-bold text-slate-800">
                            <input
                              type="checkbox"
                              checked={props.advPoolUgcEnabled}
                              onChange={(e) =>
                                props.setAdvPoolUgcEnabled(e.target.checked)
                              }
                            />
                            UGC Çekerse Sabit Ek Ücret (Brüt TL)
                          </label>
                          <TlAmountInput
                            id="adv-pool-ugc"
                            placeholder="Örn: 1500"
                            disabled={!props.advPoolUgcEnabled}
                            value={
                              props.advPoolUgcEnabled ? props.advPoolUgcAddonTl : 0
                            }
                            onChange={props.setAdvPoolUgcAddonTl}
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 disabled:bg-slate-100"
                          />
                          <span className="mt-1 block text-[10px] text-slate-500">
                            UGC üreten her seçili yayıncıya önce sabit ayrılır.
                          </span>
                        </div>

                        <div className="rounded-xl border border-sky-200 bg-white p-3">
                          <label
                            htmlFor="adv-pool-cap"
                            className="block font-bold text-slate-800"
                          >
                            Tek Yayıncı Tavan Payı (%)
                          </label>
                          <input
                            id="adv-pool-cap"
                            type="number"
                            min={15}
                            max={100}
                            value={props.advPoolMaxSharePercent}
                            onChange={(e) =>
                              props.setAdvPoolMaxSharePercent(
                                Math.max(
                                  15,
                                  Math.min(100, Math.round(Number(e.target.value) || 25))
                                )
                              )
                            }
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                          />
                          <span className="mt-1 block text-[10px] text-slate-500">
                            √Takipçi ağırlığı + tavan limiti ile tek hesap havuzu tüketemez.
                          </span>
                        </div>
                      </div>

                      {builderSampleSimulation ? (
                        <div className="rounded-xl border border-emerald-200 bg-white p-3">
                          <strong className="block text-[11px] text-emerald-950">
                            Örnek Simülasyon (5 Farklı Takipçi Ölçeği • İlk 2&apos;si +UGC Seçili):
                          </strong>
                          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                            {builderSampleSimulation.allocations.map((a) => (
                              <div
                                key={a.creatorId}
                                className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[10px]"
                              >
                                <div className="font-bold text-slate-900">
                                  {a.creatorDisplayName}
                                </div>
                                <div className="font-black text-indigo-900">
                                  {Math.round(
                                    a.totalGrossMinorUnits / 100
                                  ).toLocaleString("tr-TR")}{" "}
                                  TL
                                </div>
                                <div className="text-emerald-800">
                                  Net:{" "}
                                  {Math.round(
                                    a.creatorNetMinorUnits / 100
                                  ).toLocaleString("tr-TR")}{" "}
                                  TL
                                  {a.includesUgc ? " (+UGC)" : ""}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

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
                ? "Kampanya Kaydediliyor..."
                : isCashCampaignType && props.advFundingModel === "PREPAID"
                  ? "Kampanyayı Oluştur & Ödeme Kodunu Al →"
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

      {/* Bank Transfer Instructions & Brand Campaigns Budget Tracker */}
      {(hasAwaitingPayment || props.adminCampaigns.length > 0) && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Kampanya Bütçeleri &amp; Havale Talimatları ({props.adminCampaigns.length})
              </span>
              <h2 className="mt-1 text-lg font-black text-slate-950">
                Marka Kampanyalarım ve Ön Ödemeli Bütçe Dağıtımı
              </h2>
            </div>
          </div>

          {props.bankDetails ? (
            props.bankDetails.configured ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm font-black text-emerald-950">
                    Şirket Banka Havalesi / EFT / FAST Bilgileri
                  </strong>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(props.bankDetails!.iban);
                      setCopiedIban(true);
                      setTimeout(() => setCopiedIban(false), 2000);
                    }}
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-1 font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    {copiedIban ? "✓ IBAN Kopyalandı" : "IBAN Kopyala"}
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <span className="block text-[11px] text-emerald-800">Alıcı Unvanı</span>
                    <strong className="text-slate-950">{props.bankDetails.legalTitle}</strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-emerald-800">Banka</span>
                    <strong className="text-slate-950">{props.bankDetails.bankName}</strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-emerald-800">IBAN</span>
                    <code className="font-mono font-bold text-slate-950">
                      {props.bankDetails.formattedIban}
                    </code>
                  </div>
                </div>
                <p className="mt-2 text-[11px] font-semibold text-emerald-900">
                  Önemli: Havale açıklamasına ilgili kampanya (<code>CMP-...</code>) veya sipariş (<code>INF-...</code>) kodunu mutlaka yazın.
                </p>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                <p className="max-w-2xl font-medium">
                  <strong>Banka Havale Bilgisi Bekleniyor:</strong>{" "}
                  {props.bankDetails.reasonTr}
                </p>
                <a
                  href={props.bankDetails.supportWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  WhatsApp Destek ({props.bankDetails.supportPhone}) ↗
                </a>
              </div>
            )
          ) : null}

          {props.adminCampaigns.length > 0 ? (
            <div className="mt-4 space-y-3">
              {props.adminCampaigns.map((cmp) => {
                const isPrepaid = cmp.fundingModel === "PREPAID";
                const fStatus = cmp.fundingStatus;
                const fundedTl = cmp.fundedTl ?? 0;
                const allocatedTl = cmp.allocatedTl ?? 0;
                const remainingTl = cmp.remainingTl ?? 0;
                const refundedTl = cmp.refundedTl ?? 0;
                const pct =
                  fundedTl > 0 ? Math.min(100, Math.round((allocatedTl / fundedTl) * 100)) : 0;
                const inp = cmpFundingInputs[cmp.id] || {
                  ref: "",
                  iban: "",
                  senderName: props.advBrandName || cmp.brandName,
                  file: null,
                };
                const busy = cmpBusyId === cmp.id;

                return (
                  <div
                    key={cmp.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {cmp.campaignCode ? (
                          <code className="mr-2 rounded-md bg-indigo-100 px-2 py-0.5 font-mono font-bold text-indigo-950">
                            {cmp.campaignCode}
                          </code>
                        ) : null}
                        <strong className="text-sm font-black text-slate-950">
                          {cmp.title}
                        </strong>
                        <p className="mt-0.5 text-slate-600">
                          Hedef Bütçe: <strong>{cmp.budgetTl.toLocaleString("tr-TR")} TL</strong> •{" "}
                          {cmp.platform} • {cmp.proposalCount} Başvuru
                          {cmp.distributionMode === "FOLLOWER_POOL" ? (
                            <>
                              {" "}
                              •{" "}
                              <span className="font-bold text-sky-800">
                                ⚖️ Takipçiye Göre Havuz
                                {cmp.poolUgcAddonTl && cmp.poolUgcAddonTl > 0
                                  ? ` (+${cmp.poolUgcAddonTl.toLocaleString("tr-TR")} TL UGC)`
                                  : ""}
                              </span>
                            </>
                          ) : null}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 font-extrabold ${
                            fStatus === "FUNDED"
                              ? "bg-emerald-100 text-emerald-900"
                              : fStatus === "PAYMENT_REVIEW"
                                ? "bg-cyan-100 text-cyan-900"
                                : fStatus === "PAYMENT_PENDING"
                                  ? "bg-amber-100 text-amber-900"
                                  : fStatus === "CLOSED_REFUND_PENDING"
                                    ? "bg-violet-100 text-violet-900"
                                    : fStatus === "CLOSED_SETTLED"
                                      ? "bg-slate-200 text-slate-800"
                                      : "bg-indigo-100 text-indigo-900"
                          }`}
                        >
                          {isPrepaid
                            ? fStatus === "PAYMENT_PENDING"
                              ? "Bütçe Ödemesi Bekleniyor"
                              : fStatus === "PAYMENT_REVIEW"
                                ? "Dekont Finans Onayında"
                                : fStatus === "FUNDED"
                                  ? "✓ Bütçesi Garantili • Yayında"
                                  : fStatus === "CLOSED_REFUND_PENDING"
                                    ? "Kalan Bütçe İadesi Bekleniyor"
                                    : fStatus === "CLOSED_SETTLED"
                                      ? "Kapandı / İade Tamamlandı"
                                      : cmp.status
                            : cmp.status === "OPEN"
                              ? "Ücretsiz İlan • Yayında"
                              : "Kapatıldı"}
                        </span>
                      </div>
                    </div>

                    {cmp.fundingRejectedReason ? (
                      <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-800">
                        Önceki Dekont Notu: {cmp.fundingRejectedReason}
                      </p>
                    ) : null}

                    {isPrepaid && fStatus === "PAYMENT_PENDING" ? (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-amber-200 bg-white p-3.5">
                        <p className="font-semibold text-slate-800">
                          Havale açıklamasına{" "}
                          <code className="font-bold text-indigo-800">
                            {cmp.campaignCode || cmp.id}
                          </code>{" "}
                          yazarak <strong>{cmp.budgetTl.toLocaleString("tr-TR")} TL</strong>{" "}
                          gönderdikten sonra dekont dosyasını, banka referansını ve iade için gönderici IBAN bilginizi girin:
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            placeholder="Dekont / FAST Ref No"
                            value={inp.ref}
                            onChange={(e) =>
                              setCmpFundingInputs((prev) => ({
                                ...prev,
                                [cmp.id]: { ...inp, ref: e.target.value },
                              }))
                            }
                            className="rounded-xl border border-slate-300 px-3 py-2 font-mono"
                          />
                          <input
                            type="text"
                            placeholder="Gönderici TR IBAN (TR...)"
                            value={inp.iban}
                            onChange={(e) =>
                              setCmpFundingInputs((prev) => ({
                                ...prev,
                                [cmp.id]: { ...inp, iban: e.target.value },
                              }))
                            }
                            className="rounded-xl border border-slate-300 px-3 py-2 font-mono"
                          />
                          <input
                            type="text"
                            placeholder="Gönderici Ad / Unvan"
                            value={inp.senderName}
                            onChange={(e) =>
                              setCmpFundingInputs((prev) => ({
                                ...prev,
                                [cmp.id]: { ...inp, senderName: e.target.value },
                              }))
                            }
                            className="rounded-xl border border-slate-300 px-3 py-2"
                          />
                          <input
                            type="file"
                            accept="application/pdf,image/jpeg,image/png"
                            onChange={(e) =>
                              setCmpFundingInputs((prev) => ({
                                ...prev,
                                [cmp.id]: {
                                  ...inp,
                                  file: e.target.files?.[0] || null,
                                },
                              }))
                            }
                            className="rounded-xl border border-slate-300 px-3 py-2 sm:col-span-2"
                          />
                          <button
                            type="button"
                            disabled={
                              busy || inp.ref.trim().length < 4 || !inp.file
                            }
                            onClick={() =>
                              void runCampaignAction(cmp.id, {
                                action: "SUBMIT_FUNDING_REF",
                                bankTransactionRef: inp.ref.trim(),
                                senderIban: inp.iban.trim(),
                                senderName: inp.senderName.trim(),
                                receiptFile: inp.file,
                              })
                            }
                            className="rounded-xl bg-indigo-600 px-3 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {busy ? "Gönderiliyor..." : "Dekontu Bildir"}
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <span className="text-[11px] text-slate-500">
                            Önce teklifleri görmek isterseniz kampanyayı beklemeden ücretsiz yayınlayabilirsiniz:
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runCampaignAction(cmp.id, {
                                action: "SWITCH_TO_POSTPAID",
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 font-bold text-slate-800 hover:bg-slate-100"
                          >
                            Ücretsiz İlana Çevir (Sonra Öde) →
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {isPrepaid && fStatus === "PAYMENT_REVIEW" ? (
                      <p className="mt-2.5 rounded-xl bg-cyan-50 px-3 py-2 font-semibold text-cyan-950">
                        Bildirilen Referans: <code>{cmp.fundingBankTransactionRef}</code>
                        {cmp.fundingReceiptFilePath ? " • Dekont yüklendi" : ""} —
                        Yönetici banka ekstresinden tutarı onayladığında kampanyanız vitrinde yayına açılacaktır.
                        {cmp.fundingReceiptFilePath ? (
                          <>
                            {" "}
                            <button
                              type="button"
                              onClick={() =>
                                void props.onOpenPaymentReceipt(
                                  cmp.fundingReceiptFilePath!
                                )
                              }
                              className="font-bold text-indigo-800 underline"
                            >
                              Dekontu Aç
                            </button>
                          </>
                        ) : null}
                      </p>
                    ) : null}

                    {isPrepaid && fStatus === "FUNDED" ? (
                      <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-white p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                          <span className="text-slate-700">
                            Fonlanan: {fundedTl.toLocaleString("tr-TR")} TL • Dağıtılan:{" "}
                            {allocatedTl.toLocaleString("tr-TR")} TL
                          </span>
                          <span className="text-emerald-800">
                            Kalan Garantili Bütçe: {remainingTl.toLocaleString("tr-TR")} TL
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full bg-emerald-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runCampaignAction(cmp.id, {
                                action: "CLOSE_AND_REQUEST_REFUND",
                              })
                            }
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
                          >
                            {remainingTl > 0
                              ? `Kampanyayı Kapat & ${remainingTl.toLocaleString("tr-TR")} TL İade İste`
                              : "Kampanyayı Kapat & Sonlandır"}
                          </button>
                        </div>
                        {cmp.status === "OPEN" && remainingTl >= 100 ? (
                          <FollowerPoolDistributor
                            campaign={cmp}
                            proposals={props.proposals}
                            approvedCreators={props.approvedCreators}
                            busy={busy}
                            onDistributePool={runCampaignPoolDistribute}
                          />
                        ) : null}
                      </div>
                    ) : null}

                    {isPrepaid &&
                    (fStatus === "CLOSED_REFUND_PENDING" ||
                      fStatus === "CLOSED_SETTLED") ? (
                      <p className="mt-2 text-[11px] font-semibold text-slate-700">
                        Dağıtılan: {allocatedTl.toLocaleString("tr-TR")} TL •{" "}
                        {fStatus === "CLOSED_REFUND_PENDING"
                          ? `İade Bekleyen Tutar: ${remainingTl.toLocaleString("tr-TR")} TL (Gönderici IBAN'a aktarılacak)`
                          : `İade Edilen: ${refundedTl.toLocaleString("tr-TR")} TL${cmp.refundBankTransactionRef ? ` (Ref: ${cmp.refundBankTransactionRef})` : ""}`}
                      </p>
                    ) : null}

                    {!isPrepaid &&
                    cmp.status === "OPEN" &&
                    cmp.campaignType !== "PRODUCT" &&
                    cmp.campaignType !== "EXPERIENCE" ? (
                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runCampaignAction(cmp.id, {
                              action: "UPGRADE_TO_PREPAID",
                            })
                          }
                          className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
                        >
                          Bütçeyi Ön Ödemeli Kilitle (Bütçesi Garantili Rozeti Al)
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}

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
            {props.proposals.map((prp) => {
              const parentCmp = props.adminCampaigns.find(
                (c) => c.id === prp.campaignId
              );
              const isPrepaidFunded =
                parentCmp?.fundingModel === "PREPAID" &&
                parentCmp?.fundingStatus === "FUNDED";
              const exceedsRemaining =
                isPrepaidFunded &&
                prp.priceTl > (parentCmp?.remainingTl ?? 0);

              return (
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
                        disabled={exceedsRemaining}
                        onClick={() => void props.onAcceptProposalOrder(prp)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Send size={13} />
                        {exceedsRemaining
                          ? `Kalan Bütçe Yetersiz (${(parentCmp?.remainingTl ?? 0).toLocaleString("tr-TR")} TL)`
                          : isPrepaidFunded
                            ? "Bütçeden Onayla & İşi Başlat →"
                            : "Teklifi Onayla & Sipariş Aç"}
                      </button>
                    ) : (
                      <span
                        className={`font-extrabold ${
                          prp.status === "REJECTED"
                            ? "text-rose-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {prp.status === "REJECTED"
                          ? "✕ Reddedildi"
                          : "✓ Siparişe Dönüştürüldü"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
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
            {props.ledgerOrders.map((ord) => {
              const effStatus = ord.rawStatus || ord.state;
              const maxRev = ord.maxRevisions ?? 2;
              const usedRev = ord.revisionsUsed ?? 0;
              const isBusy = actionBusyCode === ord.orderCode;
              const liveLink =
                ord.publishedPostUrl ||
                (effStatus === "PUBLISHED" ||
                effStatus === "COMPLETED" ||
                effStatus === "PAYOUT_PENDING" ||
                effStatus === "PAYOUT_COMPLETED"
                  ? ord.publishUrl
                  : undefined);

              return (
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
                        <strong>{ord.grossTl.toLocaleString("tr-TR")} TL</strong>{" "}
                        <span className="text-slate-500">
                          • Revizyon: {usedRev}/{maxRev}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void props.onOpenOrderContract(ord)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 font-bold text-slate-800 hover:bg-slate-100"
                      >
                        <FileText size={13} />
                        Sözleşme / PDF
                      </button>
                      <span className="rounded-full bg-indigo-100 px-3 py-1 font-extrabold text-indigo-900">
                        {ADV_ORDER_STATUS_LABELS[effStatus] || effStatus}
                      </span>
                    </div>
                  </div>

                  {ord.submittedContentUrl ? (
                    <div className="mt-2.5 rounded-xl border border-indigo-200 bg-white px-3 py-2.5">
                      <p className="font-bold text-indigo-950">
                        Taslak İçerik Önizlemesi:{" "}
                        <a
                          href={ord.submittedContentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {ord.submittedContentUrl}
                        </a>
                      </p>
                      {ord.submittedContentNotes ? (
                        <p className="mt-1 text-slate-600">
                          Üretici Notu: {ord.submittedContentNotes}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {liveLink ? (
                    <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-900">
                      ✓ Canlı Yayın Bağlantısı ({ord.adDisclosureVerified ? "#reklam Onaylı" : "Paylaşıldı"}):{" "}
                      <a
                        href={liveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {liveLink}
                      </a>
                    </p>
                  ) : null}

                  {effStatus === "CONTENT_SUBMITTED" ? (
                    <div className="mt-3 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-indigo-950">
                          Üreticinin taslak videosunu inceleyip onaylayın veya revizyon isteyin:
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleOrderAction(
                              ord,
                              "CONTENT_APPROVED",
                              "Marka taslak içeriği onayladı; canlı yayın bekleniyor."
                            )
                          }
                          className="rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {isBusy ? "İşleniyor..." : "Taslağı Onayla → Yayına Al"}
                        </button>
                      </div>
                      {usedRev < maxRev ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={revisionInputs[ord.orderCode] || ""}
                            onChange={(e) =>
                              setRevisionInputs((prev) => ({
                                ...prev,
                                [ord.orderCode]: e.target.value,
                              }))
                            }
                            placeholder={`Revizyon talebi yazın (${maxRev - usedRev} hak kaldı)...`}
                            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5"
                          />
                          <button
                            type="button"
                            disabled={
                              isBusy ||
                              (revisionInputs[ord.orderCode] || "").trim().length < 3
                            }
                            onClick={() =>
                              void handleOrderAction(
                                ord,
                                "REVISION_REQUESTED",
                                (revisionInputs[ord.orderCode] || "").trim()
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-100 px-3.5 py-1.5 font-bold text-amber-950 hover:bg-amber-200 disabled:opacity-50"
                          >
                            <RotateCcw size={13} />
                            Revizyon İste ({usedRev}/{maxRev})
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] font-semibold text-amber-800">
                          Sözleşmedeki azami revizyon hakkı ({maxRev}) kullanıldı.
                        </p>
                      )}
                    </div>
                  ) : null}

                  {effStatus === "PUBLISHED" ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                      <span className="font-bold text-emerald-950">
                        Canlı paylaşım ve #reklam etiketi uygunsa siparişi tamamlayıp %85 üretici hakedişini açın.
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleOrderAction(
                            ord,
                            "COMPLETED",
                            "Marka canlı yayını onayladı; %85 hakediş ödeme kuyruğuna alındı."
                          )
                        }
                        className="rounded-xl bg-emerald-600 px-4 py-2 font-black text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {isBusy
                          ? "Tamamlanıyor..."
                          : "İçeriği Onayla & %85 Hakedişi Aç ✓"}
                      </button>
                    </div>
                  ) : null}

                  {(effStatus === "PAID" ||
                    effStatus === "IN_PROGRESS" ||
                    effStatus === "CONTENT_SUBMITTED" ||
                    effStatus === "REVISION_REQUESTED") && (
                    <div className="mt-2.5 flex flex-col gap-2 border-t border-slate-200 pt-2.5 sm:flex-row">
                      <input
                        type="text"
                        value={disputeInputs[ord.orderCode] || ""}
                        onChange={(e) =>
                          setDisputeInputs((prev) => ({
                            ...prev,
                            [ord.orderCode]: e.target.value,
                          }))
                        }
                        placeholder="Sorun varsa uyuşmazlık nedeni yazın (en az 5 karakter)..."
                        className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={
                          isBusy ||
                          (disputeInputs[ord.orderCode] || "").trim().length < 5
                        }
                        onClick={() =>
                          void handleOrderAction(
                            ord,
                            "DISPUTED",
                            (disputeInputs[ord.orderCode] || "").trim()
                          )
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      >
                        Uyuşmazlık Bildir
                      </button>
                    </div>
                  )}

                  {(effStatus === "PAYMENT_PENDING" ||
                    (effStatus === "PAYMENT_REVIEW" && !ord.bankTransactionRef)) &&
                  ord.fundingSource !== "CAMPAIGN_PREPAID_BUDGET" ? (
                    <form
                      onSubmit={(e) => void handleBankRefForm(e, ord.orderCode)}
                      className="mt-3 flex flex-col gap-2"
                    >
                      <p className="text-[11px] font-semibold text-slate-600">
                        Şirket hesabına havale yaptıktan sonra banka işlem referansını ve dekont dosyasını birlikte gönderin. Yönetici ekstreden eşleştirmeden iş başlamaz.
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row">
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
                          placeholder="Havale / EFT / FAST işlem referansı..."
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2"
                        />
                        <input
                          type="file"
                          required
                          accept="application/pdf,image/jpeg,image/png"
                          onChange={(e) =>
                            setBankReceiptFiles((prev) => ({
                              ...prev,
                              [ord.orderCode]: e.target.files?.[0] || null,
                            }))
                          }
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2"
                        />
                        <button
                          type="submit"
                          disabled={
                            bankRefBusyCode === ord.orderCode ||
                            (bankRefInputs[ord.orderCode] || "").trim().length < 4 ||
                            !bankReceiptFiles[ord.orderCode]
                          }
                          className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                        >
                          {bankRefBusyCode === ord.orderCode
                            ? "Kaydediliyor..."
                            : "Dekontu Bildir"}
                        </button>
                      </div>
                    </form>
                  ) : ord.fundingSource === "CAMPAIGN_PREPAID_BUDGET" ? (
                    <p className="mt-2 font-semibold text-emerald-700">
                      Ön Ödemeli Kampanya Bütçesinden Karşılandı
                      {ord.fundedFromCampaignCode
                        ? ` (${ord.fundedFromCampaignCode})`
                        : ""}
                    </p>
                  ) : ord.bankTransactionRef ? (
                    <p className="mt-2 text-slate-600">
                      Banka İşlem Referansı:{" "}
                      <code className="font-bold text-slate-900">
                        {ord.bankTransactionRef}
                      </code>
                      {ord.receiptFilePath ? (
                        <>
                          {" "}
                          <button
                            type="button"
                            onClick={() =>
                              void props.onOpenPaymentReceipt(ord.receiptFilePath!)
                            }
                            className="font-bold text-indigo-800 underline"
                          >
                            Dekontu Aç
                          </button>
                        </>
                      ) : null}
                    </p>
                  ) : null}

                  <OrderCommunicationBox order={ord} viewerRole="ADVERTISER" />

                  {(effStatus === "COMPLETED" ||
                    effStatus === "PAYOUT_PENDING" ||
                    effStatus === "PAYOUT_COMPLETED") &&
                  ord.creatorName ? (
                    <div className="mt-3 flex justify-end">
                      <Link
                        href={`/${props.locale}/influencer/${encodeURIComponent(ord.creatorName.replace(/^@/, "").trim().toLowerCase())}#ozel-teklif`}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-black text-indigo-800 hover:bg-indigo-100"
                      >
                        Aynı Üreticiyle Tekrar Çalış →
                      </Link>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-6">
        <BrandOffersPanel mode="ADVERTISER" locale={props.locale} />
      </div>
    </>
  );
}
