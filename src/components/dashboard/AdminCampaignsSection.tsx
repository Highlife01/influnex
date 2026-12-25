"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import {
  INITIAL_CATEGORY_OPTIONS as INITIAL_CATEGORIES,
  INITIAL_CITY_OPTIONS as INITIAL_CITIES,
} from "@/lib/data/catalogOptions";
import type { RealCampaignItem, RealProposalItem } from "./dashboardTypes";

interface AdminCampaignsSectionProps {
  adminCampaigns: RealCampaignItem[];
  proposals?: RealProposalItem[];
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
  onCampaignFundingAction: (
    campaignId: string,
    payload: Record<string, unknown>
  ) => Promise<void>;
  onOpenPaymentReceipt?: (receiptFilePath: string) => Promise<void>;
  onAcceptProposalOrder?: (proposal: RealProposalItem) => Promise<void>;
}

export function AdminCampaignsSection(props: AdminCampaignsSectionProps) {
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [refundRefs, setRefundRefs] = useState<Record<string, string>>({});
  const [receivedAmounts, setReceivedAmounts] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState("");
  const [busyProposalId, setBusyProposalId] = useState("");

  async function runFunding(campaignId: string, payload: Record<string, unknown>) {
    setBusyId(campaignId);
    try {
      await props.onCampaignFundingAction(campaignId, payload);
    } finally {
      setBusyId("");
    }
  }

  async function acceptProposal(proposal: RealProposalItem) {
    if (!props.onAcceptProposalOrder) return;
    setBusyProposalId(proposal.id);
    try {
      await props.onAcceptProposalOrder(proposal);
    } finally {
      setBusyProposalId("");
    }
  }

  const allProposals = props.proposals || [];
  const campaignIds = new Set(props.adminCampaigns.map((c) => c.id));
  const orphanProposals = allProposals.filter(
    (p) => !campaignIds.has(p.campaignId)
  );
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
          {props.adminCampaigns.map((cmp) => {
            const isPrepaid = cmp.fundingModel === "PREPAID";
            const fStatus = cmp.fundingStatus;
            const busy = busyId === cmp.id;
            const recvTl = receivedAmounts[cmp.id] ?? cmp.budgetTl;
            const cmpProposals = allProposals.filter(
              (p) => p.campaignId === cmp.id
            );

            return (
              <div
                key={cmp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-indigo-700">
                      {cmp.campaignCode ? `${cmp.campaignCode} • ` : ""}
                      {cmp.brandName} • {cmp.city}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        fStatus === "PAYMENT_REVIEW"
                          ? "bg-cyan-100 text-cyan-900"
                          : fStatus === "PAYMENT_PENDING"
                            ? "bg-amber-100 text-amber-900"
                            : fStatus === "CLOSED_REFUND_PENDING"
                              ? "bg-violet-100 text-violet-900"
                              : cmp.status === "OPEN"
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {isPrepaid
                        ? fStatus === "PAYMENT_PENDING"
                          ? "Ödeme Bekleniyor"
                          : fStatus === "PAYMENT_REVIEW"
                            ? "Dekont Onay Bekliyor"
                            : fStatus === "FUNDED"
                              ? "Bütçesi Garantili • Açık"
                              : fStatus === "CLOSED_REFUND_PENDING"
                                ? "Kalan Bütçe İadesi Bekliyor"
                                : "Kapandı / İade Tamam"
                        : cmp.status === "OPEN"
                          ? "Başvuruya Açık"
                          : "Kapatıldı"}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-black text-slate-950">
                    {cmp.title}
                  </h3>
                  <p className="mt-1 text-slate-600">
                    Kategori: <strong>{cmp.category}</strong> • Kanal:{" "}
                    <strong>{cmp.platform}</strong>
                  </p>

                  {isPrepaid ? (
                    <div className="mt-2.5 space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-[11px]">
                      <div className="flex flex-wrap justify-between gap-2 font-bold text-slate-800">
                        <span>Fonlanan: {(cmp.fundedTl ?? 0).toLocaleString("tr-TR")} TL</span>
                        <span>Dağıtılan: {(cmp.allocatedTl ?? 0).toLocaleString("tr-TR")} TL</span>
                        <span className="text-emerald-800">
                          Kalan: {(cmp.remainingTl ?? 0).toLocaleString("tr-TR")} TL
                        </span>
                      </div>
                      {cmp.fundingBankTransactionRef ? (
                        <p className="text-slate-600">
                          Banka Ref: <code>{cmp.fundingBankTransactionRef}</code>
                          {cmp.fundingSenderName ? ` • ${cmp.fundingSenderName}` : ""}
                          {cmp.fundingSenderIban ? ` (${cmp.fundingSenderIban})` : ""}
                        </p>
                      ) : null}
                      {cmp.fundingReceiptFilePath && props.onOpenPaymentReceipt ? (
                        <button
                          type="button"
                          onClick={() =>
                            void props.onOpenPaymentReceipt?.(
                              cmp.fundingReceiptFilePath!
                            )
                          }
                          className="text-[11px] font-bold text-indigo-700 underline"
                        >
                          Dekontu Aç
                        </button>
                      ) : fStatus === "PAYMENT_REVIEW" ? (
                        <p className="font-semibold text-amber-700">
                          Dekont dosyası yok; bütçe onaylanamaz.
                        </p>
                      ) : null}

                      {fStatus === "PAYMENT_REVIEW" ? (
                        <div className="space-y-2 border-t border-slate-100 pt-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <TlAmountInput
                              value={recvTl}
                              onChange={(v) =>
                                setReceivedAmounts((prev) => ({ ...prev, [cmp.id]: v }))
                              }
                              ariaLabel="Gelen Tutar (TL)"
                              className="w-32 rounded-lg border border-slate-300 px-2.5 py-1.5"
                            />
                            <button
                              type="button"
                              disabled={busy || !cmp.fundingReceiptFilePath}
                              onClick={() =>
                                void runFunding(cmp.id, {
                                  action: "APPROVE_FUNDING",
                                  receivedAmountMinorUnits: Math.round(recvTl * 100),
                                })
                              }
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {busy ? "Onaylanıyor..." : "✓ Bütçeyi Onayla & Yayına Al"}
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={rejectReasons[cmp.id] || ""}
                              onChange={(e) =>
                                setRejectReasons((prev) => ({
                                  ...prev,
                                  [cmp.id]: e.target.value,
                                }))
                              }
                              placeholder="Eksik/hatalı dekont ret sebebi..."
                              className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1"
                            />
                            <button
                              type="button"
                              disabled={busy || (rejectReasons[cmp.id] || "").trim().length < 4}
                              onClick={() =>
                                void runFunding(cmp.id, {
                                  action: "REJECT_FUNDING",
                                  reason: (rejectReasons[cmp.id] || "").trim(),
                                })
                              }
                              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              Reddet
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {fStatus === "CLOSED_REFUND_PENDING" ? (
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                          <input
                            type="text"
                            value={refundRefs[cmp.id] || ""}
                            onChange={(e) =>
                              setRefundRefs((prev) => ({
                                ...prev,
                                [cmp.id]: e.target.value,
                              }))
                            }
                            placeholder="İade Banka Referans No..."
                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                          />
                          <button
                            type="button"
                            disabled={busy || (refundRefs[cmp.id] || "").trim().length < 4}
                            onClick={() =>
                              void runFunding(cmp.id, {
                                action: "COMPLETE_BUDGET_REFUND",
                                refundBankTransactionRef: (refundRefs[cmp.id] || "").trim(),
                              })
                            }
                            className="rounded-lg bg-violet-700 px-3 py-1.5 font-bold text-white hover:bg-violet-800 disabled:opacity-50"
                          >
                            ✓ İadeyi Tamamla
                          </button>
                        </div>
                      ) : null}
                      {cmp.fundingRejectedReason ? (
                        <p className="rounded bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800">
                          Son Red Nedeni: {cmp.fundingRejectedReason}
                        </p>
                      ) : null}
                      {cmp.refundBankTransactionRef ? (
                        <p className="font-mono text-[11px] text-violet-800">
                          İade Ref: {cmp.refundBankTransactionRef} (
                          {(cmp.refundedTl ?? 0).toLocaleString("tr-TR")} TL)
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                      <span>Gelen Yayıncı Teklifleri ({cmpProposals.length})</span>
                      <span className="text-slate-500">
                        İlan sayacı: {cmp.proposalCount}
                      </span>
                    </div>
                    {cmpProposals.length === 0 ? (
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Bu kampanyaya henüz teklif gönderilmedi.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {cmpProposals.map((prp) => (
                          <div
                            key={prp.id}
                            className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">
                                {prp.creatorDisplayName} (@{prp.creatorUsername})
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className="font-black text-indigo-800">
                                  {prp.priceTl.toLocaleString("tr-TR")} TL
                                </span>
                                <span className="text-slate-500">
                                  • {prp.deliveryDays} gün
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    prp.status === "ACCEPTED"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : prp.status === "REJECTED"
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {prp.status === "ACCEPTED"
                                    ? "Onaylandı"
                                    : prp.status === "REJECTED"
                                      ? "Reddedildi"
                                      : "Beklemede"}
                                </span>
                              </div>
                            </div>
                            <p className="mt-1 text-slate-600">
                              {prp.pitchMessage}
                            </p>
                            {prp.status === "PENDING" &&
                            props.onAcceptProposalOrder ? (() => {
                              const exceedsRemaining =
                                isPrepaid &&
                                cmp.fundingStatus === "FUNDED" &&
                                prp.priceTl > (cmp.remainingTl ?? 0);
                              return (
                                <div className="mt-2 flex justify-end">
                                  <button
                                    type="button"
                                    disabled={
                                      busyProposalId === prp.id || exceedsRemaining
                                    }
                                    onClick={() => void acceptProposal(prp)}
                                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {exceedsRemaining
                                      ? `Kalan Bütçe Yetersiz (${(cmp.remainingTl ?? 0).toLocaleString("tr-TR")} TL)`
                                      : busyProposalId === prp.id
                                        ? "Sipariş Oluşturuluyor..."
                                        : "Marka Adına Onayla & Sipariş Aç"}
                                  </button>
                                </div>
                              );
                            })() : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                  <div>
                    <span className="text-slate-500">Bütçe: </span>
                    <strong className="text-sm font-black text-slate-950">
                      {cmp.budgetTl.toLocaleString("tr-TR")} TL
                    </strong>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!isPrepaid ? (
                      <button
                        type="button"
                        onClick={() => props.onToggleCampaignStatus(cmp.id)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-bold text-slate-700 hover:bg-slate-100"
                      >
                        {cmp.status === "OPEN" ? "İlanı Kapat" : "Yayına Aç"}
                      </button>
                    ) : null}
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
            );
          })}
        </div>
      )}

      {orphanProposals.length > 0 ? (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-xs">
          <h3 className="font-black text-amber-950">
            Arşivlenmiş veya Kampanyası Silinmiş Teklifler ({orphanProposals.length})
          </h3>
          <div className="mt-2 space-y-2">
            {orphanProposals.map((prp) => (
              <div
                key={prp.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
              >
                <div>
                  <span className="font-bold text-slate-900">
                    {prp.creatorDisplayName} (@{prp.creatorUsername})
                  </span>
                  <span className="ml-2 font-mono text-[11px] text-slate-500">
                    Kampanya ID: {prp.campaignId}
                  </span>
                  <p className="text-slate-600">{prp.pitchMessage}</p>
                </div>
                <div className="text-right">
                  <div className="font-black text-indigo-800">
                    {prp.priceTl.toLocaleString("tr-TR")} TL
                  </div>
                  <div className="text-[11px] text-slate-500">{prp.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
