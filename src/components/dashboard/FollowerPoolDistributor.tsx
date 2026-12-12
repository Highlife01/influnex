"use client";

import { useEffect, useMemo, useState } from "react";
import { Scale, Users } from "lucide-react";
import { TlAmountInput } from "@/components/TlAmountInput";
import {
  allocateFollowerWeightedPool,
  DEFAULT_POOL_MAX_CREATOR_SHARE_PERCENT,
  PoolDistributionError,
  summarizePoolCommissionSplit,
} from "@/lib/campaigns/poolDistribution";
import { MIN_LISTING_PRICE_TL, tlAmountError } from "@/lib/finance/tlAmountInput";
import type {
  RealCampaignItem,
  RealCreatorItem,
  RealProposalItem,
} from "./dashboardTypes";

export interface DistributePoolPayload {
  poolBudgetMinorUnits: number;
  ugcAddonMinorUnits: number;
  maxCreatorSharePercent: number;
  deliveryDays: number;
  acceptedTermsVersion: string;
  allocations: Array<{
    creatorId: string;
    includesUgc: boolean;
    proposalId?: string;
  }>;
}

interface CandidateRow {
  creatorId: string;
  username: string;
  displayName: string;
  followersCount: number;
  category: string;
  city: string;
  proposalId?: string;
  isApplicant: boolean;
  offersUgcDefault: boolean;
}

interface FollowerPoolDistributorProps {
  campaign: RealCampaignItem;
  proposals: RealProposalItem[];
  approvedCreators: RealCreatorItem[];
  busy: boolean;
  onDistributePool: (
    campaignId: string,
    payload: DistributePoolPayload
  ) => Promise<boolean>;
}

