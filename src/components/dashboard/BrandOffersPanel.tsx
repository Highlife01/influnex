"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { CheckCircle2, Copy, HandCoins, Percent, RefreshCw, Share2, XCircle } from "lucide-react";
import { INITIAL_CATEGORY_OPTIONS as INITIAL_CATEGORIES } from "@/lib/data/catalogOptions";
import { getInfluNexAuth } from "@/lib/firebase/authClient";
import {
  calculateCommissionBreakdownWithRate,
  formatMinorUnits,
  PLATFORM_COMMISSION_BPS,
} from "@/lib/finance/commission";
import { formatCommissionPercent } from "@/lib/finance/creatorCommission";
import type { BrandOfferRecord } from "@/lib/types/domain";

interface BrandOffersPanelProps {
  mode: "CREATOR" | "ADVERTISER";
  locale: string;
  creatorUsername?: string;
  onOrderCreated?: () => void;
}

const QUICK_CATEGORIES = [
  "giyim",
  "kozmetik",
  "elektronik",
  "cocuk",
  "muhasebe",
  "moda",
  "guzellik",
  "anne-ve-cocuk",
  "teknoloji",
  "ev-ve-dekorasyon",
  "yemek-ve-gastronomi",
  "ugc-icerik-uretimi",
];

const OFFER_STATUS_TEXT: Record<
  BrandOfferRecord["status"],
  { label: string; badge: string }
