"use client";

import Link from "next/link";
import { ExternalLink, Mail, Phone } from "lucide-react";
import { InlineDeleteConfirmButton } from "./InlineDeleteConfirmButton";
import { buildTelHref, formatPhoneDisplay } from "@/lib/contact/phone";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { sanitizeSocialUrl } from "@/lib/social/creatorSocialLinks";
import {
  buildInviteGmailUrl,
  type CreatorPayoutSummary,
  type RealCreatorItem,
} from "./dashboardTypes";

interface AdminCreatorsSectionProps {
  locale: string;
  adminCreators: RealCreatorItem[];
  creatorPayouts?: Record<string, CreatorPayoutSummary>;
  newCrName: string;
  setNewCrName: (v: string) => void;
  newCrHandle: string;
  setNewCrHandle: (v: string) => void;
  newCrEmail: string;
  setNewCrEmail: (v: string) => void;
  newCrCity: string;
  setNewCrCity: (v: string) => void;
  newCrCategory: string;
  setNewCrCategory: (v: string) => void;
  newCrPlatform: RealCreatorItem["platform"];
  setNewCrPlatform: (v: RealCreatorItem["platform"]) => void;
  newCrFollowers: number;
  setNewCrFollowers: (v: number) => void;
  newCrIsLeader: boolean;
  setNewCrIsLeader: (v: boolean) => void;
  onAddCreator: (e: React.FormEvent) => void;
  onUpdateEmail: (id: string, email: string) => void;
  onSaveEmail?: (id: string, email: string) => void;
  onUpdatePhone?: (id: string, phone: string) => void;
  onSavePhone?: (id: string, phone: string) => void;
  onToggleLeader: (id: string) => void;
  onToggleSocialVerified?: (id: string) => void;
  onDeleteCreator: (id: string) => void | Promise<void>;
}

