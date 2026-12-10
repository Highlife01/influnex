import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import type { PublicCreatorProfile, SupportedLocale } from "@/lib/types/domain";

export interface LiveDirectoryActivity {
  totalApprovedCreators: number;
  cityCounts: Map<string, number>;
  categoryCounts: Map<string, number>;
  cityCategoryCounts: Map<string, number>;
  cityPlatformCounts: Map<string, number>;
  cityUgcCounts: Map<string, number>;
}

function normalizeCategorySlugToTr(rawSlug: string): string {
  const clean = rawSlug.trim().toLowerCase();
  const matched = INITIAL_CATEGORIES.find(
    (c) => c.slugTr === clean || c.slugEn === clean
  );
  return matched ? matched.slugTr : clean;
}

/**
 * Summarizes which cities, categories, platforms, and city×category pairs have at least one approved creator.
 * Used to avoid emitting thousands of empty internal links that exhaust Googlebot crawl budget.
 */
export function buildLiveDirectoryActivity(
  creators: PublicCreatorProfile[]
): LiveDirectoryActivity {
  const cityCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const cityCategoryCounts = new Map<string, number>();
  const cityPlatformCounts = new Map<string, number>();
  const cityUgcCounts = new Map<string, number>();
  let totalApprovedCreators = 0;

  for (const creator of creators) {
    if (creator.status !== "APPROVED") continue;
    totalApprovedCreators += 1;

    const citySlug = creator.citySlug?.trim().toLowerCase();
    if (citySlug) {
      cityCounts.set(citySlug, (cityCounts.get(citySlug) ?? 0) + 1);
    }

    const seenCats = new Set<string>();
    for (const rawCat of creator.categorySlugs ?? []) {
      const catSlugTr = normalizeCategorySlugToTr(rawCat);
      if (!catSlugTr || seenCats.has(catSlugTr)) continue;
      seenCats.add(catSlugTr);
      categoryCounts.set(catSlugTr, (categoryCounts.get(catSlugTr) ?? 0) + 1);
      if (citySlug) {
        const key = `${citySlug}::${catSlugTr}`;
        cityCategoryCounts.set(key, (cityCategoryCounts.get(key) ?? 0) + 1);
      }
    }

    if (citySlug) {
      const seenPlatforms = new Set<string>();
      for (const platform of creator.platforms ?? []) {
        if (seenPlatforms.has(platform)) continue;
        seenPlatforms.add(platform);
        const key = `${citySlug}::${platform}`;
        cityPlatformCounts.set(key, (cityPlatformCounts.get(key) ?? 0) + 1);
      }
      if (creator.offersUgc || creator.platforms?.includes("UGC")) {
        cityUgcCounts.set(citySlug, (cityUgcCounts.get(citySlug) ?? 0) + 1);
      }
    }
  }

  return {
    totalApprovedCreators,
    cityCounts,
    categoryCounts,
    cityCategoryCounts,
    cityPlatformCounts,
    cityUgcCounts,
  };
}

/**
 * Maps any category slug (TR or EN) to the canonical slug for the active locale.
 */
export function resolveLocalizedCategorySlug(
  rawSlug: string,
  locale: SupportedLocale
): string {
  const clean = rawSlug.trim().toLowerCase();
  const matched = INITIAL_CATEGORIES.find(
    (c) => c.slugTr === clean || c.slugEn === clean
  );
  if (!matched) return clean;
  return locale === "tr" ? matched.slugTr : matched.slugEn;
}

/**
 * Returns the canonical service slug for the active locale so EN routes never link to TR slugs.
 */
export function getLocalizedServiceSlug(
  service: { slug: string; slugEn: string },
  locale: SupportedLocale
): string {
  return locale === "tr" ? service.slug : service.slugEn;
}
