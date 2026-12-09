/**
 * INFLUNEX PROGRAMMATIC SEO INDEX QUALITY GATE
 * Prevents thin, empty, or near-duplicate programmatic pages from being indexed or added to sitemaps.
 * Default threshold: Minimum 3 active & APPROVED creator profiles with real service data,
 * unless an explicit editorial override is granted for high-value unique pages.
 */

export const MIN_APPROVED_CREATORS_FOR_INDEX = 3;
export const MIN_UNIQUE_DESCRIPTION_CHARS = 120;

export interface QualityGateInput {
  path: string;
  approvedCreatorCount: number;
  activeServiceCount: number;
  uniqueDescriptionText: string;
  isDuplicateContent?: boolean;
  httpStatus?: number;
  isInternallyLinked?: boolean;
  editorialOverride?: boolean;
}

export interface QualityGateEvaluation {
  path: string;
  indexable: boolean;
  includeInSitemap: boolean;
  robotsDirective: "index, follow" | "noindex, follow";
  qualityScore: number;
  reasons: string[];
}

export function evaluateIndexQualityGate(
  input: QualityGateInput
): QualityGateEvaluation {
  const reasons: string[] = [];
  const httpStatus = input.httpStatus ?? 200;
  const isInternallyLinked = input.isInternallyLinked ?? true;
  const isDuplicate = input.isDuplicateContent ?? false;
  const descLength = input.uniqueDescriptionText.trim().length;

  if (httpStatus !== 200) {
    reasons.push(`HTTP_STATUS_${httpStatus}`);
  }

  if (isDuplicate) {
    reasons.push("DUPLICATE_OR_NEAR_DUPLICATE_CONTENT");
  }

  if (!isInternallyLinked) {
    reasons.push("ORPHAN_PAGE_NO_INTERNAL_LINKS");
  }

  if (descLength < MIN_UNIQUE_DESCRIPTION_CHARS) {
    reasons.push("DESCRIPTION_TOO_SHORT");
  }

  if (input.activeServiceCount < 1 && !input.editorialOverride) {
    reasons.push("NO_ACTIVE_SERVICE_DATA");
  }

  if (
    input.approvedCreatorCount < MIN_APPROVED_CREATORS_FOR_INDEX &&
    !input.editorialOverride
  ) {
    reasons.push(
      `BELOW_CREATOR_THRESHOLD_${input.approvedCreatorCount}_OF_${MIN_APPROVED_CREATORS_FOR_INDEX}`
    );
  }

  const indexable = reasons.length === 0;

  let qualityScore = 0;
  if (httpStatus === 200) qualityScore += 20;
  if (!isDuplicate) qualityScore += 20;
  if (isInternallyLinked) qualityScore += 15;
  if (descLength >= MIN_UNIQUE_DESCRIPTION_CHARS) qualityScore += 15;
  qualityScore += Math.min(input.approvedCreatorCount * 8, 20);
  qualityScore += Math.min(input.activeServiceCount * 2, 10);

  return {
    path: input.path,
    indexable,
    includeInSitemap: indexable,
    robotsDirective: indexable ? "index, follow" : "noindex, follow",
    qualityScore: Math.min(qualityScore, 100),
    reasons,
  };
}

export interface CreatorQualityScoreInput {
  displayName?: string;
  username?: string;
  citySlug?: string;
  categorySlugs?: string[];
  bioTr?: string;
  headlineTr?: string;
  hasSocialLink?: boolean;
  totalFollowers?: number;
  startingPriceMinorUnits?: number;
  isInfluencerLeader?: boolean;
  offersUgc?: boolean;
  verifiedCount?: number;
  portfolioCount?: number;
}

/**
 * Deterministically scores a creator profile (0-100) from real stored attributes
 * so complete real profiles reach the indexable sitemap threshold (>= 70) even if
 * older Firestore documents lack an explicit stored `qualityScore`.
 */
export function computeCreatorQualityScore(
  input: CreatorQualityScoreInput
): number {
  const hasPlacement =
    String(input.displayName || "").trim().length >= 2 &&
    String(input.username || "").trim().length >= 3 &&
    Boolean(String(input.citySlug || "").trim()) &&
    Array.isArray(input.categorySlugs) &&
    input.categorySlugs.length > 0;

  if (!hasPlacement) return 30;

  let score = 40;
  if (input.hasSocialLink) score += 15;
  if (
    String(input.bioTr || "").trim().length >= 20 ||
    String(input.headlineTr || "").trim().length >= 15
  ) {
    score += 15;
  }
  if ((input.startingPriceMinorUnits ?? 0) > 0) {
    score += 15;
  }
  if ((input.totalFollowers ?? 0) > 0) {
    score += 10;
  }
  if (
    input.isInfluencerLeader ||
    input.offersUgc ||
    (input.verifiedCount ?? 0) > 0 ||
    (input.portfolioCount ?? 0) > 0
  ) {
    score += 5;
  }

  return Math.min(score, 100);
}
