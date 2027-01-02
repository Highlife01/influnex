import { buildInitialsAvatarDataUri } from "@/lib/avatar";
import { resolveDigitalCardThemeKey } from "@/lib/kart/cardThemes";
import {
  normalizeCreatorSocialLinks,
  normalizeCustomLinks,
  sanitizeSocialUrl,
} from "@/lib/social/creatorSocialLinks";
import { normalizePortfolioItems } from "@/lib/social/portfolioUtils";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import {
  enforcePublicProfileDataIsolation,
  INFLUNEX_TENANT_ID,
} from "@/lib/firebase/isolation";
import { computeCreatorQualityScore } from "@/lib/seo/qualityGate";
import {
  type ResolvedSlugTarget,
  resolveDiscoverySlug,
} from "@/lib/seo/routeRegistry";
import {
  CAMPAIGN_TYPES,
  type CampaignRecord,
  type CampaignType,
  type CreatorServiceRecord,
  type ProfileApprovalStatus,
  type PublicCreatorProfile,
  type SupportedLocale,
  type SupportedPlatform,
} from "@/lib/types/domain";
import { INITIAL_CITIES } from "./catalog";
import type {
  CreatorSearchFilters,
  CreatorSortOption,
} from "./marketplaceStore";

const LIVE_CACHE_TTL_MS = 300_000;
const ALLOWED_AVATAR_REDIRECT_HOSTS = new Set([
  "lh3.googleusercontent.com",
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "images.unsplash.com",
  "i.ytimg.com",
  "img.youtube.com",
]);
const RASTER_DATA_URI_RE =
  /^data:image\/(jpeg|jpg|png|webp|avif);base64,([A-Za-z0-9+/=\s]+)$/i;

function parseRasterDataUri(
  rawUrl: string
): { buffer: Buffer; contentType: string } | null {
  const m = rawUrl.trim().match(RASTER_DATA_URI_RE);
  if (!m) return null;
  const subtype = m[1]!.toLowerCase() === "jpg" ? "jpeg" : m[1]!.toLowerCase();
  return {
    buffer: Buffer.from(m[2]!.replace(/\s+/g, ""), "base64"),
    contentType: `image/${subtype}`,
  };
}
const firestoreCollectionCache = new Map<
  string,
  { expiresAt: number; docs: unknown[] }
>();
const inflightFirestoreFetches = new Map<string, Promise<unknown[] | null>>();
let cachedAuthenticCreators: {
  expiresAt: number;
  items: PublicCreatorProfile[];
} | null = null;
let cachedAuthenticServices: {
  expiresAt: number;
  items: CreatorServiceRecord[];
} | null = null;
let cachedOpenCampaigns: {
  expiresAt: number;
  items: CampaignRecord[];
} | null = null;

export function invalidateLiveStoreCache(collectionName?: string): void {
  if (collectionName) {
    firestoreCollectionCache.delete(collectionName);
    inflightFirestoreFetches.delete(collectionName);
    if (
      collectionName === "influnex_publicCreatorProfiles" ||
      collectionName === "influnex_services"
    ) {
      cachedAuthenticCreators = null;
      cachedAuthenticServices = null;
    }
    if (collectionName === "influnex_campaigns") {
      cachedOpenCampaigns = null;
    }
  } else {
    firestoreCollectionCache.clear();
    inflightFirestoreFetches.clear();
    cachedAuthenticCreators = null;
    cachedAuthenticServices = null;
    cachedOpenCampaigns = null;
  }
}

async function fetchFirestoreDocs<T>(
  collectionName: string
): Promise<T[] | null> {
  const now = Date.now();
  const cached = firestoreCollectionCache.get(collectionName);
  if (cached && cached.expiresAt > now) {
    return cached.docs as T[];
  }
  const existingFetch = inflightFirestoreFetches.get(collectionName);
  if (existingFetch) {
    return (await existingFetch) as T[] | null;
  }

  const fetchPromise = (async (): Promise<unknown[] | null> => {
    try {
      const db = getInfluNexAdminServices().firestore;
      if (typeof db?.collection !== "function") return null;
      const snap = await db.collection(collectionName).get();
      const docs = snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Record<string, unknown>),
      }));
      firestoreCollectionCache.set(collectionName, {
        expiresAt: Date.now() + LIVE_CACHE_TTL_MS,
        docs,
      });
      return docs;
    } catch {
      return null;
    } finally {
      inflightFirestoreFetches.delete(collectionName);
    }
  })();

  inflightFirestoreFetches.set(collectionName, fetchPromise);
  return (await fetchPromise) as T[] | null;
}

function normalizeStatus(rawStatus: unknown): ProfileApprovalStatus {
  if (
    rawStatus === "DRAFT" ||
    rawStatus === "PENDING_REVIEW" ||
    rawStatus === "APPROVED" ||
    rawStatus === "SUSPENDED"
  ) {
    return rawStatus;
  }
  // An unrecognised status must never make a profile public.
  return "PENDING_REVIEW";
}

