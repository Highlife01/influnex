import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  MODEL_CAST_CATEGORY_SLUGS,
  PLATFORM_LABELS,
} from "@/lib/data/catalog";
import {
  getLiveApprovedServices,
  getLiveIndexableCreatorProfiles,
  getLiveOpenCampaigns,
  searchLiveCreators,
} from "@/lib/data/liveStore";
import type { SupportedPlatform } from "@/lib/types/domain";

export interface PlatformBenchmarkStat {
  platform: SupportedPlatform;
  slug: string;
  labelTr: string;
  labelEn: string;
  creatorCount: number;
  packageCount: number;
  minPriceMinorUnits: number | null;
  medianPriceMinorUnits: number | null;
  maxPriceMinorUnits: number | null;
  avgDeliveryDays: number | null;
}

export interface DirectoryCountStat {
  slugTr: string;
  slugEn: string;
  nameTr: string;
  nameEn: string;
  creatorCount: number;
}

export interface LiveMarketplaceGeoStats {
  generatedAt: string;
  latestUpdatedAt: string;
  approvedCreatorCount: number;
  indexableCreatorCount: number;
  pricedCreatorCount: number;
  activePackageCount: number;
  openCampaignCount: number;
  verificationBreakdown: {
    apiVerified: number;
    adminVerified: number;
    userDeclared: number;
  };
  platformBenchmarks: PlatformBenchmarkStat[];
  topCities: DirectoryCountStat[];
  topCategories: DirectoryCountStat[];
  modelCast: {
    creatorCount: number;
    pricedCreatorCount: number;
    tracks: DirectoryCountStat[];
  };
}

function computeMedianSorted(sortedAsc: number[]): number | null {
  if (sortedAsc.length === 0) return null;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2 === 1) {
    return sortedAsc[mid]!;
  }
  return Math.round((sortedAsc[mid - 1]! + sortedAsc[mid]!) / 2);
}

/**
 * Computes real-time SEO & GEO benchmarks exclusively from live Firestore creator profiles,
 * active service packages, and open campaigns. Never fabricates prices or metrics.
 */
