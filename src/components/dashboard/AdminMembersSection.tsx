"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Mail,
  Phone,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { InlineDeleteConfirmButton } from "./InlineDeleteConfirmButton";
import { buildTelHref, formatPhoneDisplay } from "@/lib/contact/phone";
import {
  INITIAL_CATEGORY_OPTIONS as INITIAL_CATEGORIES,
  INITIAL_CITY_OPTIONS as INITIAL_CITIES,
} from "@/lib/data/catalogOptions";
import { sanitizeCsvCell } from "@/lib/finance/commission";
import type {
  AdvertiserProfileSummary,
  CreatorPayoutSummary,
  RealCreatorItem,
  RegisteredMemberItem,
} from "./dashboardTypes";

interface AdminMembersSectionProps {
  members: RegisteredMemberItem[];
  adminCreators: RealCreatorItem[];
  creatorPayouts?: Record<string, CreatorPayoutSummary>;
  advertiserProfiles?: Record<string, AdvertiserProfileSummary>;
  onPublishMemberAsCreator: (member: RegisteredMemberItem) => void;
  onDeleteMember: (uid: string) => void | Promise<void>;
}

function cityLabel(slug: string): string {
  if (!slug) return "Belirtilmedi";
  return INITIAL_CITIES.find((c) => c.slug === slug)?.nameTr || slug;
}

function categoryLabel(slug: string): string {
  if (!slug) return "Genel";
  return INITIAL_CATEGORIES.find((c) => c.slugTr === slug)?.nameTr || slug;
}