function normalizeCreatorRecord(
  raw: Record<string, unknown>
): PublicCreatorProfile | null {
  const id = String(raw.id || "").trim();
  const username = String(raw.username || raw.handle || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
  const displayName = String(raw.displayName || "").trim();
  if (!id || !username || !displayName) return null;

  const tenantId = String(raw.tenantId || INFLUNEX_TENANT_ID);
  if (tenantId !== INFLUNEX_TENANT_ID) return null;

  const citySlug = String(raw.citySlug || "").toLowerCase();
  const cityMatch = INITIAL_CITIES.find((c) => c.slug === citySlug);
  const cityNameTr = String(raw.cityNameTr || cityMatch?.nameTr || "");
  const primaryPlatform = String(
    raw.primaryPlatform || "INSTAGRAM"
  ).toUpperCase() as SupportedPlatform;
  const platforms =
    Array.isArray(raw.platforms) && raw.platforms.length > 0
      ? (raw.platforms as SupportedPlatform[])
      : [primaryPlatform];
  const categorySlugs =
    Array.isArray(raw.categorySlugs) && raw.categorySlugs.length > 0
      ? raw.categorySlugs.map((s) => String(s))
      : [];
  // A profile with no real city or category is incomplete and stays unlisted.
  const hasPlacement =
    Boolean(citySlug && cityNameTr) && categorySlugs.length > 0;
  const declaredStatus = normalizeStatus(raw.status);
  const status: ProfileApprovalStatus =
    declaredStatus === "APPROVED" && !hasPlacement ? "DRAFT" : declaredStatus;
  const followers = Number(raw.totalFollowers ?? raw.followers ?? 0);
  const engagement = Number(
    raw.averageEngagementRate ?? raw.engagementRate ?? 0
  );
  const startingPriceMinorUnits =
    typeof raw.startingPriceMinorUnits === "number"
      ? raw.startingPriceMinorUnits
      : typeof raw.startingPriceTl === "number"
        ? Math.round(Number(raw.startingPriceTl) * 100)
        : 0;
  const verificationBadges =
    raw.verificationBadges && typeof raw.verificationBadges === "object"
      ? {
          emailVerified: Boolean(
            (raw.verificationBadges as Record<string, unknown>).emailVerified
          ),
          phoneVerified: Boolean(
            (raw.verificationBadges as Record<string, unknown>).phoneVerified
          ),
          identityVerified: Boolean(
            (raw.verificationBadges as Record<string, unknown>).identityVerified
          ),
          socialVerified: Boolean(
            (raw.verificationBadges as Record<string, unknown>).socialVerified
          ),
        }
      : {
          emailVerified: false,
          phoneVerified: false,
          identityVerified: false,
          socialVerified: false,
        };

  const profile: PublicCreatorProfile = {
    id,
    tenantId: INFLUNEX_TENANT_ID,
    username,
    previousUsernames: Array.isArray(raw.previousUsernames)
      ? raw.previousUsernames.map(String)
      : [],
    displayName,
    socialProfileUrl: sanitizeSocialUrl(raw.socialProfileUrl),
    socialLinks: normalizeCreatorSocialLinks(
      raw.socialLinks,
      sanitizeSocialUrl(raw.socialProfileUrl),
      primaryPlatform
    ),
    isInfluencerLeader: Boolean(raw.isInfluencerLeader),
    leaderTitleTr:
      typeof raw.leaderTitleTr === "string" ? raw.leaderTitleTr : undefined,
    leaderTitleEn:
      typeof raw.leaderTitleEn === "string" ? raw.leaderTitleEn : undefined,
    headlineTr: String(
      raw.headlineTr ||
        `${cityNameTr} ${platforms.join(" & ")} İçerik Üreticisi`
    ),
    headlineEn: String(
      raw.headlineEn || `${cityNameTr} ${platforms.join(" & ")} Content Creator`
    ),
    bioTr: String(
      raw.bioTr ||
        `${displayName} (@${username}) — ${cityNameTr} merkezli içerik üreticisi.`
    ),
    bioEn: String(
      raw.bioEn ||
        `${displayName} (@${username}) — creator based in ${cityNameTr}.`
    ),
    avatarUrl: (() => {
      const rawAvatar =
        typeof raw.avatarUrl === "string" &&
        raw.avatarUrl.trim() &&
        !raw.avatarUrl.includes("photo-1534528741775-53994a69daeb")
          ? raw.avatarUrl.trim()
          : "";
      if (!rawAvatar) return buildInitialsAvatarDataUri(displayName);
      if (RASTER_DATA_URI_RE.test(rawAvatar)) {
        return `/creator-avatar/${encodeURIComponent(username)}?v=${rawAvatar.length}`;
      }
      return rawAvatar;
    })(),
    coverUrl: typeof raw.coverUrl === "string" ? raw.coverUrl.trim() : "",
    countryCode: String(raw.countryCode || "TR"),
    citySlug,
    cityNameTr,
    spokenLanguages: Array.isArray(raw.spokenLanguages)
      ? raw.spokenLanguages.map(String)
      : ["tr"],
    categorySlugs,
    platforms,
    primaryPlatform,
    totalFollowers: followers,
    averageEngagementRate: engagement,
    averageViews: Number(raw.averageViews ?? 0),
    metricVerificationSource:
      raw.metricVerificationSource === "API_VERIFIED" ||
      raw.metricVerificationSource === "ADMIN_VERIFIED" ||
      raw.metricVerificationSource === "USER_DECLARED"
        ? raw.metricVerificationSource
        : "USER_DECLARED",
    audienceSummaryTr: String(raw.audienceSummaryTr || ""),
    audienceSummaryEn: String(raw.audienceSummaryEn || ""),
    startingPriceMinorUnits,
    currency: "TRY",
    averageDeliveryDays: Number(raw.averageDeliveryDays ?? 0),
    completedOrdersCount: Number(raw.completedOrdersCount ?? 0),
    verifiedReviewCount: Number(
      raw.verifiedReviewCount ?? raw.reviewsCount ?? 0
    ),
    averageRating:
      typeof raw.averageRating === "number" ? raw.averageRating : null,
    offersUgc:
      typeof raw.offersUgc === "boolean"
        ? raw.offersUgc
        : platforms.includes("UGC"),
    verificationBadges,
    status,
    qualityScore: 0,
    ...(() => {
      const customLinks = normalizeCustomLinks(raw.customLinks);
      const cardTheme = resolveDigitalCardThemeKey(raw.cardTheme);
      return {
        ...(customLinks.length > 0 ? { customLinks } : {}),
        ...(cardTheme ? { cardTheme } : {}),
      };
    })(),
    portfolio: normalizePortfolioItems(
      raw.portfolio,
      categorySlugs[0] || "genel"
    ),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };
  const storedScore =
    typeof raw.qualityScore === "number" && Number.isFinite(raw.qualityScore)
      ? Math.max(0, Math.round(raw.qualityScore))
      : 0;
  profile.qualityScore = scoreCreatorProfile(profile, storedScore);

  try {
    enforcePublicProfileDataIsolation(
      profile as unknown as Record<string, unknown>
    );
  } catch {
    return null;
  }

  return profile;
}

function scoreCreatorProfile(
  profile: PublicCreatorProfile,
  existingScore: number = 0
): number {
  const hasSocialLink =
    Boolean(profile.socialProfileUrl) ||
    Boolean(
      profile.socialLinks &&
        Object.values(profile.socialLinks).some((u) => Boolean(u))
    ) ||
    Boolean(profile.customLinks && profile.customLinks.length > 0);
  const verifiedCount = Object.values(profile.verificationBadges || {}).filter(
    Boolean
  ).length;
  const computed = computeCreatorQualityScore({
    displayName: profile.displayName,
    username: profile.username,
    citySlug: profile.citySlug,
    categorySlugs: profile.categorySlugs,
    bioTr: profile.bioTr,
    headlineTr: profile.headlineTr,
    hasSocialLink,
    totalFollowers: profile.totalFollowers,
    startingPriceMinorUnits: profile.startingPriceMinorUnits,
    isInfluencerLeader: profile.isInfluencerLeader,
    offersUgc: profile.offersUgc,
    verifiedCount,
    portfolioCount: profile.portfolio?.length ?? 0,
  });
  return Math.min(100, Math.max(computed, existingScore));
}

/** Stored kuruş amount, or a legacy TL field converted to kuruş. Never a made-up default. */
function readMinorUnits(minorUnits: unknown, legacyTl: unknown): number {
  if (
    typeof minorUnits === "number" &&
    Number.isFinite(minorUnits) &&
    minorUnits > 0
  ) {
    return Math.round(minorUnits);
  }
  if (typeof legacyTl === "number" && Number.isFinite(legacyTl) && legacyTl > 0) {
    return Math.round(legacyTl * 100);
  }
  return 0;
}

export function normalizeServiceRecord(
  raw: Record<string, unknown>
): CreatorServiceRecord | null {
  const id = String(raw.id || "").trim();
  const creatorId = String(raw.creatorId || "").trim();
  const creatorUsername = String(raw.creatorUsername || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
  const titleTr = String(raw.titleTr || raw.title || "").trim();
  if (!id || !creatorId || !creatorUsername || !titleTr) return null;
  if (raw.tenantId && raw.tenantId !== INFLUNEX_TENANT_ID) return null;

  // A package without a real price cannot be listed or ordered.
  const priceMinorUnits = readMinorUnits(raw.priceMinorUnits, raw.priceTl);
  if (priceMinorUnits <= 0) return null;

  return {
    id,
    tenantId: INFLUNEX_TENANT_ID,
    creatorId,
    creatorUsername,
    titleTr,
    titleEn: String(raw.titleEn || titleTr),
    serviceTypeSlug: String(raw.serviceTypeSlug || "instagram-reels"),
    platform: String(
      raw.platform || "INSTAGRAM"
    ).toUpperCase() as SupportedPlatform,
    descriptionTr: String(raw.descriptionTr || titleTr),
    descriptionEn: String(raw.descriptionEn || titleTr),
    priceMinorUnits,
    currency: "TRY",
    deliveryDays: Number(raw.deliveryDays ?? 4),
    revisionCount: Number(raw.revisionCount ?? 2),
    videoDurationSeconds:
      typeof raw.videoDurationSeconds === "number"
        ? raw.videoDurationSeconds
        : undefined,
    postRetentionDays: Number(raw.postRetentionDays ?? 365),
    usageRightsTr: String(
      raw.usageRightsTr || "30 gün organik marka kanalı paylaşım hakkı"
    ),
    usageRightsEn: String(
      raw.usageRightsEn || "30-day organic brand channel usage rights"
    ),
    paidAdsReuseAllowed: Boolean(raw.paidAdsReuseAllowed),
    usageDurationDays: Number(raw.usageDurationDays ?? 30),
    exclusivityTermsTr: String(
      raw.exclusivityTermsTr || "Kategori münhasırlığı yok"
    ),
    isUgcService: Boolean(raw.isUgcService ?? raw.platform === "UGC"),
    isActive: raw.isActive !== false,
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };
}

function normalizeCampaignRecord(
  raw: Record<string, unknown>
): CampaignRecord | null {
  const id = String(raw.id || "").trim();
  const title = String(raw.title || "").trim();
  const brandName = String(raw.brandName || "").trim();
  if (!id || !title || !brandName) return null;
  if (raw.tenantId && raw.tenantId !== INFLUNEX_TENANT_ID) return null;

  // A campaign without a real budget cannot be shown or receive proposals.
  const budgetMinorUnits = readMinorUnits(raw.budgetMinorUnits, raw.budgetTl);
  if (budgetMinorUnits <= 0) return null;
  // Only an explicit OPEN is open; an unrecognised status stays in review.
  const status: CampaignRecord["status"] =
    raw.status === "OPEN"
      ? "OPEN"
      : raw.status === "CLOSED" ||
          raw.status === "COMPLETED" ||
          raw.status === "CANCELLED"
        ? "CLOSED"
        : "IN_REVIEW";

  const rawCampaignType = String(raw.campaignType || "PAID").toUpperCase();
  const campaignType: CampaignType = CAMPAIGN_TYPES.includes(
    rawCampaignType as CampaignType
  )
    ? (rawCampaignType as CampaignType)
    : "PAID";

  const rawFundingModel = String(raw.fundingModel || "");
  const fundingModel =
    rawFundingModel === "PREPAID" ||
    rawFundingModel === "POSTPAID_PER_ORDER" ||
    rawFundingModel === "NON_CASH_BARTER"
      ? rawFundingModel
      : undefined;
  const rawFundingStatus = String(raw.fundingStatus || "");
  const fundingStatus =
    rawFundingStatus === "PAYMENT_PENDING" ||
    rawFundingStatus === "PAYMENT_REVIEW" ||
    rawFundingStatus === "FUNDED" ||
    rawFundingStatus === "CLOSED_REFUND_PENDING" ||
    rawFundingStatus === "CLOSED_SETTLED" ||
    rawFundingStatus === "CANCELLED"
      ? rawFundingStatus
      : undefined;
  const distributionMode =
    raw.distributionMode === "FOLLOWER_POOL"
      ? "FOLLOWER_POOL"
      : raw.distributionMode === "MANUAL_PROPOSALS"
        ? "MANUAL_PROPOSALS"
        : undefined;

  return {
    id,
    tenantId: INFLUNEX_TENANT_ID,
    ...(typeof raw.campaignCode === "string" && raw.campaignCode.trim()
      ? { campaignCode: raw.campaignCode.trim() }
      : {}),
    advertiserId: String(raw.advertiserId || "admin_influnex"),
    campaignType,
    ...(distributionMode ? { distributionMode } : {}),
    ...(typeof raw.poolUgcAddonMinorUnits === "number"
      ? { poolUgcAddonMinorUnits: raw.poolUgcAddonMinorUnits }
      : {}),
    ...(typeof raw.poolMaxCreatorSharePercent === "number"
      ? { poolMaxCreatorSharePercent: raw.poolMaxCreatorSharePercent }
      : {}),
    ...(fundingModel ? { fundingModel } : {}),
    ...(fundingStatus ? { fundingStatus } : {}),
    ...(typeof raw.fundedAmountMinorUnits === "number"
      ? { fundedAmountMinorUnits: raw.fundedAmountMinorUnits }
      : {}),
    ...(typeof raw.allocatedAmountMinorUnits === "number"
      ? { allocatedAmountMinorUnits: raw.allocatedAmountMinorUnits }
      : {}),
    ...(typeof raw.remainingAmountMinorUnits === "number"
      ? { remainingAmountMinorUnits: raw.remainingAmountMinorUnits }
      : {}),
    ...(typeof raw.refundedAmountMinorUnits === "number"
      ? { refundedAmountMinorUnits: raw.refundedAmountMinorUnits }
      : {}),
    ...(typeof raw.fundingApprovedAt === "string" && raw.fundingApprovedAt
      ? { fundingApprovedAt: raw.fundingApprovedAt }
      : {}),
    productDetails:
      typeof raw.productDetails === "string" && raw.productDetails.trim()
        ? raw.productDetails.trim()
        : undefined,
    affiliateCommissionPercent:
      typeof raw.affiliateCommissionPercent === "number" &&
      Number.isFinite(raw.affiliateCommissionPercent)
        ? raw.affiliateCommissionPercent
        : undefined,
    title,
    brandName,
    brandWebsite:
      typeof raw.brandWebsite === "string" && raw.brandWebsite
        ? raw.brandWebsite
        : undefined,
    description: String(raw.description || `${brandName} — ${title}`),
    productOrService: String(raw.productOrService || title),
    targetCountryCode: String(raw.targetCountryCode || "TR"),
    targetCitySlug:
      typeof raw.targetCitySlug === "string" ? raw.targetCitySlug : undefined,
    targetAudience: String(raw.targetAudience || ""),
    requestedPlatforms:
      Array.isArray(raw.requestedPlatforms) && raw.requestedPlatforms.length > 0
        ? (raw.requestedPlatforms as SupportedPlatform[])
        : (["INSTAGRAM"] as SupportedPlatform[]),
    requestedContentType: String(
      raw.requestedContentType || raw.platform || "Instagram Reels + Hikâye"
    ),
    categorySlug: String(raw.categorySlug || "guzellik"),
    budgetMinorUnits,
    currency: "TRY",
    minFollowers: Number(raw.minFollowers ?? 0),
    maxFollowers:
      typeof raw.maxFollowers === "number" ? raw.maxFollowers : undefined,
    deliveryDeadline: String(raw.deliveryDeadline || ""),
    applicationDeadline: String(raw.applicationDeadline || ""),
    requiresProductSampleShipping: Boolean(raw.requiresProductSampleShipping),
    usageRights: String(
      raw.usageRights || "30 gün organik marka kanalı paylaşımı"
    ),
    brandRules: String(
      raw.brandRules ||
        "Ticaret Bakanlığı #reklam veya #işbirliği etiketi zorunludur."
    ),
    status,
    proposalsCount: Number(raw.proposalsCount ?? 0),
    createdAt: String(raw.createdAt || new Date().toISOString()),
  };
}

function filterAndSortCreators(
  source: PublicCreatorProfile[],
  filters: CreatorSearchFilters = {},
  matchingServiceCreatorIds?: Set<string>
): { items: PublicCreatorProfile[]; total: number } {
  let list = source.filter((c) => c.status === "APPROVED");

  if (filters.countryCode) {
    const cc = filters.countryCode.toUpperCase();
    list = list.filter((c) => c.countryCode === cc);
  }
  if (filters.citySlug) {
    const city = filters.citySlug.toLowerCase();
    list = list.filter((c) => c.citySlug === city);
  }
  if (filters.platform) {
    list = list.filter((c) => c.platforms.includes(filters.platform!));
  }
  if (filters.categorySlug) {
    const cat = filters.categorySlug.toLowerCase();
    list = list.filter((c) => c.categorySlugs.includes(cat));
  }
  if (filters.serviceTypeSlug && matchingServiceCreatorIds) {
    list = list.filter((c) => matchingServiceCreatorIds.has(c.id));
  }
  if (filters.minPriceMinorUnits !== undefined) {
    list = list.filter(
      (c) => c.startingPriceMinorUnits >= filters.minPriceMinorUnits!
    );
  }
  if (filters.maxPriceMinorUnits !== undefined) {
    list = list.filter(
      (c) =>
        c.startingPriceMinorUnits > 0 &&
        c.startingPriceMinorUnits <= filters.maxPriceMinorUnits!
    );
  }
  if (filters.minFollowers !== undefined) {
    list = list.filter((c) => c.totalFollowers >= filters.minFollowers!);
  }
  if (filters.maxFollowers !== undefined) {
    list = list.filter((c) => c.totalFollowers <= filters.maxFollowers!);
  }
  if (filters.minEngagementRate !== undefined) {
    list = list.filter(
      (c) => c.averageEngagementRate >= filters.minEngagementRate!
    );
  }
  if (filters.language) {
    const lang = filters.language.toLowerCase();
    list = list.filter((c) => c.spokenLanguages.includes(lang));
  }
  if (filters.verifiedOnly) {
    list = list.filter(
      (c) =>
        c.metricVerificationSource === "API_VERIFIED" ||
        c.metricVerificationSource === "ADMIN_VERIFIED"
    );
  }
  if (filters.minRating !== undefined) {
    list = list.filter((c) => (c.averageRating ?? 0) >= filters.minRating!);
  }
  if (filters.maxDeliveryDays !== undefined) {
    list = list.filter(
      (c) =>
        c.averageDeliveryDays > 0 &&
        c.averageDeliveryDays <= filters.maxDeliveryDays!
    );
  }
  if (filters.ugcOnly) {
    list = list.filter((c) => c.offersUgc);
  }
  if (filters.queryText && filters.queryText.trim()) {
    const q = filters.queryText.trim().toLowerCase().replace(/^@/, "");
    list = list.filter(
      (c) =>
        c.username.toLowerCase().includes(q) ||
        c.displayName.toLowerCase().includes(q) ||
        c.headlineTr.toLowerCase().includes(q) ||
        c.bioTr.toLowerCase().includes(q) ||
        c.cityNameTr.toLowerCase().includes(q) ||
        c.categorySlugs.some((slug) => slug.includes(q))
    );
  }

  const hasRealPhoto = (avatarUrl: string): boolean =>
    Boolean(avatarUrl) &&
    !avatarUrl.startsWith("data:image/svg+xml") &&
    !avatarUrl.includes("photo-1534528741775-53994a69daeb");

  const computeCompositeRankScore = (c: PublicCreatorProfile): number => {
    const leaderBonus = c.isInfluencerLeader ? 35 : 0;
    const verificationBonus =
      c.metricVerificationSource === "API_VERIFIED"
        ? 20
        : c.metricVerificationSource === "ADMIN_VERIFIED"
          ? 14
          : 0;
    const completenessBonus =
      (hasRealPhoto(c.avatarUrl) ? 22 : 0) +
      (c.startingPriceMinorUnits > 0 ? 22 : 0) +
      (c.totalFollowers > 0 ? 14 : 0) +
      ((c.portfolio?.length ?? 0) > 0 ? 12 : 0) +
      ((c.completedOrdersCount ?? 0) > 0 ? 8 : 0) +
      ((c.verifiedReviewCount ?? 0) > 0 ? 6 : 0);
    const engagementScore = Math.min(c.averageEngagementRate * 4, 25);
    const ratingScore = (c.averageRating ?? 0) * 5;
    return (
      c.qualityScore * 0.5 +
      leaderBonus +
      verificationBonus +
      completenessBonus +
      engagementScore +
      ratingScore
    );
  };

  const sortBy: CreatorSortOption = filters.sortBy || "RECOMMENDED";
  list.sort((a, b) => {
    switch (sortBy) {
      case "PRICE_ASC": {
        const aPriced = a.startingPriceMinorUnits > 0;
        const bPriced = b.startingPriceMinorUnits > 0;
        if (aPriced !== bPriced) return aPriced ? -1 : 1;
        return a.startingPriceMinorUnits - b.startingPriceMinorUnits;
      }
      case "PRICE_DESC": {
        const aPriced = a.startingPriceMinorUnits > 0;
        const bPriced = b.startingPriceMinorUnits > 0;
        if (aPriced !== bPriced) return aPriced ? -1 : 1;
        return b.startingPriceMinorUnits - a.startingPriceMinorUnits;
      }
      case "FOLLOWERS_DESC":
        return b.totalFollowers - a.totalFollowers;
      case "RATING_DESC":
        return (b.averageRating ?? 0) - (a.averageRating ?? 0);
      case "NEWEST":
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      case "RECOMMENDED":
      default:
        return computeCompositeRankScore(b) - computeCompositeRankScore(a);
    }
  });

  const total = list.length;
  const offset = filters.offset || 0;
  const limit = Math.min(filters.limit || 24, 1000);

  return {
    items: list.slice(offset, offset + limit),
    total,
  };
}

/**
 * A creator's starting price is their cheapest active package. The stored
 * profile field is only refreshed when the profile form is saved, so without
 * this a newly added package would not show on cards and listings.
 */
async function withLivePackageStartingPrices(
  creators: PublicCreatorProfile[],
  preloadedServiceDocs?: Record<string, unknown>[] | null
): Promise<PublicCreatorProfile[]> {
  const rawDocs =
    preloadedServiceDocs !== undefined
      ? preloadedServiceDocs
      : await fetchFirestoreDocs<Record<string, unknown>>("influnex_services");
  if (!rawDocs) return creators;

  const cheapestByCreatorId = new Map<string, number>();
  const deliveryStatsByCreatorId = new Map<
    string,
    { sumDays: number; count: number }
  >();
  for (const raw of rawDocs) {
    const service = normalizeServiceRecord(raw);
    if (!service || !service.isActive || !(service.priceMinorUnits > 0)) continue;
    const current = cheapestByCreatorId.get(service.creatorId);
    if (current === undefined || service.priceMinorUnits < current) {
      cheapestByCreatorId.set(service.creatorId, service.priceMinorUnits);
    }
    if (service.deliveryDays > 0) {
      const prev = deliveryStatsByCreatorId.get(service.creatorId) || {
        sumDays: 0,
        count: 0,
      };
      deliveryStatsByCreatorId.set(service.creatorId, {
        sumDays: prev.sumDays + service.deliveryDays,
        count: prev.count + 1,
      });
    }
  }

  return creators.map((creator) => {
    const cheapest = cheapestByCreatorId.get(creator.id);
    const dStats = deliveryStatsByCreatorId.get(creator.id);
    const derivedDelivery =
      creator.averageDeliveryDays > 0
        ? creator.averageDeliveryDays
        : dStats && dStats.count > 0
          ? Math.max(1, Math.round(dStats.sumDays / dStats.count))
          : 0;
    const updated: PublicCreatorProfile = {
      ...creator,
      startingPriceMinorUnits: cheapest ?? 0,
      averageDeliveryDays: derivedDelivery,
    };
    return {
      ...updated,
      qualityScore: scoreCreatorProfile(updated, creator.qualityScore),
    };
  });
}

/**
 * Real creator profiles stored in Firestore. The bundled sample catalogue is
 * never merged in: a sample profile must not be listed, opened or ordered as if
 * it were a real person. Returns null when Firestore is unreachable.
 */
async function getAuthenticCreators(): Promise<PublicCreatorProfile[] | null> {
  const now = Date.now();
  if (cachedAuthenticCreators && cachedAuthenticCreators.expiresAt > now) {
    return cachedAuthenticCreators.items;
  }
  const [rawDocs, rawServiceDocs] = await Promise.all([
    fetchFirestoreDocs<Record<string, unknown>>(
      "influnex_publicCreatorProfiles"
    ),
    fetchFirestoreDocs<Record<string, unknown>>("influnex_services"),
  ]);
  if (!rawDocs) return null;
  const items = await withLivePackageStartingPrices(
    rawDocs
      .map((raw) => normalizeCreatorRecord(raw))
      .filter((creator): creator is PublicCreatorProfile => {
        return creator !== null && !creator.id.startsWith("cr_gen_");
      }),
    rawServiceDocs
  );
  cachedAuthenticCreators = {
    expiresAt: Date.now() + LIVE_CACHE_TTL_MS,
    items,
  };
  return items;
}

async function getAuthenticServices(): Promise<CreatorServiceRecord[]> {
  const now = Date.now();
  if (cachedAuthenticServices && cachedAuthenticServices.expiresAt > now) {
    return cachedAuthenticServices.items;
  }
  const [rawServiceDocs, creators] = await Promise.all([
    fetchFirestoreDocs<Record<string, unknown>>("influnex_services"),
    getAuthenticCreators(),
  ]);
  if (!rawServiceDocs) return [];
  const approvedCreatorIds = new Set<string>();
  if (creators) {
    for (const creator of creators) {
      if (creator.status === "APPROVED") {
        approvedCreatorIds.add(creator.id);
      }
    }
  }
  const items = rawServiceDocs
    .map((raw) => normalizeServiceRecord(raw))
    .filter(
      (service): service is CreatorServiceRecord =>
        service !== null &&
        service.isActive &&
        (approvedCreatorIds.size === 0 || approvedCreatorIds.has(service.creatorId))
    );
  cachedAuthenticServices = {
    expiresAt: Date.now() + LIVE_CACHE_TTL_MS,
    items,
  };
  return items;
}

/**
 * Returns active service packages belonging to approved live creators.
 */
export async function getLiveApprovedServices(): Promise<CreatorServiceRecord[]> {
  return getAuthenticServices();
}

function isShowcaseSeedWebsite(website: unknown): boolean {
  const site = String(website || "").toLowerCase();
  return site.includes("example.com") || site.includes(".example.");
}

/** Searches real Firestore profiles only; `authenticOnly` no longer changes the result. */
export async function searchLiveCreators(
  filters: CreatorSearchFilters = {}
): Promise<{ items: PublicCreatorProfile[]; total: number }> {
  const creators = await getAuthenticCreators();
  if (!creators) return { items: [], total: 0 };

  let matchingServiceCreatorIds: Set<string> | undefined;
  if (filters.serviceTypeSlug) {
    const services = await getLiveServicesByTypeSlug(filters.serviceTypeSlug);
    matchingServiceCreatorIds = new Set(services.map((s) => s.creatorId));
  }

  return filterAndSortCreators(creators, filters, matchingServiceCreatorIds);
}

export async function resolveLiveCreatorByUsername(
  slug: string
): Promise<
  | { type: "FOUND"; profile: PublicCreatorProfile }
  | { type: "REDIRECT_301"; destinationUsername: string }
  | { type: "NOT_FOUND" }
> {
  const clean = slug.trim().toLowerCase();
  const creators = (await getAuthenticCreators()) ?? [];

  for (const profile of creators) {
    if (
      profile.username.toLowerCase() === clean &&
      profile.status === "APPROVED"
    ) {
      return { type: "FOUND", profile };
    }
  }
  for (const profile of creators) {
    if (
      profile.previousUsernames.some((old) => old.toLowerCase() === clean) &&
      profile.status === "APPROVED"
    ) {
      return { type: "REDIRECT_301", destinationUsername: profile.username };
    }
  }
  return { type: "NOT_FOUND" };
}

/**
 * Live discovery slug resolver: static platform, country, city and category
 * slugs first, then real Firestore creator profiles.
 */
export async function resolveLiveDiscoverySlug(
  slug: string,
  locale: SupportedLocale = "tr"
): Promise<ResolvedSlugTarget> {
  const staticResolved = resolveDiscoverySlug(slug, locale);
  if (
    staticResolved.kind === "PLATFORM" ||
    staticResolved.kind === "COUNTRY" ||
    staticResolved.kind === "CITY" ||
    staticResolved.kind === "CATEGORY"
  ) {
    return staticResolved;
  }

  const creatorRes = await resolveLiveCreatorByUsername(slug);
  if (creatorRes.type === "FOUND") {
    return { kind: "CREATOR_PROFILE", profile: creatorRes.profile };
  }
  if (creatorRes.type === "REDIRECT_301") {
    const base = locale === "tr" ? "/tr/influencer" : "/en/creators";
    return {
      kind: "CREATOR_REDIRECT_301",
      destinationPath: `${base}/${creatorRes.destinationUsername}`,
    };
  }
  // The static resolver can still match a bundled sample profile; that is not a live page.
  return { kind: "NOT_FOUND" };
}

export async function getLiveCreatorServices(
  creatorId: string
): Promise<CreatorServiceRecord[]> {
  const services = await getAuthenticServices();
  return services.filter((service) => service.creatorId === creatorId);
}

export interface CreatorReviewSummary {
  id: string;
  orderId: string;
  orderCode: string;
  creatorId: string;
  brandName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export async function getLiveCreatorReviews(
  creatorId: string
): Promise<CreatorReviewSummary[]> {
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_reviews");
  if (rawDocs === null) return [];
  return rawDocs
    .filter(
      (d) =>
        d.creatorId === creatorId &&
        d.isPublished === true &&
        (!d.tenantId || d.tenantId === INFLUNEX_TENANT_ID) &&
        typeof d.rating === "number" &&
        typeof d.comment === "string"
    )
    .map((d) => ({
      id: String(d.id || ""),
      orderId: String(d.orderId || ""),
      orderCode: String(d.orderCode || ""),
      creatorId: String(d.creatorId || ""),
      brandName: String(d.brandName || "Doğrulanmış Marka"),
      rating: Number(d.rating),
      comment: String(d.comment),
      createdAt: String(d.createdAt || ""),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getLiveServicesByTypeSlug(
  serviceTypeSlug: string
): Promise<CreatorServiceRecord[]> {
  const services = await getAuthenticServices();
  return services.filter(
    (service) =>
      service.serviceTypeSlug === serviceTypeSlug ||
      (serviceTypeSlug === "youtube-urun-tanitimi" &&
        service.serviceTypeSlug === "youtube-entegrasyon")
  );
}

/** Open campaigns stored in Firestore. Seed campaigns are never shown as live ones. */
export async function getLiveOpenCampaigns(_options?: {
  includeSeedFallback?: boolean;
}): Promise<CampaignRecord[]> {
  const now = Date.now();
  if (cachedOpenCampaigns && cachedOpenCampaigns.expiresAt > now) {
    return cachedOpenCampaigns.items;
  }
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_campaigns");
  if (rawDocs === null) return [];
  const items = rawDocs
    .map(normalizeCampaignRecord)
    .filter(
      (c): c is CampaignRecord =>
        Boolean(
          c && c.status === "OPEN" && !isShowcaseSeedWebsite(c.brandWebsite)
        )
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  cachedOpenCampaigns = {
    expiresAt: Date.now() + LIVE_CACHE_TTL_MS,
    items,
  };
  return items;
}

export async function getLiveCampaignById(
  id: string
): Promise<CampaignRecord | undefined> {
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_campaigns");
  if (rawDocs === null) return undefined;
  return (
    rawDocs.map(normalizeCampaignRecord).find((c) => c?.id === id) ?? undefined
  );
}

/** Sitemap profile feed: approved real profiles that pass the quality score. */
export async function getLiveIndexableCreatorProfiles(): Promise<
  PublicCreatorProfile[]
> {
  const creators = (await getAuthenticCreators()) ?? [];
  return creators.filter(
    (c) => c.status === "APPROVED" && c.qualityScore >= 70
  );
}

/**
 * Serves raster avatar binaries uploaded as base64 data URIs in Firestore over a cacheable
 * HTTP image route so HTML pages, JSON-LD, APIs, and image sitemaps stay fast and lightweight.
 */
export async function getLiveCreatorAvatarAsset(
  username: string
): Promise<
  | { kind: "binary"; buffer: Buffer; contentType: string }
  | { kind: "redirect"; url: string }
  | null
> {
  const clean = username.trim().toLowerCase().replace(/^@/, "");
  if (!clean) return null;

  const rawDocs = await fetchFirestoreDocs<Record<string, unknown>>(
    "influnex_publicCreatorProfiles"
  );
  if (!rawDocs) return null;

  for (const raw of rawDocs) {
    const rawUsername = String(raw.username || raw.handle || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    if (rawUsername !== clean) continue;
    const normalized = normalizeCreatorRecord(raw);
    if (!normalized || normalized.status !== "APPROVED") continue;
    if (normalized.username !== clean) continue;

    const rawAvatar =
      typeof raw.avatarUrl === "string" ? raw.avatarUrl.trim() : "";
    if (!rawAvatar || rawAvatar.includes("photo-1534528741775-53994a69daeb")) {
      return null;
    }

    const parsed = parseRasterDataUri(rawAvatar);
    if (parsed) {
      return { kind: "binary", ...parsed };
    }
    if (rawAvatar.startsWith("/")) {
      return { kind: "redirect", url: rawAvatar };
    }
    if (rawAvatar.startsWith("https://")) {
      try {
        const host = new URL(rawAvatar).hostname.toLowerCase();
        if (
          ALLOWED_AVATAR_REDIRECT_HOSTS.has(host) ||
          host.endsWith(".googleusercontent.com")
        ) {
          return { kind: "redirect", url: rawAvatar };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  return null;
}
