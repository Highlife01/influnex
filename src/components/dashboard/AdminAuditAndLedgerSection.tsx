"use client";

import { useMemo, useState } from "react";
import { formatMinorUnits } from "@/lib/finance/commission";
import type {
  AdminAuditLogItem,
  AdminLedgerEntryItem,
  AdminOrderEventItem,
} from "./dashboardTypes";

interface AdminAuditAndLedgerSectionProps {
  ledgerEntries: AdminLedgerEntryItem[];
  orderEvents: AdminOrderEventItem[];
  auditLogs: AdminAuditLogItem[];
}

const ENTRY_TYPE_LABELS: Record<string, string> = {
  PAYMENT_COLLECTED: "Sipariş Tahsilatı",
  CAMPAIGN_BUDGET_COLLECTED: "Kampanya Bütçe Tahsilatı",
  CAMPAIGN_ALLOCATION_RELEASED: "Kampanya Alt Sipariş Tahsisi",
  CAMPAIGN_BUDGET_REFUNDED: "Kalan Bütçe İadesi",
  COMMISSION_RECOGNIZED: "Platform Komisyonu (%15)",
  CREATOR_PAYOUT_ACCRUED: "Yayıncı Hakediş Tahakkuku",
  CREATOR_PAYOUT_SETTLED: "Yayıncı IBAN Ödemesi (%85)",
  REFUND_ISSUED: "Sipariş İadesi",
  REVERSAL_ADJUSTMENT: "Ters Kayıt / Düzeltme",
};

function formatAuditDate(value?: string): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

function safeHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

function summarizeMetadata(metadata?: Record<string, unknown>): string {
  if (!metadata || Object.keys(metadata).length === 0) return "—";
  try {
    const serialized = JSON.stringify(metadata);
    return serialized.length > 180 ? `${serialized.slice(0, 177)}...` : serialized;
  } catch {
    return "—";
  }
}