export function AdminCreatorsSection(props: AdminCreatorsSectionProps) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Gerçek Influencer & Tanıtım Yönetimi
          </span>
          <h2 className="mt-0.5 text-lg font-black text-slate-950">
            Doğrulanmış Gerçek Influencer Profilleri ({props.adminCreators.length})
          </h2>
        </div>
        <span className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
          Yalnızca Gerçek Onaylı Üreticiler
        </span>
      </div>

      <form
        onSubmit={props.onAddCreator}
        className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs sm:grid-cols-3 lg:grid-cols-9"
      >
        <input
          type="text"
          required
          value={props.newCrName}
          onChange={(e) => props.setNewCrName(e.target.value)}
          placeholder="Ad Soyad"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <input
          type="text"
          required
          value={props.newCrHandle}
          onChange={(e) => props.setNewCrHandle(e.target.value)}
          placeholder="@kullaniciadi"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <input
          type="email"
          value={props.newCrEmail}
          onChange={(e) => props.setNewCrEmail(e.target.value)}
          placeholder="Gerçek E-Posta (Opsiyonel)"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <select
          value={props.newCrCity}
          onChange={(e) => props.setNewCrCity(e.target.value)}
          aria-label="Şehir"
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2"
        >
          {INITIAL_CITIES.map((city) => (
            <option key={city.slug} value={city.nameTr}>
              {city.plateCode} - {city.nameTr}
            </option>
          ))}
        </select>
        <select
          value={props.newCrCategory}
          onChange={(e) => props.setNewCrCategory(e.target.value)}
          aria-label="Kategori"
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2"
        >
          {INITIAL_CATEGORIES.map((cat) => (
            <option key={cat.slugTr} value={cat.nameTr}>
              {cat.nameTr}
            </option>
          ))}
        </select>
        <select
          value={props.newCrPlatform}
          onChange={(e) =>
            props.setNewCrPlatform(
              e.target.value as RealCreatorItem["platform"]
            )
          }
          aria-label="Kanal"
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2"
        >
          <option value="INSTAGRAM">Instagram</option>
          <option value="TIKTOK">TikTok</option>
          <option value="YOUTUBE">YouTube</option>
          <option value="UGC">UGC Video</option>
        </select>
        <input
          type="number"
          min={0}
          value={props.newCrFollowers}
          onChange={(e) => props.setNewCrFollowers(Number(e.target.value))}
          placeholder="Takipçi Sayısı"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2"
        />
        <label className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 font-bold text-amber-950">
          <input
            type="checkbox"
            checked={props.newCrIsLeader}
            onChange={(e) => props.setNewCrIsLeader(e.target.checked)}
          />
          👑 Lider
        </label>
        <button
          type="submit"
          className="rounded-xl bg-emerald-600 px-3 py-2 font-black text-white hover:bg-emerald-700"
        >
          + Kaydet
        </button>
      </form>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <th className="px-3 py-2.5">Influencer</th>
              <th className="px-3 py-2.5">Şehir & Kategori</th>
              <th className="px-3 py-2.5">Takipçi & Etkileşim</th>
              <th className="px-3 py-2.5">Gizli İletişim (Sadece Süperadmin)</th>
              <th className="px-3 py-2.5">Davet & Rozet İşlemleri</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {props.adminCreators.map((cr) => {
              const hasValidEmail =
                cr.email.includes("@") && cr.email.includes(".");
              return (
                <tr key={cr.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-sm font-black text-slate-950">
                        {cr.name}
                      </strong>
                      {cr.isLeader ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                          👑 Influencer Lideri
                        </span>
                      ) : null}
                      {cr.socialVerified ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                          ✓ Hesap Doğrulandı
                        </span>
                      ) : null}
                      {cr.status !== "APPROVED" ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                          {cr.status === "DRAFT"
                            ? "Taslak (Vitrin Dışı)"
                            : cr.status === "SUSPENDED"
                              ? "Askıda"
                              : "İncelemede"}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-indigo-600">
                      {(() => {
                        const safePrimaryUrl = sanitizeSocialUrl(
                          cr.socialUrl ||
                            cr.socialLinks?.INSTAGRAM ||
                            cr.socialLinks?.TIKTOK ||
                            cr.socialLinks?.YOUTUBE
                        );
                        return safePrimaryUrl ? (
                          <a
                            href={safePrimaryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono font-bold hover:underline"
                          >
                            {cr.handle} ↗
                          </a>
                        ) : (
                          <span className="font-mono font-bold text-slate-500">
                            {cr.handle} (Sosyal link eklenmedi)
                          </span>
                        );
                      })()}
                      {sanitizeSocialUrl(cr.socialLinks?.TIKTOK) ? (
                        <a
                          href={sanitizeSocialUrl(cr.socialLinks?.TIKTOK)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-bold text-slate-900 hover:underline"
                        >
                          TikTok ↗
                        </a>
                      ) : null}
                      <span className="text-slate-400">•</span>
                      <span className="font-semibold text-slate-600">
                        {cr.platforms?.length
                          ? cr.platforms.join(" • ")
                          : cr.platform}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <strong className="text-slate-900">
                      {cr.city || "Şehir belirtilmedi"}
                    </strong>
                    <span className="block text-slate-500">
                      {cr.category || "Kategori seçilmedi"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <strong className="text-slate-900">
                      {cr.followers.toLocaleString("tr-TR")}
                    </strong>
                    <span className="block font-bold text-emerald-700">
                      %{cr.erPercent.toFixed(2)} Etkileşim
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="space-y-1.5">
                      <input
                        type="email"
                        value={cr.email}
                        onChange={(e) => props.onUpdateEmail(cr.id, e.target.value)}
                        onBlur={(e) => props.onSaveEmail?.(cr.id, e.target.value)}
                        placeholder="Kendi gerçek mailini girin..."
                        className="w-56 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="tel"
                          value={cr.phone || ""}
                          onChange={(e) =>
                            props.onUpdatePhone?.(cr.id, e.target.value)
                          }
                          onBlur={(e) =>
                            props.onSavePhone?.(cr.id, e.target.value)
                          }
                          placeholder="Telefon (Gizli • Süperadmin)..."
                          className="w-56 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                        {buildTelHref(cr.phone) ? (
                          <a
                            href={buildTelHref(cr.phone) || undefined}
                            title={`Ara: ${formatPhoneDisplay(cr.phone)}`}
                            className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Phone size={12} />
                          </a>
                        ) : null}
                      </div>
                      {(() => {
                        const payout = props.creatorPayouts?.[cr.id];
                        if (!payout?.iban) {
                          return (
                            <p className="text-[11px] text-slate-400">
                              Ödeme / IBAN bilgisi henüz eklenmedi
                            </p>
                          );
                        }
                        return (
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] text-emerald-950">
                            <div className="font-mono font-bold">
                              {payout.formattedIban || payout.iban}
                            </div>
                            <div className="text-[10px] text-emerald-800">
                              {payout.bankAccountHolder || "—"} •{" "}
                              {payout.bankName || "Banka"} •{" "}
                              {payout.taxStatus === "COMPANY_INVOICE"
                                ? "Şirket Faturası"
                                : "20/B İstisna"}
                            </div>
                            {(payout.taxOffice || payout.taxNumber) && (
                              <div className="text-[10px] text-emerald-700">
                                {payout.taxOffice} {payout.taxNumber}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasValidEmail ? (
                        <a
                          href={buildInviteGmailUrl(cr)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                        >
                          <Mail size={12} />
                          Gmail ile Tanıtım Yolla
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => props.onToggleLeader(cr.id)}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-bold text-amber-900 hover:bg-amber-100"
                      >
                        {cr.isLeader ? "👑 Lider Kaldır" : "👑 Lider Yap"}
                      </button>
                      {props.onToggleSocialVerified ? (
                        <button
                          type="button"
                          onClick={() => props.onToggleSocialVerified?.(cr.id)}
                          className={`rounded-lg border px-2.5 py-1.5 font-bold ${
                            cr.socialVerified
                              ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                              : "border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
                          }`}
                        >
                          {cr.socialVerified
                            ? "✓ Doğrulamayı Kaldır"
                            : "✓ Hesabı Onayla"}
                        </button>
                      ) : null}
                      {cr.status === "APPROVED" ? (
                        <Link
                          href={`/${props.locale}/influencer/${cr.username}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-indigo-700 hover:border-indigo-400"
                        >
                          Vitrin <ExternalLink size={12} />
                        </Link>
                      ) : (
                        <span
                          title="Yayıncı şehir ve kategori ekleyip onaylandığında vitrin açılır."
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-400"
                        >
                          Taslak
                        </span>
                      )}
                      {cr.username !== "guldkoc" ? (
                        <InlineDeleteConfirmButton
                          targetLabel={`${cr.name} (@${cr.username})`}
                          idleTitle="Profili Sil"
                          idleClassName="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                          onConfirmDelete={() => props.onDeleteCreator(cr.id)}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
