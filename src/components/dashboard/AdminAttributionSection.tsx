"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  MousePointerClick,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import {
  buildFirmanexTrackingUrl,
  isFirmanexAttribution,
} from "@/lib/analytics/utmAttribution";
import type {
  AdminAttributionHitItem,
  RealCampaignItem,
  RealLedgerOrder,
  RegisteredMemberItem,
} from "./dashboardTypes";

interface AdminAttributionSectionProps {
  hits: AdminAttributionHitItem[];
  members: RegisteredMemberItem[];
  campaigns: RealCampaignItem[];
  orders: RealLedgerOrder[];
}

type DateWindow = "ALL" | "TODAY" | "7D" | "30D";
type AttributionSubTab = "channels" | "hits" | "conversions" | "builder";

interface ChannelGroupRow {
  key: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  isFirmanex: boolean;
  hits: number;
  uniqueSessions: number;
  creatorSignups: number;
  advertiserSignups: number;
  campaigns: number;
  campaignBudgetTl: number;
  orders: number;
  orderGrossTl: number;
}

function formatDateTimeTr(iso?: string): string {
  if (!iso) return "—";
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function matchesDateWindow(iso: string | undefined, windowFilter: DateWindow): boolean {
  if (windowFilter === "ALL") return true;
  if (!iso) return false;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return true;
  const now = Date.now();
  if (windowFilter === "TODAY") {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    return iso.slice(0, 10) === todayPrefix;
  }
  const maxAge = windowFilter === "7D" ? 7 * 86_400_000 : 30 * 86_400_000;
  return now - ts <= maxAge;
}

function buildGroupKey(item: {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}): string {
  const source = item.utmSource || "(belirtilmedi)";
  const medium = item.utmMedium || "(belirtilmedi)";
  const campaign = item.utmCampaign || "(belirtilmedi)";
  return `${source}|||${medium}|||${campaign}`;
}

export function AdminAttributionSection({
  hits,
  members,
  campaigns,
  orders,
}: AdminAttributionSectionProps) {
  const [subTab, setSubTab] = useState<AttributionSubTab>("channels");
  const [onlyFirmanex, setOnlyFirmanex] = useState<boolean>(false);
  const [dateWindow, setDateWindow] = useState<DateWindow>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // UTM Builder state (pre-filled with the exact Firmanex banner parameters)
  const [builderPath, setBuilderPath] = useState("/tr");
  const [builderSource, setBuilderSource] = useState("firmanex");
  const [builderMedium, setBuilderMedium] = useState("banner");
  const [builderCampaign, setBuilderCampaign] = useState("grid");
  const [builderContent, setBuilderContent] = useState("");
  const [copiedUrl, setCopiedUrl] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredHits = useMemo(() => {
    return hits.filter((h) => {
      if (!matchesDateWindow(h.createdAt, dateWindow)) return false;
      if (onlyFirmanex && !isFirmanexAttribution(h)) return false;
      if (!normalizedQuery) return true;
      const hay = [
        h.utmSource,
        h.utmMedium,
        h.utmCampaign,
        h.utmContent,
        h.utmTerm,
        h.landingPath,
        h.referrerHost,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [hits, dateWindow, onlyFirmanex, normalizedQuery]);

  const attributedMembers = useMemo(() => {
    return members.filter((m) => {
      if (!m.attribution) return false;
      if (!matchesDateWindow(m.createdAt || m.attribution.capturedAt, dateWindow)) {
        return false;
      }
      if (onlyFirmanex && !isFirmanexAttribution(m.attribution)) return false;
      if (!normalizedQuery) return true;
      const hay = [
        m.displayName,
        m.email,
        m.attribution.utmSource,
        m.attribution.utmMedium,
        m.attribution.utmCampaign,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [members, dateWindow, onlyFirmanex, normalizedQuery]);

  const attributedCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (!c.attribution) return false;
      if (!matchesDateWindow(c.createdAt || c.attribution.capturedAt, dateWindow)) {
        return false;
      }
      if (onlyFirmanex && !isFirmanexAttribution(c.attribution)) return false;
      if (!normalizedQuery) return true;
      const hay = [
        c.brandName,
        c.title,
        c.campaignCode,
        c.attribution.utmSource,
        c.attribution.utmMedium,
        c.attribution.utmCampaign,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [campaigns, dateWindow, onlyFirmanex, normalizedQuery]);

  const attributedOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!o.attribution) return false;
      if (o.state === "CANCELLED" || o.state === "REFUNDED") return false;
      if (!matchesDateWindow(o.attribution.capturedAt, dateWindow)) {
        // Fallback to order createdAt only if ISO formatted; raw display strings aren't filtered out strictly
        const rawIsoCheck = Date.parse(o.createdAt);
        if (Number.isFinite(rawIsoCheck) && !matchesDateWindow(o.createdAt, dateWindow)) {
          return false;
        }
      }
      if (onlyFirmanex && !isFirmanexAttribution(o.attribution)) return false;
      if (!normalizedQuery) return true;
      const hay = [
        o.orderCode,
        o.brandName,
        o.creatorName,
        o.attribution.utmSource,
        o.attribution.utmMedium,
        o.attribution.utmCampaign,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [orders, dateWindow, onlyFirmanex, normalizedQuery]);

  // Top KPI totals across unfiltered window selection when Firmanex is checked separately
  const firmanexStats = useMemo(() => {
    const fHits = filteredHits.filter((h) => isFirmanexAttribution(h));
    const fSessions = new Set(
      fHits.map((h) => h.sessionFingerprint).filter(Boolean)
    );
    const totalSessions = new Set(
      filteredHits.map((h) => h.sessionFingerprint).filter(Boolean)
    );
    const fMembers = attributedMembers.filter((m) =>
      isFirmanexAttribution(m.attribution)
    );
    const fCampaigns = attributedCampaigns.filter((c) =>
      isFirmanexAttribution(c.attribution)
    );
    const fOrders = attributedOrders.filter((o) =>
      isFirmanexAttribution(o.attribution)
    );
    return {
      firmanexHits: fHits.length,
      firmanexSessions: fSessions.size,
      totalHits: filteredHits.length,
      totalSessions: totalSessions.size,
      signupsTotal: attributedMembers.length,
      firmanexCreators: fMembers.filter((m) => m.role === "CREATOR").length,
      firmanexAdvertisers: fMembers.filter((m) => m.role === "ADVERTISER").length,
      campaignsCount: attributedCampaigns.length,
      firmanexCampaigns: fCampaigns.length,
      campaignBudgetTl: attributedCampaigns.reduce(
        (sum, c) => sum + Number(c.budgetTl || 0),
        0
      ),
      ordersCount: attributedOrders.length,
      firmanexOrders: fOrders.length,
      orderGrossTl: attributedOrders.reduce(
        (sum, o) => sum + Number(o.grossTl || 0),
        0
      ),
    };
  }, [filteredHits, attributedMembers, attributedCampaigns, attributedOrders]);

  const channelRows = useMemo<ChannelGroupRow[]>(() => {
    const map = new Map<
      string,
      ChannelGroupRow & { sessionSet: Set<string> }
    >();

    const ensureRow = (attr: {
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
      referrerHost?: string;
    }) => {
      const key = buildGroupKey(attr);
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          utmSource: attr.utmSource || "(belirtilmedi)",
          utmMedium: attr.utmMedium || "(belirtilmedi)",
          utmCampaign: attr.utmCampaign || "(belirtilmedi)",
          isFirmanex: isFirmanexAttribution(attr),
          hits: 0,
          uniqueSessions: 0,
          creatorSignups: 0,
          advertiserSignups: 0,
          campaigns: 0,
          campaignBudgetTl: 0,
          orders: 0,
          orderGrossTl: 0,
          sessionSet: new Set<string>(),
        };
        map.set(key, entry);
      } else if (isFirmanexAttribution(attr)) {
        entry.isFirmanex = true;
      }
      return entry;
    };

    for (const hit of filteredHits) {
      const row = ensureRow(hit);
      row.hits += 1;
      if (hit.sessionFingerprint) {
        row.sessionSet.add(hit.sessionFingerprint);
      }
    }
    for (const m of attributedMembers) {
      if (!m.attribution) continue;
      const row = ensureRow(m.attribution);
      if (m.role === "CREATOR") row.creatorSignups += 1;
      else if (m.role === "ADVERTISER") row.advertiserSignups += 1;
    }
    for (const c of attributedCampaigns) {
      if (!c.attribution) continue;
      const row = ensureRow(c.attribution);
      row.campaigns += 1;
      row.campaignBudgetTl += Number(c.budgetTl || 0);
    }
    for (const o of attributedOrders) {
      if (!o.attribution) continue;
      const row = ensureRow(o.attribution);
      row.orders += 1;
      row.orderGrossTl += Number(o.grossTl || 0);
    }

    return Array.from(map.values())
      .map(({ sessionSet, ...rest }) => ({
        ...rest,
        uniqueSessions: sessionSet.size,
      }))
      .sort((a, b) => {
        if (a.isFirmanex !== b.isFirmanex) return a.isFirmanex ? -1 : 1;
        const scoreB =
          b.hits +
          (b.creatorSignups + b.advertiserSignups) * 5 +
          b.campaigns * 10 +
          b.orders * 15;
        const scoreA =
          a.hits +
          (a.creatorSignups + a.advertiserSignups) * 5 +
          a.campaigns * 10 +
          a.orders * 15;
        return scoreB - scoreA;
      });
  }, [filteredHits, attributedMembers, attributedCampaigns, attributedOrders]);

  const topLandingPaths = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of filteredHits) {
      const p = h.landingPath || "/tr";
      counts.set(p, (counts.get(p) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [filteredHits]);

  const generatedTrackingUrl = useMemo(
    () =>
      buildFirmanexTrackingUrl({
        path: builderPath,
        utmSource: builderSource,
        utmMedium: builderMedium,
        utmCampaign: builderCampaign,
        utmContent: builderContent,
      }),
    [builderPath, builderSource, builderMedium, builderCampaign, builderContent]
  );

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(generatedTrackingUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">
              Firmanex Tıklamaları
            </span>
            <MousePointerClick className="size-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-950">
            {firmanexStats.firmanexHits.toLocaleString("tr-TR")}
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            {firmanexStats.firmanexSessions} tekil oturum · Toplam UTM:{" "}
            {firmanexStats.totalHits}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">
              Kaynaklı Üye Kaydı
            </span>
            <Users className="size-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {firmanexStats.signupsTotal.toLocaleString("tr-TR")}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Firmanex: {firmanexStats.firmanexCreators} yayıncı ·{" "}
            {firmanexStats.firmanexAdvertisers} marka
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">
              Kaynaklı Kampanya
            </span>
            <Sparkles className="size-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {firmanexStats.campaignsCount.toLocaleString("tr-TR")}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Toplam bütçe:{" "}
            {firmanexStats.campaignBudgetTl.toLocaleString("tr-TR")} TL (Firmanex:{" "}
            {firmanexStats.firmanexCampaigns})
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">
              Kaynaklı Sipariş & Hacim
            </span>
            <ShoppingBag className="size-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {firmanexStats.orderGrossTl.toLocaleString("tr-TR")} TL
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {firmanexStats.ordersCount} sipariş (Firmanex:{" "}
            {firmanexStats.firmanexOrders})
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["channels", `Kanal Performansı (${channelRows.length})`],
                ["hits", `Son Ziyaretler (${filteredHits.length})`],
                [
                  "conversions",
                  `Dönüşümler (${
                    attributedMembers.length +
                    attributedCampaigns.length +
                    attributedOrders.length
                  })`,
                ],
                ["builder", "Firmanex UTM Link Oluşturucu"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
                  subTab === id
                    ? "bg-slate-950 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyFirmanex((prev) => !prev)}
              className={`rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                onlyFirmanex
                  ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {onlyFirmanex ? "✓ Yalnızca Firmanex" : "Yalnızca Firmanex"}
            </button>

            <select
              value={dateWindow}
              onChange={(e) => setDateWindow(e.target.value as DateWindow)}
              aria-label="Tarih aralığı"
              className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">Tüm Zamanlar</option>
              <option value="TODAY">Bugün</option>
              <option value="7D">Son 7 Gün</option>
              <option value="30D">Son 30 Gün</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="utm_campaign, kaynak, marka..."
                className="w-52 rounded-2xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <p className="mt-3 rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-600">
          Ölçüm nasıl çalışır: Ziyaretçi <strong>utm_source=firmanex</strong> veya{" "}
          <strong>firmanex.com</strong> yönlendirmesi ile geldiğinde ilk ziyaret{" "}
          <code>influnex_attributionHits</code> koleksiyonuna PII (IP/e-posta)
          tutulmadan kaydedilir, 30 günlük tarayıcı belleğinde korunur ve üye kaydı,
          kampanya ilanı ile siparişlere taşınır. Eşzamanlı olarak GA4 ve GTM
          üzerinden <code>firmanex_link_visit</code> olayı ateşlenir.
        </p>

        {subTab === "channels" && (
          <div className="mt-5 space-y-5">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-4">Kaynak (utm_source)</th>
                    <th className="py-2.5 pr-4">Mecra (utm_medium)</th>
                    <th className="py-2.5 pr-4">Kampanya (utm_campaign)</th>
                    <th className="py-2.5 pr-4 text-right">Tıklama</th>
                    <th className="py-2.5 pr-4 text-right">Tekil Oturum</th>
                    <th className="py-2.5 pr-4 text-right">Kayıt (Üretici/Marka)</th>
                    <th className="py-2.5 pr-4 text-right">Kampanya & Bütçe</th>
                    <th className="py-2.5 text-right">Sipariş & Hacim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {channelRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-xs text-slate-500"
                      >
                        Henüz kayıtlı UTM veya Firmanex ziyaret verisi yok. Sağdaki
                        UTM Link Oluşturucu ile bağlantınızı kopyalayıp test
                        edebilirsiniz.
                      </td>
                    </tr>
                  ) : (
                    channelRows.map((row) => (
                      <tr key={row.key} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-bold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{row.utmSource}</span>
                            {row.isFirmanex && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Firmanex
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {row.utmMedium}
                        </td>
                        <td className="py-3 pr-4 font-medium text-indigo-700">
                          {row.utmCampaign}
                        </td>
                        <td className="py-3 pr-4 text-right font-bold text-slate-900">
                          {row.hits}
                        </td>
                        <td className="py-3 pr-4 text-right text-slate-700">
                          {row.uniqueSessions}
                        </td>
                        <td className="py-3 pr-4 text-right text-slate-700">
                          {row.creatorSignups + row.advertiserSignups}{" "}
                          <span className="text-[11px] text-slate-400">
                            ({row.creatorSignups}Ü/{row.advertiserSignups}M)
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right text-slate-700">
                          {row.campaigns} ·{" "}
                          {row.campaignBudgetTl.toLocaleString("tr-TR")} TL
                        </td>
                        <td className="py-3 text-right font-semibold text-emerald-800">
                          {row.orders} ·{" "}
                          {row.orderGrossTl.toLocaleString("tr-TR")} TL
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {topLandingPaths.length > 0 && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                <p className="text-xs font-bold text-slate-700">
                  En Çok İniş Yapılan Sayfalar
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {topLandingPaths.map(([landingPath, count]) => (
                    <span
                      key={landingPath}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      <code>{landingPath}</code> ·{" "}
                      <strong className="text-slate-950">{count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {subTab === "hits" && (
          <div className="mt-5 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pr-4">Tarih</th>
                  <th className="py-2.5 pr-4">Kaynak / Mecra</th>
                  <th className="py-2.5 pr-4">Kampanya / İçerik</th>
                  <th className="py-2.5 pr-4">İniş Sayfası</th>
                  <th className="py-2.5">Yönlendiren Domain</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Seçilen filtreye uygun ziyaret kaydı bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredHits.slice(0, 100).map((hit) => (
                    <tr key={hit.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap py-2.5 pr-4 text-slate-600">
                        {formatDateTimeTr(hit.createdAt)}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {hit.utmSource || "—"} / {hit.utmMedium || "—"}
                      </td>
                      <td className="py-2.5 pr-4 text-indigo-700">
                        {hit.utmCampaign || "—"}
                        {hit.utmContent ? ` · ${hit.utmContent}` : ""}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-700">
                        {hit.landingPath || "/tr"}
                      </td>
                      <td className="py-2.5 text-slate-600">
                        {hit.referrerHost || "Doğrudan / Parametre"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "conversions" && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-bold text-slate-900">
                Üye Kayıtları ({attributedMembers.length})
              </p>
              <div className="mt-3 space-y-2.5">
                {attributedMembers.length === 0 ? (
                  <p className="text-xs text-slate-500">Henüz kayıt yok.</p>
                ) : (
                  attributedMembers.slice(0, 25).map((m) => (
                    <div
                      key={m.uid}
                      className="rounded-xl bg-slate-50 p-2.5 text-xs"
                    >
                      <p className="font-bold text-slate-900">
                        {m.displayName || m.email || m.uid}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {m.role === "CREATOR" ? "Yayıncı" : "Reklamveren"} ·{" "}
                        {m.attribution?.utmSource || "—"}/
                        {m.attribution?.utmMedium || "—"}/
                        {m.attribution?.utmCampaign || "—"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-bold text-slate-900">
                Kampanyalar ({attributedCampaigns.length})
              </p>
              <div className="mt-3 space-y-2.5">
                {attributedCampaigns.length === 0 ? (
                  <p className="text-xs text-slate-500">Henüz kampanya yok.</p>
                ) : (
                  attributedCampaigns.slice(0, 25).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-slate-50 p-2.5 text-xs"
                    >
                      <p className="font-bold text-slate-900">
                        {c.brandName} — {c.budgetTl.toLocaleString("tr-TR")} TL
                      </p>
                      <p className="truncate text-[11px] text-slate-600">
                        {c.title} · {c.attribution?.utmSource || "—"}/
                        {c.attribution?.utmCampaign || "—"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-bold text-slate-900">
                Siparişler ({attributedOrders.length})
              </p>
              <div className="mt-3 space-y-2.5">
                {attributedOrders.length === 0 ? (
                  <p className="text-xs text-slate-500">Henüz sipariş yok.</p>
                ) : (
                  attributedOrders.slice(0, 25).map((o) => (
                    <div
                      key={o.orderCode}
                      className="rounded-xl bg-slate-50 p-2.5 text-xs"
                    >
                      <p className="font-bold text-slate-900">
                        {o.orderCode} · {o.grossTl.toLocaleString("tr-TR")} TL
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {o.brandName} → {o.creatorName} ·{" "}
                        {o.attribution?.utmSource || "—"}/
                        {o.attribution?.utmCampaign || "—"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {subTab === "builder" && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
              <p className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Link2 className="size-4 text-indigo-600" />
                Firmanex Kampanya Link Parametreleri
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Hedef Sayfa
                  <select
                    value={builderPath}
                    onChange={(e) => setBuilderPath(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="/tr">Ana Sayfa (/tr)</option>
                    <option value="/tr/influencer">Influencer Vitrini (/tr/influencer)</option>
                    <option value="/tr/kayit?role=ADVERTISER">
                      Marka Kayıt (/tr/kayit?role=ADVERTISER)
                    </option>
                    <option value="/tr/kayit?role=CREATOR">
                      Yayıncı Kayıt (/tr/kayit?role=CREATOR)
                    </option>
                    <option value="/tr/kampanyalar">Açık Kampanyalar (/tr/kampanyalar)</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  utm_source
                  <input
                    type="text"
                    value={builderSource}
                    onChange={(e) => setBuilderSource(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  utm_medium
                  <input
                    type="text"
                    value={builderMedium}
                    onChange={(e) => setBuilderMedium(e.target.value)}
                    placeholder="banner, header, footer..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  utm_campaign
                  <input
                    type="text"
                    value={builderCampaign}
                    onChange={(e) => setBuilderCampaign(e.target.value)}
                    placeholder="grid, sponsorlu, arama..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-700">
                utm_content (İsteğe Bağlı Yerleşim / Kreatif)
                <input
                  type="text"
                  value={builderContent}
                  onChange={(e) => setBuilderContent(e.target.value)}
                  placeholder="ör. ust-banner-1, sidebar-kart"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div>
                <p className="text-xs font-bold text-emerald-950">
                  Oluşturulan Takip URL&apos;i
                </p>
                <p className="mt-1 text-[11px] text-emerald-800">
                  Firmanex yerleşimlerinde bu linki kullanın. Her açılış hem
                  InfluNex yönetim paneline hem de GA4&apos;e anında düşer.
                </p>
                <div className="mt-3 break-all rounded-xl border border-emerald-200 bg-white p-3 font-mono text-xs text-slate-800">
                  {generatedTrackingUrl}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="size-3.5 text-emerald-400" />
                      Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" />
                      URL&apos;i Kopyala
                    </>
                  )}
                </button>
                <a
                  href={generatedTrackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100/60"
                >
                  <ExternalLink className="size-3.5" />
                  Yeni Sekmede Test Et
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
