"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { formatMinorUnits } from "@/lib/finance/commission";
import {
  type RealLedgerOrder,
  safeCommissionBreakdown,
} from "./dashboardTypes";

interface AdminLedgerSectionProps {
  ledgerOrders: RealLedgerOrder[];
  filteredLedgerOrders: RealLedgerOrder[];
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
}

export function AdminLedgerSection(props: AdminLedgerSectionProps) {
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});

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
            { id: "PAYMENT_REVIEW", label: "Dekont Bekleyen" },
            { id: "PAID", label: "Ödemesi Bloke" },
            { id: "COMPLETED", label: "Teslim Onaylı" },
            { id: "PAYOUT_COMPLETED", label: "%85 Ödendi" },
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
                const statusLabel =
                  ord.state === "PAYMENT_PENDING"
                    ? "Ödeme Bekleniyor"
                    : ord.state === "PAYMENT_REVIEW"
                      ? "Dekont İnceleniyor"
                      : ord.state === "PAID"
                        ? "Ödeme Bloke Edildi"
                        : ord.state === "COMPLETED"
                          ? "Teslim Onaylandı"
                          : "%85 Ödeme Yapıldı";
                // The payout of a workflow order is recorded with the bank's own transfer reference.
                const needsPayoutRef =
                  ord.state === "COMPLETED" && Boolean(ord.isWorkflowOrder);
                const payoutRef = payoutRefs[ord.orderCode] || "";
                return (
                  <tr key={ord.orderCode}>
                    <td className="py-3 font-mono font-bold text-indigo-950">
                      {ord.orderCode}
                      <span className="block font-sans text-[10px] font-normal text-slate-400">
                        {ord.createdAt}
                      </span>
                    </td>
                    <td className="py-3">
                      <strong className="block text-slate-900">
                        {ord.brandName} → {ord.creatorName}
                      </strong>
                      <span className="text-[11px] text-slate-500">
                        {ord.serviceTitle}
                      </span>
                    </td>
                    <td className="py-3 font-bold text-slate-900">
                      {formatMinorUnits(b.grossAmountMinorUnits)}
                    </td>
                    <td className="py-3 font-extrabold text-emerald-700">
                      {formatMinorUnits(b.creatorNetPayoutMinorUnits)}
                    </td>
                    <td className="py-3 font-mono text-[11px] text-slate-600">
                      {ord.bankTransactionRef}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                          ord.state === "PAYOUT_COMPLETED"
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
                      <div className="flex items-center gap-1.5">
                        {ord.state === "PAYOUT_COMPLETED" ? (
                          <span className="font-bold text-emerald-700">
                            ✓ Ödendi
                          </span>
                        ) : ord.state === "PAYMENT_PENDING" ? (
                          <span className="font-semibold text-slate-500">
                            Marka ödeme bildirimi bekleniyor
                          </span>
                        ) : (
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
                              disabled={needsPayoutRef && payoutRef.trim().length < 4}
                              onClick={() =>
                                props.onAdvanceOrderState(ord.orderCode, payoutRef)
                              }
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {ord.state === "PAYMENT_REVIEW"
                                ? "Dekontu Onayla"
                                : ord.state === "PAID"
                                  ? "Teslimi Onayla"
                                  : "%85 Hakedişi Öde"}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => props.onDeleteOrder(ord.orderCode)}
                          className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                          title="Ödenmemiş Siparişi İptal Et"
                        >
                          <Trash2 size={13} />
                        </button>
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
