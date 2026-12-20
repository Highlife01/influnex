"use client";

import { useState } from "react";
import { MessageSquare, Send, Star } from "lucide-react";
import { getInfluNexAuth } from "@/lib/firebase/authClient";
import type { RealLedgerOrder } from "./dashboardTypes";

interface OrderMessageItem {
  id: string;
  orderId: string;
  orderCode: string;
  senderUid: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface OrderReviewItem {
  id: string;
  orderId: string;
  rating: number;
  comment: string;
  brandName: string;
  createdAt: string;
}

interface OrderCommunicationBoxProps {
  order: RealLedgerOrder;
  viewerRole: "ADVERTISER" | "CREATOR";
}

const REVIEWABLE_ORDER_STATUSES = new Set([
  "COMPLETED",
  "PAYOUT_PENDING",
  "PAYOUT_COMPLETED",
]);

export function OrderCommunicationBox({
  order,
  viewerRole,
}: OrderCommunicationBoxProps) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<OrderMessageItem[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const [review, setReview] = useState<OrderReviewItem | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState("");

  if (!order.isWorkflowOrder) {
    return null;
  }

  const orderKey = encodeURIComponent(order.id || order.orderCode);
  const effStatus = order.rawStatus || order.state;
  const isCompletedOrder = REVIEWABLE_ORDER_STATUSES.has(effStatus);
  const canLeaveReview = viewerRole === "ADVERTISER" && isCompletedOrder;

  async function getTokenOrThrow(): Promise<string> {
    const user = getInfluNexAuth().currentUser;
    if (!user) {
      throw new Error("Oturum doğrulanamadı; lütfen sayfayı yenileyin.");
    }
    return user.getIdToken();
  }

  async function loadThreadAndReview() {
    setLoading(true);
    setError("");
    try {
      const idToken = await getTokenOrThrow();
      const headers = { Authorization: `Bearer ${idToken}` };
      const [msgRes, revRes] = await Promise.all([
        fetch(`/api/v1/orders/${orderKey}/messages`, { headers }),
        isCompletedOrder
          ? fetch(`/api/v1/orders/${orderKey}/review`, { headers })
          : Promise.resolve(null),
      ]);

      const msgPayload = (await msgRes.json().catch(() => ({}))) as {
        items?: OrderMessageItem[];
        error?: string;
      };
      if (!msgRes.ok) {
        setError(msgPayload.error || "Mesajlar yüklenemedi.");
      } else {
        setMessages(Array.isArray(msgPayload.items) ? msgPayload.items : []);
      }

      if (revRes) {
        const revPayload = (await revRes.json().catch(() => ({}))) as {
          review?: OrderReviewItem | null;
        };
        if (revRes.ok && revPayload.review) {
          setReview(revPayload.review);
        }
      }
      setLoaded(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sipariş odası verisi yüklenemedi."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next && !loaded) {
      void loadThreadAndReview();
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const clean = messageDraft.trim();
    if (!clean || sendingMsg) return;
    setSendingMsg(true);
    setError("");
    try {
      const idToken = await getTokenOrThrow();
      const res = await fetch(`/api/v1/orders/${orderKey}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ body: clean }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: OrderMessageItem;
        error?: string;
      };
      if (!res.ok || !payload.message) {
        setError(payload.error || "Mesaj gönderilemedi.");
        return;
      }
      setMessages((prev) => [...prev, payload.message!]);
      setMessageDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mesaj gönderilemedi.");
    } finally {
      setSendingMsg(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    const cleanComment = reviewComment.trim();
    if (cleanComment.length < 5 || submittingReview) return;
    setSubmittingReview(true);
    setError("");
    setReviewSuccessMsg("");
    try {
      const idToken = await getTokenOrThrow();
      const res = await fetch(`/api/v1/orders/${orderKey}/review`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ rating, comment: cleanComment }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        review?: OrderReviewItem;
        error?: string;
      };
      if (!res.ok || !payload.review) {
        setError(payload.error || "Değerlendirme kaydedilemedi.");
        return;
      }
      setReview(payload.review);
      setReviewComment("");
      setReviewSuccessMsg(
        "Teşekkürler! Puanınız yayıncının herkese açık vitrinine eklendi."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Değerlendirme gönderilemedi."
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="mt-3 border-t border-slate-200 pt-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleToggle}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 hover:border-indigo-400 hover:text-indigo-700"
        >
          <MessageSquare size={12} />
          {open
            ? "Sipariş Mesajlarını Gizle"
            : loaded
              ? `Sipariş Mesajları (${messages.length})`
              : "Sipariş Mesajları"}
        </button>

        {canLeaveReview && !open ? (
          <button
            type="button"
            onClick={handleToggle}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
          >
            <Star size={12} />
            {review ? `Puanınız: ★ ${review.rating}.0` : "İçerik Üreticisini Puanla"}
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="mt-2.5 space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
          {loading ? (
            <p className="text-[11px] text-slate-500">
              Sipariş yazışmaları yükleniyor...
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-800"
            >
              {error}
            </p>
          ) : null}

          <div>
            <p className="font-bold text-slate-900">
              Sipariş İçi Yazışma ({order.orderCode})
            </p>
            {messages.length === 0 && !loading ? (
              <p className="mt-1 text-[11px] text-slate-500">
                Henüz mesaj yok. Brief detayı, ürün kargosu veya teslim zamanı için kısa not bırakabilirsiniz.
              </p>
            ) : (
              <div className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3 py-2 ${
                      m.senderRole === viewerRole
                        ? "bg-indigo-50 text-indigo-950"
                        : "bg-slate-100 text-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-slate-600">
                      <span>{m.senderName}</span>
                      {m.createdAt ? (
                        <span>
                          {new Date(m.createdAt).toLocaleString("tr-TR", {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 whitespace-pre-line text-xs leading-snug">
                      {m.body}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => void handleSendMessage(e)}
              className="mt-2.5 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                maxLength={1200}
                value={messageDraft}
                onChange={(e) => setMessageDraft(e.target.value)}
                placeholder="Karşı tarafa kısa mesaj yazın..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={sendingMsg || !messageDraft.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send size={12} />
                {sendingMsg ? "Gönderiliyor..." : "Gönder"}
              </button>
            </form>
          </div>

          {canLeaveReview ? (
            <div className="border-t border-slate-200 pt-3">
              {review ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-950">
                      Marka Değerlendirmeniz Yayınlandı
                    </span>
                    <span className="font-extrabold text-amber-800">
                      {"★".repeat(review.rating)} {review.rating}.0
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{review.comment}</p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitReview(e)}
                  className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-amber-950">
                      Tamamlanan Siparişi Değerlendirin
                    </span>
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="Puan">
                      {[1, 2, 3, 4, 5].map((starValue) => (
                        <button
                          key={starValue}
                          type="button"
                          onClick={() => setRating(starValue)}
                          aria-label={`${starValue} yıldız`}
                          className={`rounded-lg px-2 py-1 text-sm font-black transition ${
                            starValue <= rating
                              ? "bg-amber-400 text-amber-950"
                              : "bg-white text-slate-400 hover:text-amber-500"
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={500}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="İletişim, teslim hızı ve içerik kalitesi hakkında deneyiminizi yazın (en az 5 karakter)..."
                      className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview || reviewComment.trim().length < 5}
                      className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      {submittingReview ? "Kaydediliyor..." : "Puanı Yayınla"}
                    </button>
                  </div>
                </form>
              )}
              {reviewSuccessMsg ? (
                <p className="mt-1.5 text-[11px] font-bold text-emerald-700">
                  ✓ {reviewSuccessMsg}
                </p>
              ) : null}
            </div>
          ) : isCompletedOrder && review ? (
            <div className="border-t border-slate-200 pt-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <span className="font-bold text-amber-950">
                  Marka Değerlendirmesi: ★ {review.rating}.0
                </span>
                <p className="mt-1 text-slate-700">{review.comment}</p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
