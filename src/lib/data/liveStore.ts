import { buildInitialsAvatarDataUri } from "@/lib/avatar";
import { normalizeCreatorSocialLinks } from "@/lib/social/creatorSocialLinks";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import {
  enforcePublicProfileDataIsolation,
  INFLUNEX_TENANT_ID,
} from "@/lib/firebase/isolation";
import {
  type ResolvedSlugTarget,
  resolveDiscoverySlug,
} from "@/lib/seo/routeRegistry";
import {
  CAMPAIGN_TYPES,
  type CampaignRecord,
  type CampaignType,
  type CreatorPortfolioItem,
  type CreatorServiceRecord,
  type ProfileApprovalStatus,
  type PublicCreatorProfile,
  type SupportedLocale,
  type SupportedPlatform,
} from "@/lib/types/domain";
import { INITIAL_CITIES } from "./catalog";
import {
  type CreatorSearchFilters,
  type CreatorSortOption,
  marketplaceStore,
} from "./marketplaceStore";

const LIVE_CACHE_TTL_MS = 45_000;
const firestoreCollectionCache = new Map<
  string,
  { expiresAt: number; docs: unknown[] }
>();

export function invalidateLiveStoreCache(collectionName?: string): void {
  if (collectionName) {
    firestoreCollectionCache.delete(collectionName);
  } else {
    firestoreCollectionCache.clear();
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
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return null;
    const snap = await db.collection(collectionName).get();
    const docs = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Record<string, unknown>),
    }));
    firestoreCollectionCache.set(collectionName, {
      expiresAt: now + LIVE_CACHE_TTL_MS,
      docs,
    });
    return docs as T[];
  } catch {
    return null;
  }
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
  return "APPROVED";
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

  const citySlug = String(raw.citySlug || "istanbul").toLowerCase();
  const cityMatch = INITIAL_CITIES.find((c) => c.slug === citySlug);
  const cityNameTr = String(raw.cityNameTr || cityMatch?.nameTr || "İstanbul");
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
      : ["moda"];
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
    socialProfileUrl:
      typeof raw.socialProfileUrl === "string"
        ? raw.socialProfileUrl
        : undefined,
    socialLinks: normalizeCreatorSocialLinks(
      raw.socialLinks,
      typeof raw.socialProfileUrl === "string" ? raw.socialProfileUrl : undefined,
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
        `${displayName} (@${username}) — ${cityNameTr} merkezli doğrulanmış içerik üreticisi.`
    ),
    bioEn: String(
      raw.bioEn ||
        `${displayName} (@${username}) — verified creator based in ${cityNameTr}.`
    ),
    avatarUrl:
      typeof raw.avatarUrl === "string" &&
      raw.avatarUrl.trim() &&
      !raw.avatarUrl.includes("photo-1534528741775-53994a69daeb")
        ? raw.avatarUrl.trim()
        : buildInitialsAvatarDataUri(displayName),
    coverUrl: String(
      raw.coverUrl ||
        "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1200&q=80"
    ),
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
    audienceSummaryTr: String(
      raw.audienceSummaryTr || `%70+ 18-35 yaş ${cityNameTr} ve Türkiye kitlesi`
    ),
    audienceSummaryEn: String(
      raw.audienceSummaryEn || `70%+ aged 18-35 across ${cityNameTr} & Türkiye`
    ),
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
    status: normalizeStatus(raw.status),
    qualityScore: Number(raw.qualityScore ?? 50),
    portfolio: Array.isArray(raw.portfolio)
      ? (raw.portfolio as CreatorPortfolioItem[])
      : [],
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };

  try {
    enforcePublicProfileDataIsolation(
      profile as unknown as Record<string, unknown>
    );
  } catch {
    return null;
  }

  return profile;
}