export function FollowerPoolDistributor(props: FollowerPoolDistributorProps) {
  const { campaign } = props;
  const remainingTl = Math.max(0, campaign.remainingTl ?? 0);
  const [open, setOpen] = useState(
    campaign.distributionMode === "FOLLOWER_POOL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [poolBudgetTl, setPoolBudgetTl] = useState<number>(remainingTl);
  const [ugcEnabled, setUgcEnabled] = useState<boolean>(
    (campaign.poolUgcAddonTl ?? 1500) > 0
  );
  const [ugcAddonTl, setUgcAddonTl] = useState<number>(
    campaign.poolUgcAddonTl && campaign.poolUgcAddonTl > 0
      ? campaign.poolUgcAddonTl
      : 1500
  );
  const [maxSharePercent, setMaxSharePercent] = useState<number>(
    campaign.poolMaxCreatorSharePercent ?? DEFAULT_POOL_MAX_CREATOR_SHARE_PERCENT
  );
  const [deliveryDays, setDeliveryDays] = useState<number>(5);
  const [selectedMap, setSelectedMap] = useState<
    Record<string, { selected: boolean; includesUgc: boolean }>
  >({});
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    setPoolBudgetTl(remainingTl);
  }, [remainingTl]);

  // Merge pending campaign applicants + approved showcase creators into one deduplicated candidate list
  const candidates = useMemo<CandidateRow[]>(() => {
    const byCreatorId = new Map<string, CandidateRow>();
    const pendingProposals = props.proposals.filter(
      (p) => p.campaignId === campaign.id && p.status === "PENDING"
    );

    const creatorById = new Map(props.approvedCreators.map((c) => [c.id, c]));
    for (const prp of pendingProposals) {
      const match =
        creatorById.get(prp.creatorId) ||
        props.approvedCreators.find(
          (c) => c.username.toLowerCase() === prp.creatorUsername.toLowerCase()
        );
      byCreatorId.set(prp.creatorId, {
        creatorId: prp.creatorId,
        username: match?.username || prp.creatorUsername,
        displayName: match?.name || prp.creatorDisplayName,
        followersCount: match?.followers ?? 0,
        category: match?.category || "Başvuran",
        city: match?.city || "Türkiye",
        proposalId: prp.id,
        isApplicant: true,
        offersUgcDefault:
          campaign.campaignType === "UGC" ||
          campaign.platform === "UGC" ||
          match?.platform === "UGC" ||
          Boolean(match?.platforms?.includes("UGC")),
      });
    }

    for (const c of props.approvedCreators) {
      if (c.status !== "APPROVED" || byCreatorId.has(c.id)) continue;
      byCreatorId.set(c.id, {
        creatorId: c.id,
        username: c.username,
        displayName: c.name,
        followersCount: c.followers,
        category: c.category,
        city: c.city,
        isApplicant: false,
        offersUgcDefault:
          campaign.campaignType === "UGC" ||
          campaign.platform === "UGC" ||
          c.platform === "UGC" ||
          Boolean(c.platforms?.includes("UGC")),
      });
    }

    return Array.from(byCreatorId.values()).sort((a, b) => {
      if (a.isApplicant !== b.isApplicant) return a.isApplicant ? -1 : 1;
      return b.followersCount - a.followersCount;
    });
  }, [props.approvedCreators, props.proposals, campaign.id, campaign.campaignType, campaign.platform]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [candidates, searchQuery]);

  const selectedCandidates = useMemo(
    () => candidates.filter((c) => selectedMap[c.creatorId]?.selected),
    [candidates, selectedMap]
  );

  const effectivePoolTl = poolBudgetTl;
  const effectiveUgcAddonTl = ugcEnabled ? ugcAddonTl : 0;

  const budgetError = useMemo(() => {
    const err = tlAmountError(
      effectivePoolTl,
      "Dağıtılacak havuz tutarı",
      MIN_LISTING_PRICE_TL
    );
    if (err) return err;
    if (effectivePoolTl > remainingTl) {
      return `Dağıtılacak tutar kalan garantili bütçeyi (${remainingTl.toLocaleString("tr-TR")} TL) aşamaz.`;
    }
    if (ugcEnabled) {
      const ugcErr = tlAmountError(
        ugcAddonTl,
        "UGC ek ücreti",
        MIN_LISTING_PRICE_TL
      );
      if (ugcErr) return ugcErr;
    }
    return null;
  }, [effectivePoolTl, remainingTl, ugcEnabled, ugcAddonTl]);

  const preview = useMemo(() => {
    if (budgetError || selectedCandidates.length === 0) {
      return { result: null, error: null as string | null };
    }
    try {
      const res = allocateFollowerWeightedPool({
        totalPoolMinorUnits: Math.round(effectivePoolTl * 100),
        ugcAddonMinorUnits: Math.round(effectiveUgcAddonTl * 100),
        maxCreatorSharePercent: maxSharePercent,
        participants: selectedCandidates.map((c) => ({
          creatorId: c.creatorId,
          creatorUsername: c.username,
          creatorDisplayName: c.displayName,
          followersCount: c.followersCount,
          includesUgc: Boolean(selectedMap[c.creatorId]?.includesUgc),
          ...(c.proposalId ? { proposalId: c.proposalId } : {}),
        })),
      });
      return { result: res, error: null };
    } catch (err) {
      return {
        result: null,
        error:
          err instanceof PoolDistributionError || err instanceof Error
            ? err.message
            : "Dağıtım hesaplanamadı.",
      };
    }
  }, [
    budgetError,
    selectedCandidates,
    effectivePoolTl,
    effectiveUgcAddonTl,
    maxSharePercent,
    selectedMap,
  ]);

  if (remainingTl < MIN_LISTING_PRICE_TL) {
    return null;
  }

  const splitSummary = summarizePoolCommissionSplit(
    Math.max(0, Math.round(effectivePoolTl * 100))
  );

  function toggleCreator(c: CandidateRow) {
    setSubmitError("");
    setSelectedMap((prev) => {
      const existing = prev[c.creatorId];
      if (existing?.selected) {
        return {
          ...prev,
          [c.creatorId]: { ...existing, selected: false },
        };
      }
      return {
        ...prev,
        [c.creatorId]: {
          selected: true,
          includesUgc: ugcEnabled && (existing?.includesUgc ?? c.offersUgcDefault),
        },
      };
    });
  }

  function toggleCreatorUgc(creatorId: string) {
    setSubmitError("");
    setSelectedMap((prev) => {
      const existing = prev[creatorId];
      if (!existing?.selected) return prev;
      return {
        ...prev,
        [creatorId]: { ...existing, includesUgc: !existing.includesUgc },
      };
    });
  }

  function selectAllApplicants() {
    setSubmitError("");
    const applicants = candidates.filter((c) => c.isApplicant).slice(0, 30);
    if (applicants.length === 0) return;
    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const app of applicants) {
        next[app.creatorId] = {
          selected: true,
          includesUgc: ugcEnabled && app.offersUgcDefault,
        };
      }
      return next;
    });
  }

  async function handleConfirmDistribute() {
    if (budgetError || !preview.result || selectedCandidates.length === 0) {
      setSubmitError(
        budgetError ||
          preview.error ||
          "Dağıtım için en az 1 onaylı içerik üreticisi seçin."
      );
      return;
    }
    setSubmitError("");
    const ok = await props.onDistributePool(campaign.id, {
      poolBudgetMinorUnits: Math.round(effectivePoolTl * 100),
      ugcAddonMinorUnits: Math.round(effectiveUgcAddonTl * 100),
      maxCreatorSharePercent: maxSharePercent,
      deliveryDays: Math.max(1, Math.min(60, Math.round(deliveryDays || 5))),
      acceptedTermsVersion: "v1.1",
      allocations: selectedCandidates.map((c) => ({
        creatorId: c.creatorId,
        includesUgc: Boolean(selectedMap[c.creatorId]?.includesUgc),
        ...(c.proposalId ? { proposalId: c.proposalId } : {}),
      })),
    });
    if (ok) {
      setSelectedMap({});
      setOpen(false);
    }
  }

  const applicantCount = candidates.filter((c) => c.isApplicant).length;

  return (
    <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale size={15} className="text-sky-700" />
          <strong className="text-sky-950">
            Takipçi Sayısına Göre Bütçe Dağıtımı (%85 Yayıncı / %15 Platform)
          </strong>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-sky-300 bg-white px-3 py-1 font-bold text-sky-900 hover:bg-sky-100"
        >
          {open ? "Paneli Gizle ▲" : "Bütçeyi Dağıt Planlayıcıyı Aç ▼"}
        </button>
      </div>

      {open ? (
        <div className="mt-3 space-y-3 border-t border-sky-200/80 pt-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                Dağıtılacak Havuz (Brüt TL)
              </label>
              <TlAmountInput
                value={poolBudgetTl}
                onChange={(v) => {
                  setSubmitError("");
                  setPoolBudgetTl(v);
                }}
                placeholder={String(remainingTl)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <span className="mt-1 block text-[10px] text-slate-600">
                Yayıncı Net: <strong>{Math.round(splitSummary.creatorPoolMinorUnits / 100).toLocaleString("tr-TR")} TL</strong> •
                InfluNex: <strong>{Math.round(splitSummary.platformCommissionMinorUnits / 100).toLocaleString("tr-TR")} TL</strong>
              </span>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={ugcEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUgcEnabled(checked);
                    setSubmitError("");
                  }}
                />
                UGC Çekerse Sabit Ek Ücret (TL)
              </label>
              <TlAmountInput
                value={ugcEnabled ? ugcAddonTl : 0}
                onChange={(v) => {
                  setSubmitError("");
                  setUgcAddonTl(v);
                }}
                placeholder="1500"
                disabled={!ugcEnabled}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 disabled:bg-slate-100"
              />
              <span className="mt-1 block text-[10px] text-slate-500">
                İşaretli her üreticiye önce eklenir (%85/%15)
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                Tek Yayıncı Üst Sınır (%)
              </label>
              <input
                type="number"
                min={15}
                max={100}
                value={maxSharePercent}
                onChange={(e) =>
                  setMaxSharePercent(
                    Math.max(15, Math.min(100, Math.round(Number(e.target.value) || 25)))
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <span className="mt-1 block text-[10px] text-slate-500">
                Büyük hesabın havuzu yutmasını önler
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                Hedef Teslim (Gün)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={deliveryDays}
                onChange={(e) =>
                  setDeliveryDays(
                    Math.max(1, Math.min(60, Math.round(Number(e.target.value) || 5)))
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <Users size={14} className="text-indigo-700" />
                <span>
                  Onaylı Üreticileri Seç ({selectedCandidates.length} seçili /{" "}
                  {candidates.length} aday)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {applicantCount > 0 ? (
                  <button
                    type="button"
                    onClick={selectAllApplicants}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    Başvuranları Seç ({applicantCount})
                  </button>
                ) : null}
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="İsim, @kullanıcı veya kategori ara..."
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px]"
                />
              </div>
            </div>

            <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {filteredCandidates.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-slate-500">
                  Eşleşen onaylı üretici bulunamadı.
                </p>
              ) : (
                filteredCandidates.map((c) => {
                  const sel = selectedMap[c.creatorId];
                  const isSelected = Boolean(sel?.selected);
                  return (
                    <div
                      key={c.creatorId}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                        isSelected
                          ? "border-sky-400 bg-sky-50/70"
                          : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleCreator(c)}
                        />
                        <span className="font-bold text-slate-900">
                          {c.displayName}
                        </span>
                        <span className="text-slate-500">@{c.username}</span>
                        {c.isApplicant ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
                            Başvuran
                          </span>
                        ) : null}
                      </label>

                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-700">
                          {c.followersCount > 0
                            ? `${c.followersCount.toLocaleString("tr-TR")} takipçi`
                            : "UGC Odaklı (taban)"}
                        </span>
                        {isSelected && ugcEnabled ? (
                          <label className="flex cursor-pointer items-center gap-1 rounded border border-violet-200 bg-violet-50 px-2 py-0.5 font-bold text-violet-900">
                            <input
                              type="checkbox"
                              checked={Boolean(sel?.includesUgc)}
                              onChange={() => toggleCreatorUgc(c.creatorId)}
                            />
                            +UGC ({ugcAddonTl.toLocaleString("tr-TR")} TL)
                          </label>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {budgetError ? (
            <p role="alert" className="font-bold text-red-700">
              {budgetError}
            </p>
          ) : preview.error ? (
            <p role="alert" className="font-bold text-red-700">
              {preview.error}
            </p>
          ) : null}

          {preview.result ? (
            <div className="overflow-x-auto rounded-xl border border-emerald-200 bg-white p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <strong className="text-emerald-950">
                  Canlı √Takipçi Dağıtım Önizlemesi ({preview.result.allocations.length} Üretici • Tavan: %{preview.result.effectiveMaxSharePercent})
                </strong>
                <span className="font-semibold text-slate-600">
                  Yayın Havuzu: {Math.round(preview.result.totalReachPoolMinorUnits / 100).toLocaleString("tr-TR")} TL
                  {preview.result.totalUgcAddonMinorUnits > 0
                    ? ` + UGC Sabit: ${Math.round(preview.result.totalUgcAddonMinorUnits / 100).toLocaleString("tr-TR")} TL`
                    : ""}
                </span>
              </div>

              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1 pr-2">Yayıncı</th>
                    <th className="py-1 pr-2">Takipçi</th>
                    <th className="py-1 pr-2">Yayın Payı</th>
                    <th className="py-1 pr-2">UGC Ek</th>
                    <th className="py-1 pr-2">Brüt Toplam</th>
                    <th className="py-1 pr-2 text-emerald-800">Net (%85)</th>
                    <th className="py-1 text-indigo-800">InfluNex (%15)</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.result.allocations.map((a) => (
                    <tr key={a.creatorId} className="border-b border-slate-100">
                      <td className="py-1.5 pr-2 font-bold text-slate-900">
                        @{a.creatorUsername}
                        {a.wasCapped ? (
                          <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] text-amber-900">
                            Tavan
                          </span>
                        ) : null}
                      </td>
                      <td className="py-1.5 pr-2 text-slate-600">
                        {a.followersCount.toLocaleString("tr-TR")}
                      </td>
                      <td className="py-1.5 pr-2">
                        {Math.round(a.reachAllocationMinorUnits / 100).toLocaleString("tr-TR")} TL (%{a.reachSharePercent})
                      </td>
                      <td className="py-1.5 pr-2">
                        {a.ugcAddonMinorUnits > 0
                          ? `+${Math.round(a.ugcAddonMinorUnits / 100).toLocaleString("tr-TR")} TL`
                          : "—"}
                      </td>
                      <td className="py-1.5 pr-2 font-bold text-slate-950">
                        {Math.round(a.totalGrossMinorUnits / 100).toLocaleString("tr-TR")} TL
                      </td>
                      <td className="py-1.5 pr-2 font-bold text-emerald-800">
                        {Math.round(a.creatorNetMinorUnits / 100).toLocaleString("tr-TR")} TL
                      </td>
                      <td className="py-1.5 font-semibold text-indigo-800">
                        {Math.round(a.platformCommissionMinorUnits / 100).toLocaleString("tr-TR")} TL
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-black text-slate-950">
                    <td colSpan={4} className="py-1.5 pr-2">
                      TOPLAM HAVUZ ÖZETİ
                    </td>
                    <td className="py-1.5 pr-2">
                      {Math.round(preview.result.totalGrossMinorUnits / 100).toLocaleString("tr-TR")} TL
                    </td>
                    <td className="py-1.5 pr-2 text-emerald-800">
                      {Math.round(preview.result.totalCreatorNetMinorUnits / 100).toLocaleString("tr-TR")} TL
                    </td>
                    <td className="py-1.5 text-indigo-800">
                      {Math.round(preview.result.totalPlatformCommissionMinorUnits / 100).toLocaleString("tr-TR")} TL
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : null}

          {submitError ? (
            <p role="alert" className="font-bold text-red-700">
              {submitError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-600">
              Dağıtım yapıldığında her üretici için ayrı emanet korumalı (`PAID`) sipariş
              açılır; kalan tutar havuzda kalır veya iade istenebilir.
            </span>
            <button
              type="button"
              disabled={props.busy || Boolean(budgetError) || !preview.result}
              onClick={() => void handleConfirmDistribute()}
              className="rounded-xl bg-sky-700 px-4 py-2 font-black text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {props.busy
                ? "Dağıtılıyor..."
                : preview.result
                  ? `${preview.result.allocations.length} Üreticiye ${Math.round(preview.result.totalGrossMinorUnits / 100).toLocaleString("tr-TR")} TL Dağıt & Sipariş Aç →`
                  : "Seçili Üreticilere Dağıt →"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
