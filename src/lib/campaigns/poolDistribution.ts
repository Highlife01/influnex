import {
  assertIntegerMinorUnits,
  calculateCommissionBreakdown,
} from "../finance/commission";
import { MIN_LISTING_PRICE_TL } from "../finance/tlAmountInput";

export const MIN_FOLLOWER_WEIGHT_FLOOR = 1_000;
export const DEFAULT_POOL_MAX_CREATOR_SHARE_PERCENT = 25;
export const MIN_POOL_MAX_CREATOR_SHARE_PERCENT = 15;
export const MAX_POOL_MAX_CREATOR_SHARE_PERCENT = 100;
export const MAX_DISTRIBUTE_CREATORS_PER_BATCH = 30;
export const MIN_SUB_ORDER_MINOR_UNITS = MIN_LISTING_PRICE_TL * 100;

export class PoolDistributionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PoolDistributionError";
  }
}

export interface PoolParticipantInput {
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  followersCount: number;
  includesUgc: boolean;
  proposalId?: string;
}

export interface PoolAllocationItem {
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  followersCount: number;
  effectiveFollowersCount: number;
  weight: number;
  reachSharePercent: number;
  includesUgc: boolean;
  proposalId?: string;
  ugcAddonMinorUnits: number;
  reachAllocationMinorUnits: number;
  totalGrossMinorUnits: number;
  creatorNetMinorUnits: number;
  platformCommissionMinorUnits: number;
  wasCapped: boolean;
}

export interface PoolDistributionResult {
  totalGrossMinorUnits: number;
  totalUgcAddonMinorUnits: number;
  totalReachPoolMinorUnits: number;
  totalCreatorNetMinorUnits: number;
  totalPlatformCommissionMinorUnits: number;
  effectiveMaxSharePercent: number;
  allocations: PoolAllocationItem[];
}

export interface PoolSplitSummary {
  totalGrossMinorUnits: number;
  creatorPoolMinorUnits: number;
  platformCommissionMinorUnits: number;
}

/**
 * Returns the platform (15%) vs creator pool (85%) breakdown for any gross
 * campaign budget while preserving `creatorPool + platformCommission === totalGross`.
 */
export function summarizePoolCommissionSplit(
  totalGrossMinorUnits: number
): PoolSplitSummary {
  assertIntegerMinorUnits(totalGrossMinorUnits, "totalGrossMinorUnits");
  if (totalGrossMinorUnits <= 0) {
    return {
      totalGrossMinorUnits: 0,
      creatorPoolMinorUnits: 0,
      platformCommissionMinorUnits: 0,
    };
  }
  const breakdown = calculateCommissionBreakdown(totalGrossMinorUnits, "TRY");
  return {
    totalGrossMinorUnits: breakdown.grossAmountMinorUnits,
    creatorPoolMinorUnits: breakdown.creatorNetPayoutMinorUnits,
    platformCommissionMinorUnits: breakdown.platformCommissionMinorUnits,
  };
}

/**
 * Sub-linear follower weighting (`sqrt(followers)` with a 1,000-follower floor)
 * so larger accounts earn proportionally more without wiping out micro/UGC creators.
 */
export function computeFollowerPoolWeight(followersCount: number): number {
  const safeFollowers =
    Number.isFinite(followersCount) && followersCount > 0
      ? Math.floor(followersCount)
      : 0;
  const effective = Math.max(MIN_FOLLOWER_WEIGHT_FLOOR, safeFollowers);
  return Math.sqrt(effective);
}

/**
 * Allocates a gross prepaid budget pool across selected creators:
 * 1. Reserves fixed `ugcAddonMinorUnits` first for each UGC creator.
 * 2. Water-fills the remaining reach pool by `sqrt(followers)` weight, enforcing
 *    per-creator cap (`maxCreatorSharePercent`, auto-relaxed only to `ceil(100/N)`
 *    when `N * cap < 100%` so 100% of the intended pool always clears cleanly).
 * 3. Uses deterministic largest-remainder rounding in 1 TL steps (or 1 kuruş when
 *    not divisible by 100) and derives exact 85% creator net / 15% commission per
 *    allocated sub-order.
 */
