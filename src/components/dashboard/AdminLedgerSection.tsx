"use client";

import { useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { formatMinorUnits } from "@/lib/finance/commission";
import type { OrderStatus } from "@/lib/types/domain";
import {
  type CreatorPayoutSummary,
  type RealLedgerOrder,
  safeCommissionBreakdown,
} from "./dashboardTypes";

const RAW_STATUS_LABELS: Record<string, string> = {
  PAYMENT_PENDING: "Ödeme Bekleniyor",
  PAYMENT_REVIEW: "Dekont İnceleniyor",
  PAID: "Emanette (Başlamayı Bekliyor)",
  IN_PROGRESS: "İçerik Üretiminde",
  CONTENT_SUBMITTED: "Taslak Yüklendi (Marka Onayı)",
  REVISION_REQUESTED: "Revizyon İstendi",
  CONTENT_APPROVED: "Taslak Onaylandı (Yayın Bekleniyor)",
  PUBLISHED: "Canlı Yayında (Teslim Onayı Bekliyor)",
  COMPLETED: "Teslim Onaylandı (%85 Bekliyor)",
  PAYOUT_PENDING: "%85 Hakediş Kuyruğunda",
  PAYOUT_COMPLETED: "%85 Ödeme Yapıldı",
  DISPUTED: "Uyuşmazlık / İtiraz",
  REFUND_PENDING: "İade İşleminde",
  REFUNDED: "İade Edildi",
  CANCELLED: "İptal Edildi",
};

function safeExternalUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

interface AdminLedgerSectionProps {
  ledgerOrders: RealLedgerOrder[];
  filteredLedgerOrders: RealLedgerOrder[];
  creatorPayouts?: Record<string, CreatorPayoutSummary>;
  ledgerFilter: string;
  setLedgerFilter: (v: string) => void;
  newOrdBrand: string;
  setNewOrdBrand: (v: string) => void;
  newOrdCreator: string;
  setNewOrdCreator: (v: string) => void;
  newOrdService: string;
  setNewOrdService: (v: string) => void;
  newOrdGrossTl: number;
  setNewOrdGrossTl: (v: number) => void;
  newOrdBankRef: string;
  setNewOrdBankRef: (v: string) => void;
  orderError: string;
  onCreateOrder: (e: React.FormEvent) => void;
  onAdvanceOrderState: (orderCode: string, payoutRef?: string) => void;
  onDeleteOrder: (orderCode: string) => void;
  onOrderTransition?: (
    order: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ) => Promise<void>;
  onOpenOrderContract?: (order: RealLedgerOrder) => Promise<void>;
  onOpenPaymentReceipt?: (receiptFilePath: string) => Promise<void>;
}

export function AdminLedgerSection(props: AdminLedgerSectionProps) {
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});
  const [actionReasons, setActionReasons] = useState<Record<string, string>>({});
  const [refundRefs, setRefundRefs] = useState<Record<string, string>>({});
  const [busyCode, setBusyCode] = useState("");

  async function runTransition(
    ord: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ) {
    if (!props.onOrderTransition) return;
    setBusyCode(ord.orderCode);
    try {
      await props.onOrderTransition(ord, targetStatus, reason, extra);
    } finally {
      setBusyCode("");
    }
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Gerçek Siparişler, Banka Dekontu & %85 Hakediş Defteri
          </span>
          <h2 className="mt-0.5 text-lg font-black text-slate-950">
            Kayıtlı Siparişler ({props.ledgerOrders.length})
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: "ALL", label: "Tümü" },
            { id: "PAYMENT_PENDING", label: "Ödeme Bekliyor" },
            { id: "PAYMENT_REVIEW", label: "Dekont Bekleyen" },
            { id: "PAID", label: "Aktif / Emanette" },
            { id: "COMPLETED", label: "Teslim Onaylı" },
            { id: "PAYOUT_COMPLETED", label: "%85 Ödendi" },
            { id: "DISPUTED_OR_REFUND", label: "Uyuşmazlık / İade" },
            { id: "CLOSED", label: "İptal / İade Edildi" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => props.setLedgerFilter(f.id)}
              className={`rounded-lg px-2.5 py-1 font-bold ${
                props.ledgerFilter === f.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={props.onCreateOrder}
        className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-xs sm:grid-cols-6"
      >
        <input
          type="text"
          required
          value={props.newOrdBrand}
          onChange={(e) => props.setNewOrdBrand(e.target.value)}
          placeholder="Gerçek Marka Adı"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <input
          type="text"
          required
          value={props.newOrdCreator}
          onChange={(e) => props.setNewOrdCreator(e.target.value)}
          placeholder="Influencer Adı"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <input
          type="text"
          required
          value={props.newOrdService}
          onChange={(e) => props.setNewOrdService(e.target.value)}
          placeholder="Hizmet Paketi"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <TlAmountInput
          required
          ariaLabel="Brüt Tutar (TL)"
          placeholder="Brüt Tutar (TL)"
          value={props.newOrdGrossTl}
          onChange={props.setNewOrdGrossTl}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <input
          type="text"
          required
          value={props.newOrdBankRef}
          onChange={(e) => props.setNewOrdBankRef(e.target.value)}
          placeholder="Gerçek Banka Dekont Ref No"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono"
        />
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-3 py-2 font-black text-white hover:bg-indigo-700"
        >
          + Gerçek Sipariş Kaydet
        </button>
      </form>

      {props.orderError ? (
        <p
          role="alert"
          className="mt-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700"
        >
          {props.orderError}
        </p>
      ) : null}

      {props.filteredLedgerOrders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-600">
          <strong className="block text-sm font-black text-slate-900">
            Henüz Kayıtlı Sipariş Bulunmuyor (0,00 TL)
          </strong>
          <p className="mt-1">
            Yukarıdaki formdan yeni bir sipariş ve banka dekont referansı
            girdiğinizde burada listelenir.
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2.5">Sipariş Kodu</th>
                <th className="py-2.5">Marka & Influencer</th>
                <th className="py-2.5">Markanın ödediği</th>
                <th className="py-2.5">Yayıncının kazancı</th>
                <th className="py-2.5">Banka Referansı</th>
                <th className="py-2.5">Durum</th>
                <th className="py-2.5">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {props.filteredLedgerOrders.map((ord) => {
                const b = safeCommissionBreakdown(ord.grossTl * 100);
                const effRaw = ord.rawStatus || ord.state;
                const statusLabel =
                  RAW_STATUS_LABELS[effRaw] ||
                  (ord.state === "PAYMENT_PENDING"
                    ? "Ödeme Bekleniyor"
                    : ord.state === "PAYMENT_REVIEW"
                      ? "Dekont İnceleniyor"
                      : ord.state === "PAID"
                        ? "Ödeme Bloke Edildi"
                        : ord.state === "COMPLETED"
                          ? "Teslim Onaylandı"
                          : ord.state === "CANCELLED"
                            ? "İptal Edildi"
                            : ord.state === "REFUNDED"
                              ? "İade Edildi"
                              : "%85 Ödeme Yapıldı");
                const isClosed =
                  ord.state === "CANCELLED" || ord.state === "REFUNDED";
                const isDisputeOrRefund =
                  effRaw === "DISPUTED" || effRaw === "REFUND_PENDING";
                const isBusy = busyCode === ord.orderCode;
                // The payout of a workflow order is recorded with the bank's own transfer reference.
                const needsPayoutRef =
                  ord.state === "COMPLETED" && Boolean(ord.isWorkflowOrder);
                const payoutRef = payoutRefs[ord.orderCode] || "";
                const refundRef = refundRefs[ord.orderCode] || "";
                const draftUrl = safeExternalUrl(ord.submittedContentUrl);
                const liveUrl = safeExternalUrl(ord.publishedPostUrl);
                const canAdvancePublish =
                  !ord.isWorkflowOrder || effRaw === "PUBLISHED";
                return (
                  <tr key={ord.orderCode} className="align-top">
                    <td className="py-3 font-mono font-bold text-indigo-950">
                      {ord.orderCode}
                      <span className="block font-sans text-[10px] font-normal text-slate-400">
                        {ord.createdAt}
                      </span>
                      {ord.isWorkflowOrder ? (
                        <span className="mt-0.5 inline-block rounded bg-indigo-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-indigo-700">
                          İş Akışı
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-600">
                          Manuel Defter
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <strong className="block text-slate-900">
                        {ord.brandName} → {ord.creatorName}
                      </strong>
                      <span className="block text-[11px] text-slate-500">
                        {ord.serviceTitle}
                      </span>
                      {ord.isWorkflowOrder ? (
                        <div className="mt-1 space-y-0.5 text-[10px] text-slate-600">
                          <div>
                            Revizyon: {ord.revisionsUsed ?? 0}/
                            {ord.maxRevisions ?? 2}
                            {ord.adDisclosureVerified
                              ? " • #reklam/#işbirliği onaylı"
                              : ""}
                          </div>
                          {ord.lastRevisionReason ? (
                            <div className="text-amber-800">
                              Son revizyon notu: {ord.lastRevisionReason}
                            </div>
                          ) : null}
                          {draftUrl ? (
                            <a
                              href={draftUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mr-2 inline-block font-semibold text-indigo-700 hover:underline"
                            >
                              Taslak İçerik ↗
                            </a>
                          ) : null}
                          {liveUrl ? (
                            <a
                              href={liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block font-semibold text-emerald-700 hover:underline"
                            >
                              Canlı Yayın ↗
                            </a>
                          ) : null}
                          {ord.disputeReason ? (
                            <div className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-800">
                              İtiraz: {ord.disputeReason}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 font-bold text-slate-900">
                      {formatMinorUnits(b.grossAmountMinorUnits)}
                    </td>
                    <td className="py-3 font-extrabold text-emerald-700">
                      {formatMinorUnits(b.creatorNetPayoutMinorUnits)}
                      {ord.creatorId && props.creatorPayouts?.[ord.creatorId] ? (
                        <span className="mt-1 block font-mono text-[10px] font-semibold text-slate-600">
                          {props.creatorPayouts[ord.creatorId]!.formattedIban} •{" "}
                          {props.creatorPayouts[ord.creatorId]!.bankAccountHolder} (
                          {props.creatorPayouts[ord.creatorId]!.taxStatus ===
                          "COMPANY_INVOICE"
                            ? "Şirket Faturası"
                            : "20/B İstisna"}
                          )
                        </span>
                      ) : ord.state === "COMPLETED" ? (
                        <span className="mt-1 block text-[10px] font-medium text-amber-700">
                          Yayıncı henüz IBAN eklemedi
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 font-mono text-[11px] text-slate-600">
                      <div>
                        {ord.fundingSource === "CAMPAIGN_PREPAID_BUDGET"
                          ? `PREPAID (${ord.fundedFromCampaignCode || "KAMPANYA"})`
                          : ord.bankTransactionRef || "—"}
                      </div>
                      {ord.payoutTransactionRef ? (
                        <div className="mt-0.5 text-[10px] font-semibold text-emerald-700">
                          Hakediş Ref: {ord.payoutTransactionRef}
                        </div>
                      ) : null}
                      {ord.receiptFilePath && props.onOpenPaymentReceipt ? (
                        <button
                          type="button"
                          onClick={() =>
                            void props.onOpenPaymentReceipt?.(ord.receiptFilePath!)
                          }
                          className="mt-0.5 block text-[10px] font-bold text-indigo-700 underline"
                        >
                          Dekontu Aç
                        </button>
                      ) : ord.isWorkflowOrder &&
                        (ord.rawStatus || ord.state) === "PAYMENT_REVIEW" ? (
                        <div className="mt-0.5 text-[10px] font-semibold text-amber-700">
                          Dekont dosyası yok
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                          isClosed
                            ? "bg-slate-200 text-slate-700"
                            : isDisputeOrRefund
                              ? "bg-rose-100 text-rose-900"
                              : ord.state === "PAYOUT_COMPLETED"
                                ? "bg-emerald-100 text-emerald-900"
                                : ord.state === "COMPLETED"
                                  ? "bg-indigo-100 text-indigo-900"
                                  : ord.state === "PAID"
                                    ? "bg-cyan-100 text-cyan-900"
                                    : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ord.isWorkflowOrder && props.onOpenOrderContract ? (
                          <button
                            type="button"
                            onClick={() => void props.onOpenOrderContract?.(ord)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                            title="Sipariş Sözleşmesi PDF"
                          >
                            <FileText size={12} />
                            Sözleşme
                          </button>
                        ) : null}

                        {isClosed ? (
                          <span className="font-semibold text-slate-500">
                            Kapalı ({statusLabel})
                          </span>
                        ) : effRaw === "REFUND_PENDING" &&
                          props.onOrderTransition ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              value={refundRef}
                              onChange={(e) =>
                                setRefundRefs((prev) => ({
                                  ...prev,
                                  [ord.orderCode]: e.target.value,
                                }))
                              }
                              placeholder="İade dekont ref no"
                              className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono"
                            />
                            <button
                              type="button"
                              disabled={isBusy || refundRef.trim().length < 4}
                              onClick={() =>
                                void runTransition(
                                  ord,
                                  "REFUNDED",
                                  `Süperadmin iadeyi tamamladı (${refundRef.trim()}).`,
                                  { bankTransactionRef: refundRef.trim() }
                                )
                              }
                              className="rounded-lg bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800 disabled:opacity-50"
                            >
                              İadeyi Tamamla
                            </button>
                          </div>
                        ) : ord.state === "PAYOUT_COMPLETED" ? (
                          <span className="font-bold text-emerald-700">
                            ✓ Ödendi
                          </span>
                        ) : ord.state === "PAYMENT_PENDING" ? (
                          <span className="font-semibold text-slate-500">
                            Marka ödeme bildirimi bekleniyor
                          </span>
                        ) : effRaw === "PAYMENT_REVIEW" ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={
                                isBusy ||
                                (Boolean(ord.isWorkflowOrder) &&
                                  (!ord.bankTransactionRef || !ord.receiptFilePath))
                              }
                              onClick={() =>
                                props.onAdvanceOrderState(ord.orderCode)
                              }
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              Dekontu Onayla
                            </button>
                            {ord.isWorkflowOrder && props.onOrderTransition ? (
                              <>
                                <input
                                  type="text"
                                  value={actionReasons[ord.orderCode] || ""}
                                  onChange={(e) =>
                                    setActionReasons((prev) => ({
                                      ...prev,
                                      [ord.orderCode]: e.target.value,
                                    }))
                                  }
                                  placeholder="Red sebebi (min 4 karakter)"
                                  className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                                />
                                <button
                                  type="button"
                                  disabled={
                                    isBusy ||
                                    (actionReasons[ord.orderCode] || "").trim()
                                      .length < 4
                                  }
                                  onClick={() =>
                                    void runTransition(
                                      ord,
                                      "PAYMENT_PENDING",
                                      (
                                        actionReasons[ord.orderCode] || ""
                                      ).trim()
                                    )
                                  }
                                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                                >
                                  Dekontu Reddet
                                </button>
                              </>
                            ) : null}
                          </div>
                        ) : ord.state === "COMPLETED" ? (
                          <>
                            {needsPayoutRef ? (
                              <input
                                type="text"
                                value={payoutRef}
                                onChange={(e) =>
                                  setPayoutRefs((prev) => ({
                                    ...prev,
                                    [ord.orderCode]: e.target.value,
                                  }))
                                }
                                aria-label={`${ord.orderCode} hakediş ödemesi banka işlem referansı`}
                                placeholder="Hakediş banka ref no"
                                className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono"
                              />
                            ) : null}
                            <button
                              type="button"
                              disabled={
                                (needsPayoutRef && payoutRef.trim().length < 4) ||
                                Boolean(
                                  ord.creatorId &&
                                    !props.creatorPayouts?.[ord.creatorId]
                                )
                              }
                              onClick={() =>
                                props.onAdvanceOrderState(
                                  ord.orderCode,
                                  payoutRef
                                )
                              }
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              %85 Hakedişi Öde
                            </button>
                          </>
                        ) : canAdvancePublish ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              props.onAdvanceOrderState(ord.orderCode)
                            }
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            Teslimi Onayla
                          </button>
                        ) : (
                          <span className="font-semibold text-slate-600">
                            {statusLabel}
                          </span>
                        )}

                        {!isClosed &&
                        ord.isWorkflowOrder &&
                        props.onOrderTransition &&
                        (effRaw === "DISPUTED" || effRaw === "PAID") ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runTransition(
                                ord,
                                "REFUND_PENDING",
                                (actionReasons[ord.orderCode] || "").trim() ||
                                  "Süperadmin işlemi iade kuyruğuna aldı."
                              )
                            }
                            className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                          >
                            İade Başlat
                          </button>
                        ) : null}

                        {!isClosed &&
                        ord.isWorkflowOrder &&
                        props.onOrderTransition &&
                        (effRaw === "IN_PROGRESS" ||
                          effRaw === "CONTENT_SUBMITTED" ||
                          effRaw === "REVISION_REQUESTED") ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runTransition(
                                ord,
                                "DISPUTED",
                                (actionReasons[ord.orderCode] || "").trim() ||
                                  "Süperadmin siparişi uyuşmazlık incelemesine aldı."
                              )
                            }
                            className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                          >
                            Uyuşmazlığa Al
                          </button>
                        ) : null}

                        {!isClosed ? (
                          <button
                            type="button"
                            onClick={() => props.onDeleteOrder(ord.orderCode)}
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            title="Ödenmemiş Siparişi İptal Et"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