export function AdminAuditAndLedgerSection({
  ledgerEntries,
  orderEvents,
  auditLogs,
}: AdminAuditAndLedgerSectionProps) {
  const [subTab, setSubTab] = useState<"ledger" | "events" | "audit">("ledger");
  const [entryTypeFilter, setEntryTypeFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const q = searchQuery.trim().toLowerCase();

  const filteredLedger = useMemo(() => {
    return ledgerEntries.filter((item) => {
      if (entryTypeFilter !== "ALL" && item.entryType !== entryTypeFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.orderCode,
        item.campaignCode,
        item.entryType,
        item.bankReferenceId,
        item.notes,
        item.createdBy,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [ledgerEntries, entryTypeFilter, q]);

  const filteredEvents = useMemo(() => {
    if (!q) return orderEvents;
    return orderEvents.filter((evt) => {
      const haystack = [
        evt.orderCode,
        evt.orderId,
        evt.previousStatus,
        evt.newStatus,
        evt.actorId,
        evt.actorRole,
        evt.reason,
        evt.bankReferenceId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orderEvents, q]);

  const filteredAudit = useMemo(() => {
    if (!q) return auditLogs;
    return auditLogs.filter((log) => {
      const haystack = [
        log.action,
        log.endpoint,
        log.actorUid,
        log.actorRole,
        log.ipKey,
        summarizeMetadata(log.metadata),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [auditLogs, q]);

  const totalCreditMinor = useMemo(
    () =>
      ledgerEntries
        .filter((e) => e.direction === "CREDIT")
        .reduce((sum, e) => sum + Number(e.amountMinorUnits || 0), 0),
    [ledgerEntries]
  );

  const totalDebitMinor = useMemo(
    () =>
      ledgerEntries
        .filter((e) => e.direction === "DEBIT")
        .reduce((sum, e) => sum + Number(e.amountMinorUnits || 0), 0),
    [ledgerEntries]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Muhasebe Defteri Kayıtları
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {ledgerEntries.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Alacak: {formatMinorUnits(totalCreditMinor, "TRY")} · Borç:{" "}
            {formatMinorUnits(totalDebitMinor, "TRY")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Sipariş Durum Olayları
          </p>
          <p className="mt-2 text-2xl font-bold text-indigo-700">
            {orderEvents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tüm teslim, revizyon, ödeme ve uyuşmazlık izleri
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            API & Admin Denetim Kayıtları
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {auditLogs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Son 200 yazma / onay / silme mutasyonu
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5">
          <p className="text-xs font-medium text-emerald-800">
            Süperadmin Görünürlüğü
          </p>
          <p className="mt-2 text-sm font-bold text-emerald-950">
            Tam Değiştirilemez İz
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Finans defteri, olay akışı ve API izleri salt okunur denetlenir.
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: "ledger" as const,
                label: `Muhasebe Defteri (${ledgerEntries.length})`,
              },
              {
                id: "events" as const,
                label: `Sipariş Olayları (${orderEvents.length})`,
              },
              {
                id: "audit" as const,
                label: `Sistem Denetim Kaydı (${auditLogs.length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  subTab === tab.id
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kod, dekont referansı, aktör veya not ara..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none sm:w-72"
          />
        </div>

        {subTab === "ledger" && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setEntryTypeFilter("ALL")}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  entryTypeFilter === "ALL"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Tümü ({ledgerEntries.length})
              </button>
              {Object.entries(ENTRY_TYPE_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEntryTypeFilter(key)}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    entryTypeFilter === key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredLedger.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                Seçilen filtreyle eşleşen muhasebe defteri kaydı bulunmuyor.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-3 font-semibold">Tarih</th>
                      <th className="py-3 pr-3 font-semibold">Tür & Kod</th>
                      <th className="py-3 pr-3 font-semibold">Yön / Tutar</th>
                      <th className="py-3 pr-3 font-semibold">
                        Banka Ref & Açıklama
                      </th>
                      <th className="py-3 font-semibold">İşlemi Yapan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLedger.map((entry) => (
                      <tr key={entry.id} className="align-top">
                        <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                          {formatAuditDate(entry.createdAt)}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800">
                            {ENTRY_TYPE_LABELS[entry.entryType] ||
                              entry.entryType}
                          </span>
                          <p className="mt-1 font-mono text-[11px] text-slate-500">
                            {entry.orderCode ||
                              entry.campaignCode ||
                              entry.orderId ||
                              entry.campaignId ||
                              "—"}
                          </p>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              entry.direction === "CREDIT"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {entry.direction}
                          </span>
                          <p className="mt-1 font-bold text-slate-900">
                            {formatMinorUnits(
                              Number(entry.amountMinorUnits || 0),
                              entry.currency === "USD" || entry.currency === "EUR"
                                ? entry.currency
                                : "TRY"
                            )}
                          </p>
                        </td>
                        <td className="py-3 pr-3 max-w-xs text-slate-700">
                          {entry.bankReferenceId && (
                            <p className="font-mono text-[11px] font-semibold text-slate-900">
                              Ref: {entry.bankReferenceId}
                            </p>
                          )}
                          <p className="text-slate-600">{entry.notes || "—"}</p>
                        </td>
                        <td className="py-3 font-mono text-[11px] text-slate-500">
                          {entry.createdBy || "SYSTEM"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {subTab === "events" && (
          <div className="mt-5">
            {filteredEvents.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                Eşleşen sipariş olayı bulunmuyor.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-3 font-semibold">Tarih</th>
                      <th className="py-3 pr-3 font-semibold">Sipariş</th>
                      <th className="py-3 pr-3 font-semibold">Durum Geçişi</th>
                      <th className="py-3 pr-3 font-semibold">Aktör</th>
                      <th className="py-3 font-semibold">
                        Sebep / Referans / Link
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEvents.map((evt) => {
                      const safeLink = safeHref(evt.referenceFileUrl);
                      return (
                        <tr key={evt.id} className="align-top">
                          <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                            {formatAuditDate(evt.createdAt)}
                          </td>
                          <td className="py-3 pr-3 font-mono font-semibold text-slate-900">
                            {evt.orderCode || evt.orderId}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                              {evt.previousStatus || "YENİ"}
                            </span>
                            <span className="mx-1 text-slate-400">→</span>
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-800">
                              {evt.newStatus}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              {evt.actorRole || "SYSTEM"}
                            </span>
                            <p className="mt-1 font-mono text-[11px] text-slate-500">
                              {evt.actorId || "—"}
                            </p>
                          </td>
                          <td className="py-3 max-w-sm text-slate-700">
                            <p>{evt.reason || "—"}</p>
                            {evt.bankReferenceId && (
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                Dekont/Ref: {evt.bankReferenceId}
                              </p>
                            )}
                            {safeLink && (
                              <a
                                href={safeLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-block font-semibold text-indigo-700 hover:underline"
                              >
                                Kanıt / İçerik Bağlantısını Aç ↗
                              </a>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {subTab === "audit" && (
          <div className="mt-5">
            {filteredAudit.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                Eşleşen denetim kaydı bulunmuyor.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-3 font-semibold">Tarih</th>
                      <th className="py-3 pr-3 font-semibold">
                        Aksiyon & Uç Nokta
                      </th>
                      <th className="py-3 pr-3 font-semibold">Aktör & IP</th>
                      <th className="py-3 font-semibold">Ayrıntı (Metadata)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAudit.map((log) => (
                      <tr key={log.id} className="align-top">
                        <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                          {formatAuditDate(log.createdAt)}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-flex rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                            {log.action}
                          </span>
                          <p className="mt-1 font-mono text-[11px] text-slate-500">
                            {log.endpoint || "—"}
                          </p>
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            {log.actorRole || "USER"}
                          </span>
                          <p className="mt-1 font-mono text-[11px] text-slate-700">
                            {log.actorUid || "—"}
                          </p>
                          {log.ipKey && (
                            <p className="font-mono text-[10px] text-slate-400">
                              IP: {log.ipKey}
                            </p>
                          )}
                        </td>
                        <td className="py-3 max-w-md font-mono text-[11px] text-slate-600 break-all">
                          {summarizeMetadata(log.metadata)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
