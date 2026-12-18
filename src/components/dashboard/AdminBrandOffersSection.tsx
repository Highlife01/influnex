"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { formatMinorUnits } from "@/lib/finance/commission";
import { tlAmountError } from "@/lib/finance/tlAmountInput";
import type { BrandOfferRecord } from "@/lib/types/domain";

interface AdminBrandOffersSectionProps {
  offers: BrandOfferRecord[];
  onOfferAction: (
    offerId: string,
    action: "ADMIN_APPROVE" | "ADMIN_REJECT",
    options?: { agreedPriceMinorUnits?: number; note?: string }
  ) => Promise<boolean>;
}

const STATUS_LABELS: Record<
  BrandOfferRecord["status"],
  { label: string; badge: string }
> = {
  PENDING_ADMIN_REVIEW: {
    label: "1/4 Admin Onayı Bekliyor",
    badge: "bg-amber-100 text-amber-900",
  },
  PENDING_CREATOR_APPROVAL: {
    label: "2/4 Yayıncı Onayı Bekliyor",
    badge: "bg-sky-100 text-sky-900",
  },
  ACCEPTED_AWAITING_PAYMENT: {
    label: "3/4 Kabul • Peteks IBAN Bekliyor",
    badge: "bg-emerald-100 text-emerald-900",
  },
  REJECTED_BY_ADMIN: {
    label: "Admin Reddetti",
    badge: "bg-red-100 text-red-800",
  },
  REJECTED_BY_CREATOR: {
    label: "Yayıncı Reddetti",
    badge: "bg-rose-100 text-rose-800",
  },
  CANCELLED: {
    label: "İptal Edildi",
    badge: "bg-slate-100 text-slate-600",
  },
};