export async function getLiveMarketplaceGeoStats(): Promise<LiveMarketplaceGeoStats> {
  const [creatorsRes, indexableCreators, services, openCampaigns] =
    await Promise.all([
      searchLiveCreators({ limit: 1000 }),
      getLiveIndexableCreatorProfiles(),
      getLiveApprovedServices(),
      getLiveOpenCampaigns({ includeSeedFallback: false }),
    ]);

  const creators = creatorsRes.items;
  let apiVerified = 0;
  let adminVerified = 0;
  let userDeclared = 0;
  let pricedCreatorCount = 0;

  const cityCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const platformCreatorCounts = new Map<SupportedPlatform, number>();

  let latestMs = Date.parse("2026-12-09T00:00:00.000Z");

  for (const c of creators) {
    const updatedMs = Date.parse(c.updatedAt);
    if (Number.isFinite(updatedMs) && updatedMs > latestMs) {
      latestMs = updatedMs;
    }
    if (c.startingPriceMinorUnits > 0) pricedCreatorCount += 1;

    if (c.metricVerificationSource === "API_VERIFIED") apiVerified += 1;
    else if (c.metricVerificationSource === "ADMIN_VERIFIED") adminVerified += 1;
    else userDeclared += 1;

    if (c.citySlug) {
      const cityKey = c.citySlug.trim().toLowerCase();
      cityCounts.set(cityKey, (cityCounts.get(cityKey) ?? 0) + 1);
    }

    const seenCats = new Set<string>();
    for (const rawCat of c.categorySlugs) {
      const clean = rawCat.trim().toLowerCase();
      const matched = INITIAL_CATEGORIES.find(
        (cat) => cat.slugTr === clean || cat.slugEn === clean
      );
      const key = matched ? matched.slugTr : clean;
      if (!key || seenCats.has(key)) continue;
      seenCats.add(key);
      categoryCounts.set(key, (categoryCounts.get(key) ?? 0) + 1);
    }

    const seenPlatforms = new Set<SupportedPlatform>();
    for (const p of c.platforms) {
      if (seenPlatforms.has(p)) continue;
      seenPlatforms.add(p);
      platformCreatorCounts.set(p, (platformCreatorCounts.get(p) ?? 0) + 1);
    }
  }

  for (const cmp of openCampaigns) {
    const createdMs = Date.parse(cmp.createdAt);
    if (Number.isFinite(createdMs) && createdMs > latestMs) {
      latestMs = createdMs;
    }
  }

  const platformBenchmarks: PlatformBenchmarkStat[] = (
    Object.keys(PLATFORM_LABELS) as SupportedPlatform[]
  ).map(
    (platform) => {
      const platformServices = services.filter(
        (s) => s.platform === platform && s.isActive && s.priceMinorUnits > 0
      );
      const sortedPrices = platformServices
        .map((s) => s.priceMinorUnits)
        .sort((a, b) => a - b);
      const deliveryDaysList = platformServices
        .map((s) => s.deliveryDays)
        .filter((d) => Number.isFinite(d) && d > 0);
      const avgDeliveryDays =
        deliveryDaysList.length > 0
          ? Math.max(
              1,
              Math.round(
                deliveryDaysList.reduce((acc, d) => acc + d, 0) /
                  deliveryDaysList.length
              )
            )
          : null;

      const label = PLATFORM_LABELS[platform];
      return {
        platform,
        slug: label.slug,
        labelTr: label.nameTr,
        labelEn: label.nameEn,
        creatorCount: platformCreatorCounts.get(platform) ?? 0,
        packageCount: platformServices.length,
        minPriceMinorUnits: sortedPrices[0] ?? null,
        medianPriceMinorUnits: computeMedianSorted(sortedPrices),
        maxPriceMinorUnits: sortedPrices[sortedPrices.length - 1] ?? null,
        avgDeliveryDays,
      };
    }
  );

  const topCities: DirectoryCountStat[] = INITIAL_CITIES.map((city) => ({
    slugTr: city.slug,
    slugEn: city.slug,
    nameTr: city.nameTr,
    nameEn: city.nameEn,
    creatorCount: cityCounts.get(city.slug) ?? 0,
  }))
    .filter((entry) => entry.creatorCount > 0)
    .sort((a, b) => b.creatorCount - a.creatorCount)
    .slice(0, 12);

  const topCategories: DirectoryCountStat[] = INITIAL_CATEGORIES.map((cat) => ({
    slugTr: cat.slugTr,
    slugEn: cat.slugEn,
    nameTr: cat.nameTr,
    nameEn: cat.nameEn,
    creatorCount: categoryCounts.get(cat.slugTr) ?? 0,
  }))
    .filter((entry) => entry.creatorCount > 0)
    .sort((a, b) => b.creatorCount - a.creatorCount)
    .slice(0, 12);

  const modelCastSlugs = new Set<string>(MODEL_CAST_CATEGORY_SLUGS);
  const modelCastCreators = creators.filter((creator) =>
    creator.categorySlugs.some((slug) => modelCastSlugs.has(slug))
  );
  const modelCastTracks: DirectoryCountStat[] = MODEL_CAST_CATEGORY_SLUGS.map(
    (slug) => {
      const cat = INITIAL_CATEGORIES.find((entry) => entry.slugTr === slug);
      return {
        slugTr: slug,
        slugEn: cat?.slugEn ?? slug,
        nameTr: cat?.nameTr ?? slug,
        nameEn: cat?.nameEn ?? slug,
        creatorCount: categoryCounts.get(slug) ?? 0,
      };
    }
  );

  return {
    generatedAt: new Date().toISOString(),
    latestUpdatedAt: new Date(latestMs).toISOString(),
    approvedCreatorCount: creatorsRes.total,
    indexableCreatorCount: indexableCreators.length,
    pricedCreatorCount,
    activePackageCount: services.filter((s) => s.priceMinorUnits > 0).length,
    openCampaignCount: openCampaigns.length,
    verificationBreakdown: {
      apiVerified,
      adminVerified,
      userDeclared,
    },
    platformBenchmarks,
    topCities,
    topCategories,
    modelCast: {
      creatorCount: modelCastCreators.length,
      pricedCreatorCount: modelCastCreators.filter(
        (creator) => creator.startingPriceMinorUnits > 0
      ).length,
      tracks: modelCastTracks,
    },
  };
}
