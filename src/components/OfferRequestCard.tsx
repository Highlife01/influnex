"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { HandCoins, Send } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import { hasLikelyFirebaseSession } from "@/lib/client/authSessionHint";
import { formatMinorUnits } from "@/lib/finance/commission";
import { tlAmountError } from "@/lib/finance/tlAmountInput";

interface OfferRequestCardProps {
  locale: string;
  creatorId: string;
  creatorDisplayName: string;
  categoryOptions: Array<{ slugTr: string; nameTr: string }>;
  defaultCategorySlug: string;
  platforms: Array<"INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC">;
}

export function OfferRequestCard({
  locale,
  creatorId,
  creatorDisplayName,
  categoryOptions,
  defaultCategorySlug,
  platforms,
}: OfferRequestCardProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [sourceChannel, setSourceChannel] = useState<
    "MARKETPLACE" | "CREATOR_INVITE"
  >("MARKETPLACE");
  const [categorySlug, setCategorySlug] = useState(
    defaultCategorySlug || categoryOptions[0]?.slugTr || "giyim"
  );
  const [platform, setPlatform] = useState<
    "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC"
  >(platforms[0] || "INSTAGRAM");
  const [priceTl, setPriceTl] = useState(3000);
  const [deliveryDays, setDeliveryDays] = useState(5);
  const [brief, setBrief] = useState("");
  const [floorPrices, setFloorPrices] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successCode, setSuccessCode] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("kaynak") === "davet") {
      setSourceChannel("CREATOR_INVITE");
      setOpen(true);
    } else if (window.location.hash === "#ozel-teklif") {
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let unsub: (() => void) | null = null;

    void hasLikelyFirebaseSession().then(async (hasSession) => {
      if (!active) return;
      if (!hasSession) {
        setCurrentUser(null);
        setUserRole(null);
        setAuthReady(true);
        return;
      }
      try {
        const [{ onAuthStateChanged }, { getInfluNexAuth }] =
          await Promise.all([
            import("firebase/auth"),
            import("@/lib/firebase/authClient"),
          ]);
        if (!active) return;
        const auth = getInfluNexAuth();
        unsub = onAuthStateChanged(auth, (fbUser) => {
          if (!active) return;
          setCurrentUser(fbUser);
          setAuthReady(true);
          if (!fbUser) {
            setUserRole(null);
            return;
          }
          fbUser
            .getIdTokenResult()
            .then((res) => {
              if (!active) return;
              const r = res.claims.role;
              setUserRole(typeof r === "string" ? r : null);
            })
            .catch(() => {
              if (active) setUserRole(null);
            });
        });
      } catch {
        if (active) setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open || Object.keys(floorPrices).length > 0) return;
    let active = true;
    fetch("/api/v1/category-pricing")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { pricesMinorUnits?: Record<string, number> } | null) => {
        if (active && data?.pricesMinorUnits) {
          setFloorPrices(data.pricesMinorUnits);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, floorPrices]);

  const currentFloorMinor = floorPrices[categorySlug] || 0;
  const isBelowFloor =
    currentFloorMinor > 0 && Math.round(priceTl * 100) < currentFloorMinor;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessCode("");

    const amountErr = tlAmountError(priceTl, "Teklif tutarı", 100);
    if (amountErr) {
      setError(amountErr);
      return;
    }
    if (brief.trim().length < 10) {
      setError("Lütfen en az 10 karakterlik kısa bir iş birliği özeti yazın.");
      return;
    }

    let activeUser = currentUser;
    if (!activeUser) {
      try {
        const { getInfluNexAuth } = await import("@/lib/firebase/authClient");
        activeUser = getInfluNexAuth()?.currentUser ?? null;
      } catch {
        activeUser = null;
      }
    }
    if (!activeUser) {
      setError(
        "Teklif göndermek için lütfen önce reklamveren hesabınızla giriş yapın."
      );
      return;
    }
    if (userRole === "CREATOR") {
      setError(
        "Özel fiyat teklifleri yalnızca reklamveren (marka) hesaplarından gönderilebilir."
      );
      return;
    }

    setSubmitting(true);
    try {
      const idToken = await activeUser.getIdToken();
      const res = await fetch("/api/v1/brand-offers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          creatorId,
          categorySlug,
          platform,
          proposedPriceMinorUnits: Math.round(priceTl * 100),
          deliveryDays,
          sourceChannel,
          brief: brief.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        offerCode?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Teklif gönderilemedi. Lütfen tekrar deneyin.");
      } else {
        setSuccessCode(data.offerCode || "TEK");
        setBrief("");
      }
    } catch {
      setError("Bağlantı hatası oluştu. Lütfen tekrar deneyin.");
    } finally {
      setSubmitting(false);
    }
  }

  const tr = locale === "tr";

  return (
    <section
      id="ozel-teklif"
      className="mt-8 scroll-mt-24 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
            <HandCoins size={15} />
            {tr ? "Özel Fiyat Teklifi" : "Custom Price Offer"}
          </div>
          <h3 className="mt-1 text-base font-black text-slate-950">
            {tr
              ? `${creatorDisplayName} için bütçenize özel teklif gönderin`
              : `Send a custom budget offer for ${creatorDisplayName}`}
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            {tr
              ? "Taban fiyatın altındaki teklifler (ör. 3.000 TL) doğrudan reddedilmez: Marka → Admin Onayı → Yayıncı Onayı → Peteks IBAN Ödeme akışıyla değerlendirilir."
              : "Custom budgets are reviewed through: Brand → Admin Approval → Creator Approval → Bank Transfer."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-sm hover:bg-indigo-700"
        >
          {open
            ? tr
              ? "Formu Kapat"
              : "Close"
            : tr
              ? "Özel Teklif Ver"
              : "Send Offer"}
        </button>
      </div>

      {open ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {authReady && !currentUser ? (
            <div className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
              {tr
                ? "Teklif göndermek için reklamveren hesabınızla giriş yapmalısınız."
                : "Sign in with a brand account to send a custom offer."}{" "}
              <Link
                href={`/${locale}/giris`}
                className="font-black text-indigo-700 underline"
              >
                {tr ? "Giriş Yap / Kayıt Ol →" : "Sign In / Register →"}
              </Link>
            </div>
          ) : null}
          {authReady && userRole === "CREATOR" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
              {tr
                ? "Yayıncı hesabı ile giriş yaptınız. Özel marka teklifleri yalnızca reklamveren (marka) hesaplarından gönderilebilir."
                : "Signed in as a creator. Custom offers can only be submitted from advertiser accounts."}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {tr ? "Kategori" : "Category"}
              </label>
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat.slugTr} value={cat.slugTr}>
                    {cat.nameTr}
                  </option>
                ))}
              </select>
              {currentFloorMinor > 0 ? (
                <p className="mt-1 text-[11px] font-semibold text-indigo-700">
                  Taban fiyat:{" "}
                  {formatMinorUnits(currentFloorMinor, "TRY", "tr")}
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {tr ? "Teklif Tutarı (TL)" : "Offer Amount (TL)"}
              </label>
              <TlAmountInput
                value={priceTl}
                onChange={setPriceTl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
              />
              {isBelowFloor ? (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  Taban altında: teklif önce yönetici değerlendirmesine düşer.
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {tr ? "Platform" : "Platform"}
              </label>
              <select
                value={platform}
                onChange={(e) =>
                  setPlatform(
                    e.target.value as "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC"
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="INSTAGRAM">Instagram</option>
                <option value="TIKTOK">TikTok</option>
                <option value="YOUTUBE">YouTube</option>
                <option value="UGC">UGC Video</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {tr ? "Teslim Süresi (Gün)" : "Delivery Days"}
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(Number(e.target.value) || 5)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {tr ? "İş Birliği Özeti / Brief" : "Campaign Brief"}
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder={
                tr
                  ? "Örn: 1 Instagram Reels + 2 Story ile yeni sezon ürün tanıtımı..."
                  : "Describe deliverables, target date, and product..."
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}{" "}
              {error.includes("giriş") ? (
                <Link
                  href={`/${locale}/giris`}
                  className="font-black underline"
                >
                  {tr ? "Giriş Yap" : "Sign In"}
                </Link>
              ) : null}
            </div>
          ) : null}

          {successCode ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
              Teklifiniz alındı (<strong>{successCode}</strong>)! Yönetici
              incelemesi sonrasında yayıncı onayına iletilecek ve onaylandığında
              Peteks IBAN ödeme adımı panelinizde açılacak.{" "}
              <Link
                href={`/${locale}/reklamveren/panel`}
                className="font-black underline"
              >
                Panele Git
              </Link>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-black text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Send size={13} />
            {submitting
              ? tr
                ? "Gönderiliyor..."
                : "Sending..."
              : tr
                ? "Teklifi Değerlendirmeye Gönder"
                : "Submit Offer"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