> = {
  PENDING_ADMIN_REVIEW: {
    label: "1/4 Admin Değerlendirmesinde",
    badge: "bg-amber-100 text-amber-900",
  },
  PENDING_CREATOR_APPROVAL: {
    label: "2/4 Yayıncı Onayı Bekliyor",
    badge: "bg-sky-100 text-sky-900",
  },
  ACCEPTED_AWAITING_PAYMENT: {
    label: "3/4 Peteks IBAN Ödeme Bekliyor",
    badge: "bg-emerald-100 text-emerald-900",
  },
  REJECTED_BY_ADMIN: {
    label: "Admin Tarafından Reddedildi",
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

export function BrandOffersPanel({
  mode,
  locale,
  creatorUsername,
  onOrderCreated,
}: BrandOffersPanelProps) {
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [offers, setOffers] = useState<BrandOfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [commissionBps, setCommissionBps] = useState<number>(
    PLATFORM_COMMISSION_BPS
  );
  const [isCustomCommission, setIsCustomCommission] = useState(false);

  useEffect(() => {
    const auth = getInfluNexAuth();
    if (!auth) {
      setAuthReady(true);
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setCurrentUser(fbUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const loadOffers = useCallback(async () => {
    if (!authReady) return;
    if (!currentUser) {
      setOffers([]);
      setLoadError("");
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const idToken = await currentUser.getIdToken();
      const [offersRes, payoutRes] = await Promise.all([
        fetch("/api/v1/brand-offers", {
          headers: { Authorization: `Bearer ${idToken}` },
          cache: "no-store",
        }),
        mode === "CREATOR"
          ? fetch("/api/v1/creators/payout-info", {
              headers: { Authorization: `Bearer ${idToken}` },
              cache: "no-store",
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!offersRes.ok) {
        const errData = (await offersRes.json().catch(() => ({}))) as {
          error?: string;
        };
        setLoadError(
          errData.error || "Teklifler yüklenemedi. Lütfen tekrar deneyin."
        );
      } else {
        const data = (await offersRes.json()) as {
          items?: BrandOfferRecord[];
        };
        setOffers(Array.isArray(data.items) ? data.items : []);
      }
      if (payoutRes?.ok) {
        const pData = (await payoutRes.json()) as {
          commissionBps?: number;
          isCustomCommission?: boolean;
        };
        if (typeof pData.commissionBps === "number") {
          setCommissionBps(pData.commissionBps);
          setIsCustomCommission(Boolean(pData.isCustomCommission));
        }
      }
    } catch {
      setLoadError("Teklif sunucusuna bağlanılamadı. Lütfen tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  }, [authReady, currentUser, mode]);

  useEffect(() => {
    void loadOffers();
  }, [loadOffers]);

  async function handleAction(
    offerId: string,
    action: "CREATOR_ACCEPT" | "CREATOR_REJECT" | "ADVERTISER_CANCEL"
  ) {
    setError("");
    setNotice("");
    const user = currentUser || getInfluNexAuth()?.currentUser;
    if (!user) {
      setError("Oturumunuz sona ermiş olabilir. Lütfen tekrar giriş yapın.");
      return;
    }
    setBusyId(offerId);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/v1/brand-offers/${offerId}/action`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        order?: { orderCode?: string };
      };
      if (!res.ok) {
        setError(data.error || "İşlem tamamlanamadı.");
      } else {
        if (action === "CREATOR_ACCEPT") {
          setNotice(
            `Teklif kabul edildi! Sipariş kodu: ${data.order?.orderCode || ""}. Marka Peteks IBAN ödemesini yaptığında çekime başlayabilirsiniz.`
          );
          onOrderCreated?.();
        } else if (action === "CREATOR_REJECT") {
          setNotice("Teklif reddedildi.");
        } else {
          setNotice("Teklif iptal edildi.");
        }
        await loadOffers();
      }
    } catch {
      setError("Bağlantı hatası oluştu.");
    } finally {
      setBusyId(null);
    }
  }

  const commPct = formatCommissionPercent(commissionBps);
  const payoutPct = formatCommissionPercent(10000 - commissionBps);
  const quickCats = INITIAL_CATEGORIES.filter((c) =>
    QUICK_CATEGORIES.includes(c.slugTr)
  );

  const cleanInviteUsername = (creatorUsername || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  const inviteUrl = cleanInviteUsername
    ? `https://www.influnex.com.tr/tr/influencer/${cleanInviteUsername}?kaynak=davet#ozel-teklif`
    : "";

  async function handleCopyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      // clipboard blocked
    }
  }

  return (
    <div className="space-y-4">
      {mode === "CREATOR" ? (
        <div className="space-y-3">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs ${
              isCustomCommission
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-slate-200 bg-slate-50 text-slate-800"
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              <Percent size={15} />
              {isCustomCommission
                ? `Size Özel Komisyon Oranı: %${commPct} komisyon • %${payoutPct} net hakediş`
                : `Platform Komisyon Oranı: %${commPct} komisyon • %${payoutPct} net hakediş`}
            </div>
            <span className="text-[11px] font-semibold opacity-80">
              {isCustomCommission
                ? "InfluNex yönetimi tarafından indirimli tanımlandı"
                : "Standart oran (yönetim özel indirim tanımlayabilir)"}
            </span>
          </div>

          {inviteUrl ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-extrabold text-indigo-900">
                  <Share2 size={14} />
                  Kendi Markanı Getir — Özel Teklif Linkin
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  DM&apos;den gelen markalara bu linki gönderin; sözleşme, Peteks emanet ödeme ve fatura güvencesiyle çalışın. Yönetim, getirdiğiniz işler için komisyonunuzu %0–%15 aralığına düşürebilir.
                </p>
                <code className="mt-1.5 block truncate rounded-lg border border-indigo-200 bg-white px-2.5 py-1 font-mono text-[11px] text-indigo-950">
                  {inviteUrl}
                </code>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black text-white hover:bg-indigo-700"
              >
                <Copy size={13} />
                {copiedInvite ? "Kopyalandı ✓" : "Linki Kopyala"}
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
            İlgi Alanına Göre Influencer Seç
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {quickCats.map((cat) => (
              <Link
                key={cat.slugTr}
                href={`/${locale}/influencer/${cat.slugTr}`}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-800"
              >
                {cat.nameTr}
              </Link>
            ))}
            <Link
              href={`/${locale}/influencer`}
              className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-black text-indigo-800 hover:bg-indigo-100"
            >
              Tüm {INITIAL_CATEGORIES.length} Kategori →
            </Link>
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HandCoins size={18} className="text-indigo-600" />
            <h3 className="text-base font-black text-slate-950">
              {mode === "CREATOR"
                ? `Gelen Özel Marka Teklifleri (${offers.length})`
                : `Özel Tekliflerim (${offers.length})`}
            </h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadOffers()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            Yenile
          </button>
        </div>

        {notice ? (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {error}
          </div>
        ) : null}
        {loadError ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void loadOffers()}
              className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-800"
            >
              Tekrar Dene
            </button>
          </div>
        ) : null}

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Yükleniyor...</p>
        ) : !loadError && offers.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            {mode === "CREATOR"
              ? "Henüz yönetici onaylı özel marka teklifiniz bulunmuyor."
              : "Bir influencer profilinden bütçenize uygun özel teklif gönderebilirsiniz."}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {offers.map((offer) => {
              const st = OFFER_STATUS_TEXT[offer.status];
              const finalMinor =
                offer.agreedPriceMinorUnits ?? offer.proposedPriceMinorUnits;
              const breakdown = calculateCommissionBreakdownWithRate(
                finalMinor,
                commissionBps,
                "TRY"
              );

              return (
                <div
                  key={offer.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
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
                        {offer.orderCode ? (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-800">
                            {offer.orderCode}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 font-bold text-slate-900">
                        {mode === "CREATOR"
                          ? `${offer.advertiserBrandName} • ${offer.categoryNameTr}`
                          : `${offer.creatorDisplayName} (@${offer.creatorUsername}) • ${offer.categoryNameTr}`}
                      </p>
                      <p className="mt-0.5 text-slate-600">
                        {offer.platform} • {offer.deliveryDays} gün teslim
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-black text-slate-950">
                        {formatMinorUnits(finalMinor, "TRY", "tr")}
                      </div>
                      {mode === "CREATOR" ? (
                        <div className="text-[11px] font-bold text-emerald-700">
                          Net hakedişiniz:{" "}
                          {formatMinorUnits(
                            breakdown.creatorNetPayoutMinorUnits,
                            "TRY",
                            "tr"
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700">
                    {offer.brief}
                  </p>
                  {offer.adminNote ? (
                    <p className="mt-1.5 text-[11px] text-slate-600">
                      <strong>Yönetici Notu:</strong> {offer.adminNote}
                    </p>
                  ) : null}

                  {mode === "CREATOR" &&
                  offer.status === "PENDING_CREATOR_APPROVAL" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === offer.id}
                        onClick={() =>
                          void handleAction(offer.id, "CREATOR_ACCEPT")
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CheckCircle2 size={14} />
                        Kabul Et (Ödeme Adımını Başlat)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === offer.id}
                        onClick={() =>
                          void handleAction(offer.id, "CREATOR_REJECT")
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                      >
                        <XCircle size={14} />
                        Reddet
                      </button>
                    </div>
                  ) : null}

                  {mode === "ADVERTISER" &&
                  (offer.status === "PENDING_ADMIN_REVIEW" ||
                    offer.status === "PENDING_CREATOR_APPROVAL") ? (
                    <div className="mt-3">
                      <button
                        type="button"
                        disabled={busyId === offer.id}
                        onClick={() =>
                          void handleAction(offer.id, "ADVERTISER_CANCEL")
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-60"
                      >
                        Teklifi İptal Et
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