export function AdminBrandOffersSection({
  offers,
  onOfferAction,
}: AdminBrandOffersSectionProps) {
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "ACTIVE" | "CLOSED">(
    "ALL"
  );
  const [draftAgreedTl, setDraftAgreedTl] = useState<Record<string, number>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const pendingCount = useMemo(
    () => offers.filter((o) => o.status === "PENDING_ADMIN_REVIEW").length,
    [offers]
  );

  const filtered = useMemo(() => {
    return offers.filter((o) => {
      if (filter === "PENDING") return o.status === "PENDING_ADMIN_REVIEW";
      if (filter === "ACTIVE") {
        return (
          o.status === "PENDING_CREATOR_APPROVAL" ||
          o.status === "ACCEPTED_AWAITING_PAYMENT"
        );
      }
      if (filter === "CLOSED") {
        return (
          o.status === "REJECTED_BY_ADMIN" ||
          o.status === "REJECTED_BY_CREATOR" ||
          o.status === "CANCELLED"
        );
      }
      return true;
    });
  }, [offers, filter]);

  async function handleApprove(offer: BrandOfferRecord) {
    const proposedTl = Math.round(offer.proposedPriceMinorUnits / 100);
    const chosenTl: number = draftAgreedTl[offer.id] ?? proposedTl;
    const err = tlAmountError(chosenTl, "Onaylanan tutar", 100);
    if (err) {
      setErrors((prev) => ({ ...prev, [offer.id]: err }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next[offer.id];
      return next;
    });
    setBusyId(offer.id);
    await onOfferAction(offer.id, "ADMIN_APPROVE", {
      agreedPriceMinorUnits: Math.round(chosenTl * 100),
      note: draftNotes[offer.id]?.trim() || undefined,
    });
    setBusyId(null);
  }

  async function handleReject(offer: BrandOfferRecord) {
    setBusyId(offer.id);
    await onOfferAction(offer.id, "ADMIN_REJECT", {
      note: draftNotes[offer.id]?.trim() || undefined,
    });
    setBusyId(null);
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Özel Fiyat Teklif Değerlendirme Kuyruğu
          </span>
          <h2 className="mt-0.5 text-lg font-black text-slate-950">
            Marka Özel Teklifleri ({offers.length}) • Bekleyen: {pendingCount}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Akış: <strong>Marka Teklif Gönderir</strong> →{" "}
            <strong>Admin Onaylar</strong> →{" "}
            <strong>Yayıncı Onaylar</strong> →{" "}
            <strong>Peteks IBAN Ödeme Siparişi Açılır</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ["ALL", "Tümü"],
              ["PENDING", `Onay Bekleyen (${pendingCount})`],
              ["ACTIVE", "Süreçte"],
              ["CLOSED", "Kapanan"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl px-3 py-1.5 font-bold ${
                filter === key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
          Bu filtrede henüz özel marka teklifi bulunmuyor.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {filtered.map((offer) => {
            const st = STATUS_LABELS[offer.status];
            const proposedTl = Math.round(offer.proposedPriceMinorUnits / 100);
            const agreedInputTl: number =
              draftAgreedTl[offer.id] ??
              Math.round(
                (offer.agreedPriceMinorUnits ??
                  offer.proposedPriceMinorUnits) / 100
              );
            const isBelowFloor =
              offer.categoryFloorMinorUnits > 0 &&
              offer.proposedPriceMinorUnits < offer.categoryFloorMinorUnits;

            return (
              <div
                key={offer.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-700">
                        {offer.offerCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${st.badge}`}
                      >
                        {st.label}
                      </span>
                      {offer.sourceChannel === "CREATOR_INVITE" ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
                          Yayıncı Daveti
                        </span>
                      ) : null}
                      {isBelowFloor ? (
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-orange-900">
                          Taban Fiyat Altında
                        </span>
                      ) : null}
                      {offer.orderCode ? (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-800">
                          Sipariş: {offer.orderCode}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-sm font-black text-slate-950">
                      {offer.advertiserBrandName} → {offer.creatorDisplayName}{" "}
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        (@{offer.creatorUsername})
                      </span>
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      {offer.categoryNameTr} • {offer.platform} •{" "}
                      {offer.deliveryDays} gün teslim
                      {offer.categoryFloorMinorUnits > 0
                        ? ` • Kategori Tabanı: ${formatMinorUnits(offer.categoryFloorMinorUnits, "TRY", "tr")}`
                        : ""}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">
                      Marka Teklifi
                    </div>
                    <div className="text-lg font-black text-slate-950">
                      {formatMinorUnits(
                        offer.proposedPriceMinorUnits,
                        "TRY",
                        "tr"
                      )}
                    </div>
                    {offer.agreedPriceMinorUnits &&
                    offer.agreedPriceMinorUnits !==
                      offer.proposedPriceMinorUnits ? (
                      <div className="text-[11px] font-bold text-emerald-700">
                        Onaylanan:{" "}
                        {formatMinorUnits(
                          offer.agreedPriceMinorUnits,
                          "TRY",
                          "tr"
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>

                <p className="mt-3 rounded-xl border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                  {offer.brief}
                </p>

                {offer.adminNote ? (
                  <p className="mt-2 text-[11px] text-slate-600">
                    <strong>Admin Notu:</strong> {offer.adminNote}
                  </p>
                ) : null}
                {offer.creatorNote ? (
                  <p className="mt-1 text-[11px] text-slate-600">
                    <strong>Yayıncı Notu:</strong> {offer.creatorNote}
                  </p>
                ) : null}

                {offer.status === "PENDING_ADMIN_REVIEW" ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-slate-200 pt-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-700">
                        Onay / Revize Tutarı (TL)
                      </label>
                      <div className="w-36">
                        <TlAmountInput
                          value={agreedInputTl}
                          onChange={(v) =>
                            setDraftAgreedTl((prev) => ({
                              ...prev,
                              [offer.id]: v,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                        />
                      </div>
                      {agreedInputTl !== proposedTl ? (
                        <span className="mt-0.5 block text-[10px] text-indigo-700">
                          Karşı tutar yayıncıya iletilecek
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-[200px] flex-1">
                      <label className="mb-1 block text-[11px] font-bold text-slate-700">
                        Not (Yayıncı / Marka Görür, Opsiyonel)
                      </label>
                      <input
                        type="text"
                        value={draftNotes[offer.id] || ""}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({
                            ...prev,
                            [offer.id]: e.target.value,
                          }))
                        }
                        placeholder="Örn: 3.000 TL teklif uygun görüldü..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busyId === offer.id}
                      onClick={() => void handleApprove(offer)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 size={14} />
                      Onayla & Yayıncıya İlet
                    </button>
                    <button
                      type="button"
                      disabled={busyId === offer.id}
                      onClick={() => void handleReject(offer)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                    >
                      <XCircle size={14} />
                      Reddet
                    </button>
                    {errors[offer.id] ? (
                      <p className="w-full text-[11px] font-semibold text-red-600">
                        {errors[offer.id]}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