function normalizeServiceRecord(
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

  const priceMinorUnits =
    typeof raw.priceMinorUnits === "number"
      ? raw.priceMinorUnits
      : Math.max(10_000, Number(raw.priceTl ?? 2000) * 100);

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

  const budgetMinorUnits =
    typeof raw.budgetMinorUnits === "number"
      ? raw.budgetMinorUnits
      : Math.max(50_000, Number(raw.budgetTl ?? 15000) * 100);
  const status: CampaignRecord["status"] =
    raw.status === "CLOSED" ||
    raw.status === "COMPLETED" ||
    raw.status === "CANCELLED"
      ? "CLOSED"
      : raw.status === "IN_REVIEW" || raw.status === "DRAFT"
        ? "IN_REVIEW"
        : "OPEN";

  const rawCampaignType = String(raw.campaignType || "PAID").toUpperCase();
  const campaignType: CampaignType = CAMPAIGN_TYPES.includes(
    rawCampaignType as CampaignType
  )
    ? (rawCampaignType as CampaignType)
    : "PAID";

  return {
    id,
    tenantId: INFLUNEX_TENANT_ID,
    advertiserId: String(raw.advertiserId || "admin_influnex"),
    campaignType,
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
    targetAudience: String(raw.targetAudience || "Türkiye geneli 18-35 yaş"),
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
    minFollowers: Number(raw.minFollowers ?? 5000),
    maxFollowers:
      typeof raw.maxFollowers === "number" ? raw.maxFollowers : undefined,
    deliveryDeadline: String(raw.deliveryDeadline || "2026-12-31"),
    applicationDeadline: String(raw.applicationDeadline || "2026-12-20"),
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
      (c) => c.startingPriceMinorUnits <= filters.maxPriceMinorUnits!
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
      (c) => c.averageDeliveryDays <= filters.maxDeliveryDays!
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

  const computeCompositeRankScore = (c: PublicCreatorProfile): number => {
    const leaderBonus = c.isInfluencerLeader ? 35 : 0;
    const verificationBonus =
      c.metricVerificationSource === "API_VERIFIED"
        ? 20
        : c.metricVerificationSource === "ADMIN_VERIFIED"
          ? 14
          : 0;
    const engagementScore = Math.min(c.averageEngagementRate * 4, 25);
    const ratingScore = (c.averageRating ?? 0) * 5;
    return (
      c.qualityScore * 0.5 +
      leaderBonus +
      verificationBonus +
      engagementScore +
      ratingScore
    );
  };

  const sortBy: CreatorSortOption = filters.sortBy || "RECOMMENDED";
  list.sort((a, b) => {
    switch (sortBy) {
      case "PRICE_ASC":
        return a.startingPriceMinorUnits - b.startingPriceMinorUnits;
      case "PRICE_DESC":
        return b.startingPriceMinorUnits - a.startingPriceMinorUnits;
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
  creators: PublicCreatorProfile[]
): Promise<PublicCreatorProfile[]> {
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_services");
  if (!rawDocs) return creators;

  const cheapestByCreatorId = new Map<string, number>();
  for (const raw of rawDocs) {
    const service = normalizeServiceRecord(raw);
    if (!service || !service.isActive || !(service.priceMinorUnits > 0)) continue;
    const current = cheapestByCreatorId.get(service.creatorId);
    if (current === undefined || service.priceMinorUnits < current) {
      cheapestByCreatorId.set(service.creatorId, service.priceMinorUnits);
    }
  }

  return creators.map((creator) => {
    const cheapest = cheapestByCreatorId.get(creator.id);
    return {
      ...creator,
      startingPriceMinorUnits: cheapest ?? 0,
    };
  });
}

async function getMergedCreators(): Promise<{
  creators: PublicCreatorProfile[];
  firestoreCreatorIds: Set<string>;
}> {
  const base = marketplaceStore.searchCreators({ limit: 1000 }).items;
  const rawDocs = await fetchFirestoreDocs<Record<string, unknown>>(
    "influnex_publicCreatorProfiles"
  );

  if (!rawDocs) {
    return { creators: base, firestoreCreatorIds: new Set() };
  }

  // When live Firestore is reachable, exclude synthetic cr_gen_* mass clones so brands see only real/curated profiles
  const authenticBase = base.filter((c) => !c.id.startsWith("cr_gen_"));
  const mergedByUsername = new Map<string, PublicCreatorProfile>();
  for (const creator of authenticBase) {
    mergedByUsername.set(creator.username.toLowerCase(), creator);
  }

  const firestoreCreators = await withLivePackageStartingPrices(
    rawDocs
      .map((raw) => normalizeCreatorRecord(raw))
      .filter((creator): creator is PublicCreatorProfile => creator !== null)
  );
  const firestoreCreatorIds = new Set<string>();
  for (const creator of firestoreCreators) {
    firestoreCreatorIds.add(creator.id);
    mergedByUsername.set(creator.username.toLowerCase(), creator);
  }

  return {
    creators: Array.from(mergedByUsername.values()),
    firestoreCreatorIds,
  };
}

function isShowcaseSeedWebsite(website: unknown): boolean {
  const site = String(website || "").toLowerCase();
  return site.includes("example.com") || site.includes(".example.");
}

export async function searchLiveCreators(
  filters: CreatorSearchFilters = {}
): Promise<{ items: PublicCreatorProfile[]; total: number }> {
  let creators: PublicCreatorProfile[];
  if (filters.authenticOnly) {
    const rawDocs = await fetchFirestoreDocs<Record<string, unknown>>(
      "influnex_publicCreatorProfiles"
    );
    if (!rawDocs) return { items: [], total: 0 };
    creators = await withLivePackageStartingPrices(
      rawDocs
        .map((raw) => normalizeCreatorRecord(raw))
        .filter((creator): creator is PublicCreatorProfile => {
          return creator !== null && !creator.id.startsWith("cr_gen_");
        })
    );
  } else {
    ({ creators } = await getMergedCreators());
  }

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
  const { creators } = await getMergedCreators();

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
  return marketplaceStore.resolveCreatorByUsername(slug);
}

/**
 * Live discovery slug resolver extending `resolveDiscoverySlug` with real Firestore creator profiles.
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
  return staticResolved;
}

export async function getLiveCreatorServices(
  creatorId: string
): Promise<CreatorServiceRecord[]> {
  const baseServices = marketplaceStore.getCreatorServices(creatorId);
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_services");
  if (!rawDocs) return baseServices;

  const byId = new Map<string, CreatorServiceRecord>();
  for (const srv of baseServices) byId.set(srv.id, srv);
  for (const raw of rawDocs) {
    const norm = normalizeServiceRecord(raw);
    if (norm && norm.creatorId === creatorId && norm.isActive) {
      byId.set(norm.id, norm);
    }
  }
  return Array.from(byId.values());
}

export async function getLiveServicesByTypeSlug(
  serviceTypeSlug: string
): Promise<CreatorServiceRecord[]> {
  const baseServices = marketplaceStore.getServicesByTypeSlug(serviceTypeSlug);
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_services");
  if (!rawDocs) return baseServices;

  const byId = new Map<string, CreatorServiceRecord>();
  for (const srv of baseServices) byId.set(srv.id, srv);
  for (const raw of rawDocs) {
    const norm = normalizeServiceRecord(raw);
    if (norm && norm.serviceTypeSlug === serviceTypeSlug && norm.isActive) {
      byId.set(norm.id, norm);
    }
  }
  return Array.from(byId.values());
}

export async function getLiveOpenCampaigns(options?: {
  includeSeedFallback?: boolean;
}): Promise<CampaignRecord[]> {
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_campaigns");
  // When Firestore is reachable, show ONLY authentic Firestore campaigns (never .example.com seed data)
  if (rawDocs !== null) {
    return rawDocs
      .map(normalizeCampaignRecord)
      .filter(
        (c): c is CampaignRecord =>
          Boolean(
            c &&
              c.status === "OPEN" &&
              !isShowcaseSeedWebsite(c.brandWebsite)
          )
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }
  if (options?.includeSeedFallback === false) return [];
  return marketplaceStore.getOpenCampaigns();
}

export async function getLiveCampaignById(
  id: string
): Promise<CampaignRecord | undefined> {
  const rawDocs =
    await fetchFirestoreDocs<Record<string, unknown>>("influnex_campaigns");
  if (rawDocs !== null) {
    const match = rawDocs.map(normalizeCampaignRecord).find((c) => c?.id === id);
    if (match) return match;
  }
  return marketplaceStore.getCampaignById(id);
}

/**
 * Sitemap profile feed: indexes live Firestore APPROVED profiles plus
 * non-synthetic verified creators without flooding Google with cr_gen_* clones.
 */
export async function getLiveIndexableCreatorProfiles(): Promise<
  PublicCreatorProfile[]
> {
  const { creators, firestoreCreatorIds } = await getMergedCreators();
  return creators.filter(
    (c) =>
      c.status === "APPROVED" &&
      c.qualityScore >= 70 &&
      (firestoreCreatorIds.has(c.id) || !c.id.startsWith("cr_gen_"))
  );
}