export function allocateFollowerWeightedPool(params: {
  totalPoolMinorUnits: number;
  ugcAddonMinorUnits?: number;
  maxCreatorSharePercent?: number;
  participants: PoolParticipantInput[];
}): PoolDistributionResult {
  assertIntegerMinorUnits(params.totalPoolMinorUnits, "totalPoolMinorUnits");
  if (params.totalPoolMinorUnits < MIN_SUB_ORDER_MINOR_UNITS) {
    throw new PoolDistributionError(
      `Dağıtılacak havuz bütçesi en az ${MIN_LISTING_PRICE_TL.toLocaleString("tr-TR")} TL olmalıdır.`
    );
  }

  const ugcAddon = params.ugcAddonMinorUnits ?? 0;
  assertIntegerMinorUnits(ugcAddon, "ugcAddonMinorUnits");

  const requestedCapPercent =
    params.maxCreatorSharePercent ?? DEFAULT_POOL_MAX_CREATOR_SHARE_PERCENT;
  if (
    !Number.isInteger(requestedCapPercent) ||
    requestedCapPercent < MIN_POOL_MAX_CREATOR_SHARE_PERCENT ||
    requestedCapPercent > MAX_POOL_MAX_CREATOR_SHARE_PERCENT
  ) {
    throw new PoolDistributionError(
      `Tek yayıncı üst sınırı %${MIN_POOL_MAX_CREATOR_SHARE_PERCENT} ile %${MAX_POOL_MAX_CREATOR_SHARE_PERCENT} arasında tam sayı olmalıdır.`
    );
  }

  const participants = params.participants;
  if (participants.length === 0) {
    throw new PoolDistributionError(
      "Dağıtım için en az 1 onaylı içerik üreticisi seçmelisiniz."
    );
  }
  if (participants.length > MAX_DISTRIBUTE_CREATORS_PER_BATCH) {
    throw new PoolDistributionError(
      `Tek seferde en fazla ${MAX_DISTRIBUTE_CREATORS_PER_BATCH} içerik üreticisine bütçe dağıtılabilir.`
    );
  }

  const seenCreatorIds = new Set<string>();
  for (const p of participants) {
    if (!p.creatorId || seenCreatorIds.has(p.creatorId)) {
      throw new PoolDistributionError(
        "Her içerik üreticisi aynı dağıtımda yalnızca bir kez yer alabilir."
      );
    }
    seenCreatorIds.add(p.creatorId);
  }

  const ugcParticipantsCount = participants.filter((p) => p.includesUgc).length;
  const totalUgcAddonMinorUnits = ugcParticipantsCount * ugcAddon;
  if (totalUgcAddonMinorUnits > params.totalPoolMinorUnits) {
    const reqTl = Math.round(totalUgcAddonMinorUnits / 100).toLocaleString("tr-TR");
    const availTl = Math.round(params.totalPoolMinorUnits / 100).toLocaleString(
      "tr-TR"
    );
    throw new PoolDistributionError(
      `Seçilen ${ugcParticipantsCount} üreticinin toplam UGC ek ücreti (${reqTl} TL), dağıtılabilir bütçeyi (${availTl} TL) aşıyor.`
    );
  }

  const totalReachPoolMinorUnits =
    params.totalPoolMinorUnits - totalUgcAddonMinorUnits;
  const stepUnit =
    totalReachPoolMinorUnits % 100 === 0 && ugcAddon % 100 === 0 ? 100 : 1;

  // Ensure sum(capRatio) >= 1.0 when N < ceil(100 / requestedCapPercent)
  const effectiveMaxSharePercent = Math.min(
    100,
    Math.max(requestedCapPercent, Math.ceil(100 / participants.length))
  );
  const effectiveCapRatio = effectiveMaxSharePercent / 100;

  const totalReachUnits = Math.round(totalReachPoolMinorUnits / stepUnit);
  const capUnitsPerCreator =
    effectiveMaxSharePercent >= 100
      ? totalReachUnits
      : Math.max(1, Math.ceil(totalReachUnits * effectiveCapRatio));

  const state = participants.map((p) => {
    const safeFollowers =
      Number.isFinite(p.followersCount) && p.followersCount > 0
        ? Math.floor(p.followersCount)
        : 0;
    const effectiveFollowersCount = Math.max(
      MIN_FOLLOWER_WEIGHT_FLOOR,
      safeFollowers
    );
    return {
      input: p,
      followersCount: safeFollowers,
      effectiveFollowersCount,
      weight: Math.sqrt(effectiveFollowersCount),
      allocatedUnits: 0,
      locked: false,
      wasCapped: false,
    };
  });

  // Water-filling cap enforcement against fixed total reach budget
  let remainingUnits = totalReachUnits;
  while (remainingUnits > 0) {
    const unlocked = state.filter((s) => !s.locked);
    if (unlocked.length === 0) break;

    const totalWeight = unlocked.reduce((sum, s) => sum + s.weight, 0);
    const remainingBeforeLoop = remainingUnits;
    const toCap =
      capUnitsPerCreator < totalReachUnits
        ? unlocked.filter((s) => {
            const unconstrained =
              totalWeight > 0
                ? remainingBeforeLoop * (s.weight / totalWeight)
                : remainingBeforeLoop / unlocked.length;
            return unconstrained > capUnitsPerCreator;
          })
        : [];

    if (toCap.length > 0) {
      for (const s of toCap) {
        const take = Math.min(capUnitsPerCreator, remainingUnits);
        s.allocatedUnits = take;
        s.locked = true;
        s.wasCapped = take === capUnitsPerCreator && capUnitsPerCreator < totalReachUnits;
        remainingUnits -= take;
      }
      continue;
    }

    // No unlocked creator exceeds cap: distribute remainingUnits via Largest Remainder
    const floors = unlocked.map((s) => {
      const raw =
        totalWeight > 0
          ? (remainingBeforeLoop * s.weight) / totalWeight
          : remainingBeforeLoop / unlocked.length;
      const base = Math.min(capUnitsPerCreator - s.allocatedUnits, Math.floor(raw));
      return { item: s, base, remainder: raw - Math.floor(raw) };
    });

    let assigned = 0;
    for (const entry of floors) {
      entry.item.allocatedUnits += entry.base;
      assigned += entry.base;
    }

    let leftover = remainingBeforeLoop - assigned;
    const byRemainder = [...floors].sort((a, b) => {
      if (Math.abs(b.remainder - a.remainder) > 1e-12) {
        return b.remainder - a.remainder;
      }
      if (b.item.followersCount !== a.item.followersCount) {
        return b.item.followersCount - a.item.followersCount;
      }
      return a.item.input.creatorId.localeCompare(b.item.input.creatorId);
    });

    for (const entry of byRemainder) {
      if (leftover <= 0) break;
      if (entry.item.allocatedUnits < capUnitsPerCreator) {
        entry.item.allocatedUnits += 1;
        leftover -= 1;
      }
    }
    for (const entry of byRemainder) {
      if (leftover <= 0) break;
      entry.item.allocatedUnits += 1;
      leftover -= 1;
    }
    remainingUnits = 0;
  }

  let totalCreatorNetMinorUnits = 0;
  let totalPlatformCommissionMinorUnits = 0;

  const allocations: PoolAllocationItem[] = state.map((s) => {
    const ugcMinor = s.input.includesUgc ? ugcAddon : 0;
    const reachMinor = s.allocatedUnits * stepUnit;
    const totalGrossMinorUnits = ugcMinor + reachMinor;

    if (totalGrossMinorUnits < MIN_SUB_ORDER_MINOR_UNITS) {
      throw new PoolDistributionError(
        `@${s.input.creatorUsername} için hesaplanan pay (${Math.round(totalGrossMinorUnits / 100)} TL), minimum sipariş sınırı olan ${MIN_LISTING_PRICE_TL} TL altındadır. Katılımcı sayısını azaltın veya havuzu artırın.`
      );
    }

    const breakdown = calculateCommissionBreakdown(totalGrossMinorUnits, "TRY");
    totalCreatorNetMinorUnits += breakdown.creatorNetPayoutMinorUnits;
    totalPlatformCommissionMinorUnits += breakdown.platformCommissionMinorUnits;

    const reachSharePercent =
      totalReachPoolMinorUnits > 0
        ? Math.round((reachMinor / totalReachPoolMinorUnits) * 1000) / 10
        : 0;

    return {
      creatorId: s.input.creatorId,
      creatorUsername: s.input.creatorUsername,
      creatorDisplayName: s.input.creatorDisplayName,
      followersCount: s.followersCount,
      effectiveFollowersCount: s.effectiveFollowersCount,
      weight: s.weight,
      reachSharePercent,
      includesUgc: s.input.includesUgc,
      ...(s.input.proposalId ? { proposalId: s.input.proposalId } : {}),
      ugcAddonMinorUnits: ugcMinor,
      reachAllocationMinorUnits: reachMinor,
      totalGrossMinorUnits,
      creatorNetMinorUnits: breakdown.creatorNetPayoutMinorUnits,
      platformCommissionMinorUnits: breakdown.platformCommissionMinorUnits,
      wasCapped: s.wasCapped,
    };
  });

  return {
    totalGrossMinorUnits: params.totalPoolMinorUnits,
    totalUgcAddonMinorUnits,
    totalReachPoolMinorUnits,
    totalCreatorNetMinorUnits,
    totalPlatformCommissionMinorUnits,
    effectiveMaxSharePercent,
    allocations,
  };
}