function formatDateTr(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminMembersSection({
  members,
  adminCreators,
  creatorPayouts,
  advertiserProfiles,
  onPublishMemberAsCreator,
  onDeleteMember,
}: AdminMembersSectionProps) {
  const [queryText, setQueryText] = useState("");
  const [roleFilter, setRoleFilter] = useState<
    "ALL" | "CREATOR" | "ADVERTISER" | "ADMIN"
  >("ALL");

  const creatorIds = useMemo(
    () =>
      new Set(
        adminCreators
          .filter((c) => c.status === "APPROVED")
          .map((c) => c.id)
      ),
    [adminCreators]
  );

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== "ALL" && m.role !== roleFilter) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        formatPhoneDisplay(m.phone).toLowerCase().includes(q) ||
        cityLabel(m.citySlug).toLowerCase().includes(q) ||
        categoryLabel(m.primaryCategory).toLowerCase().includes(q) ||
        m.socialHandle.toLowerCase().includes(q)
      );
    });
  }, [members, queryText, roleFilter]);

  const creatorCount = members.filter((m) => m.role === "CREATOR").length;
  const advertiserCount = members.filter((m) => m.role === "ADVERTISER").length;
  const publishedCount = members.filter(
    (m) => m.role === "CREATOR" && creatorIds.has(m.uid)
  ).length;

  function handleExportCsv() {
    const header =
      "\uFEFFUID;AdSoyad;Eposta;Telefon;Rol;Sehir;Kategori;SosyalHesap;KayitTarihi;VitrinDurumu\n";
    const rows = filtered
      .map((m) => {
        const inShowcase = creatorIds.has(m.uid) ? "Vitrinde" : "Bekliyor";
        return [
          m.uid,
          m.displayName,
          m.email,
          formatPhoneDisplay(m.phone) || m.phone,
          m.role,
          cityLabel(m.citySlug),
          categoryLabel(m.primaryCategory),
          m.socialHandle,
          formatDateTr(m.createdAt),
          inShowcase,
        ]
          .map((v) => sanitizeCsvCell(v, ";"))
          .join(";");
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `influnex-kayitli-uyeler-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">
            Toplam Kayıtlı Üye
          </span>
          <p className="mt-1.5 text-3xl font-black text-slate-950">
            {members.length}
          </p>
          <span className="text-[11px] font-medium text-emerald-700">
            Firestore influnex_users canlı
          </span>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-2xs">
          <span className="text-xs font-semibold text-emerald-800">
            Influencer / UGC Üyeler
          </span>
          <p className="mt-1.5 text-3xl font-black text-emerald-900">
            {creatorCount}
          </p>
          <span className="text-[11px] font-medium text-emerald-700">
            {publishedCount} tanesi canlı vitrinde
          </span>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-2xs">
          <span className="text-xs font-semibold text-indigo-800">
            Marka / Reklamverenler
          </span>
          <p className="mt-1.5 text-3xl font-black text-indigo-950">
            {advertiserCount}
          </p>
          <span className="text-[11px] font-medium text-indigo-700">
            Aktif reklamveren hesapları
          </span>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-2xs">
          <span className="text-xs font-semibold text-amber-800">
            Vitrine Alınmayı Bekleyen
          </span>
          <p className="mt-1.5 text-3xl font-black text-amber-900">
            {Math.max(0, creatorCount - publishedCount)}
          </p>
          <span className="text-[11px] font-medium text-amber-700">
            Tek tıkla vitrine yayınlanabilir
          </span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <Users size={14} />
              Canlı Üye Kayıt Defteri (influnex_users)
            </span>
            <h2 className="mt-1 text-xl font-black text-slate-950">
              Kayıt Olan Tüm Influencer &amp; Markalar ({filtered.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Ad, e-posta, telefon, şehir ara..."
                className="w-56 rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
              {(
                [
                  { id: "ALL", label: "Tümü" },
                  { id: "CREATOR", label: "Yayıncı" },
                  { id: "ADVERTISER", label: "Marka" },
                  { id: "ADMIN", label: "Admin" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRoleFilter(f.id)}
                  className={`rounded-lg px-3 py-1 transition ${
                    roleFilter === f.id
                      ? "bg-white text-slate-950 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Download size={14} />
              CSV İndir
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            Seçili filtrede henüz kayıtlı üye bulunmuyor.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Üye Bilgisi</th>
                  <th className="py-3 pr-4">Telefon (Gizli)</th>
                  <th className="py-3 pr-4">Rol</th>
                  <th className="py-3 pr-4">Şehir &amp; Kategori</th>
                  <th className="py-3 pr-4">Kayıt Tarihi</th>
                  <th className="py-3 pr-4">Vitrin Durumu</th>
                  <th className="py-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => {
                  const isPublished = creatorIds.has(m.uid);
                  const telHref = buildTelHref(m.phone);
                  const formattedPhone = formatPhoneDisplay(m.phone);
                  return (
                    <tr key={m.uid} className="hover:bg-slate-50/80">
                      <td className="py-3.5 pr-4">
                        <div className="font-bold text-slate-950">
                          {m.displayName || "İsimsiz Üye"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {m.email}
                          {m.socialHandle ? ` • ${m.socialHandle}` : ""}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        {formattedPhone && telHref ? (
                          <a
                            href={telHref}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Phone size={12} />
                            {formattedPhone}
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Eklenmedi
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            m.role === "CREATOR"
                              ? "bg-emerald-100 text-emerald-800"
                              : m.role === "ADMIN"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {m.role === "CREATOR"
                            ? "Influencer / UGC"
                            : m.role === "ADMIN"
                              ? "Süperadmin"
                              : "Reklamveren"}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-700">
                        <div className="font-semibold">
                          {cityLabel(m.citySlug)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {categoryLabel(m.primaryCategory)}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-600">
                        {formatDateTr(m.createdAt)}
                      </td>
                      <td className="py-3.5 pr-4">
                        {(() => {
                          const payout = creatorPayouts?.[m.uid];
                          const adv = advertiserProfiles?.[m.uid];
                          if (m.role === "ADVERTISER") {
                            return adv ? (
                              <div className="space-y-0.5 text-[11px] text-slate-700">
                                {adv.brandName && (
                                  <div className="font-semibold text-slate-900">
                                    {adv.brandName}
                                  </div>
                                )}
                                {adv.companyName && (
                                  <div className="text-slate-600">
                                    {adv.companyName}
                                  </div>
                                )}
                                {adv.website &&
                                (adv.website.startsWith("https://") ||
                                  adv.website.startsWith("http://")) ? (
                                  <a
                                    href={adv.website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-indigo-700 hover:underline"
                                  >
                                    {adv.website}
                                  </a>
                                ) : null}
                                {adv.privateEmail && (
                                  <div className="font-mono text-[10px] text-slate-500">
                                    {adv.privateEmail}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                Marka profili henüz eksik
                              </span>
                            );
                          }
                          return (
                            <div className="space-y-1">
                              {m.role === "CREATOR" ? (
                                isPublished ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
                                    <CheckCircle2 size={13} />
                                    Canlı Vitrinde
                                  </span>
                                ) : (() => {
                                    const existingCreator = adminCreators.find(
                                      (c) => c.id === m.uid
                                    );
                                    const hasCity =
                                      INITIAL_CITIES.some(
                                        (c) => c.slug === m.citySlug
                                      ) ||
                                      INITIAL_CITIES.some(
                                        (c) => c.nameTr === existingCreator?.city
                                      );
                                    const hasCat =
                                      INITIAL_CATEGORIES.some(
                                        (c) => c.slugTr === m.primaryCategory
                                      ) ||
                                      INITIAL_CATEGORIES.some(
                                        (c) => c.nameTr === existingCreator?.category
                                      );
                                    return hasCity && hasCat ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800">
                                        <Sparkles size={13} />
                                        Vitrine Hazır
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 font-bold text-rose-800">
                                        Şehir/Kategori Eksik
                                      </span>
                                    );
                                  })()
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                              {payout?.iban ? (
                                <div className="font-mono text-[10px] font-semibold text-emerald-700">
                                  IBAN: {payout.formattedIban || payout.iban}
                                </div>
                              ) : m.role === "CREATOR" ? (
                                <div className="text-[10px] text-slate-400">
                                  IBAN yok
                                </div>
                              ) : null}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {m.role === "CREATOR" && !isPublished ? (
                            <button
                              type="button"
                              onClick={() => onPublishMemberAsCreator(m)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                            >
                              <UserCheck size={13} />
                              Vitrine Al
                            </button>
                          ) : null}
                          {m.email ? (
                            <a
                              href={`mailto:${m.email}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Mail size={13} />
                              Mail
                            </a>
                          ) : null}
                          {m.role !== "ADMIN" ? (
                            <InlineDeleteConfirmButton
                              targetLabel={`${m.displayName || m.email || m.uid} (${m.email || m.uid})`}
                              idleTitle="Kayıt Belgesini Sil"
                              onConfirmDelete={() => onDeleteMember(m.uid)}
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
        )}
      </div>
    </div>
  );
}
